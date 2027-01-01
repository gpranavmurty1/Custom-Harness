import { existsSync, readFileSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { connect } from 'node:tls';

/** What the watcher sees of the computer itself. Linux only: it reads the files that the system keeps. */
export interface ComputerNow {
  /** Shares between 0 and 1. */
  memory: number;
  processor: number;
  disk: number;
  emergencyMemoryUsed: boolean;
  /** Staging is off during opening hours. The memory limit counts only then (NFR3.4). */
  stagingRuns: boolean;
  /** Bytes sent and received since the computer started. */
  traffic: number;
}

export interface Computer {
  look(): Promise<ComputerNow>;
  /** When our own certificate ends. Null when it could not be asked. */
  certificateEndsAt(): Promise<Date | null>;
}

/** Exists only while staging's app is running (see hosting/computer). */
const STAGING = 'sys/fs/cgroup/food.slice/food-staging.slice/food-staging-app.service';
const ASK_WITHIN = 5_000;
/** Below this, the system only tidied a few things away. */
const SOME_MEMORY = 20 * 1024;

export function createComputer(address: string, root = '/'): Computer {
  const read = (path: string): string => readFileSync(join(root, path), 'utf8');
  let before = { busy: 0, all: 0 };

  function processorShare(): number {
    const [, ...times] = (read('proc/stat').split('\n')[0] ?? '').split(/\s+/);
    const [user = 0, nice = 0, system = 0, idle = 0, waiting = 0, ...more] = times.map(Number);
    // What other customers of the same machine took ("steal") is not ours.
    const others = (more[0] ?? 0) + (more[1] ?? 0);
    const now = {
      busy: user + nice + system + others,
      all: user + nice + system + idle + waiting + others,
    };
    const all = now.all - before.all;
    const busy = now.busy - before.busy;
    before = now;
    return all <= 0 ? 0 : busy / all;
  }

  return {
    async look() {
      const memory = new Map(
        read('proc/meminfo')
          .split('\n')
          .map((line) => /^(\w+):\s+(\d+)/.exec(line))
          .flatMap((found) => (found === null ? [] : [[found[1], Number(found[2])] as const])),
      );
      const kilobytes = (name: string): number => memory.get(name) ?? 0;
      const { blocks, bavail } = await statfs(root);
      const traffic = read('proc/net/dev')
        .split('\n')
        .slice(2)
        .map((line) => line.trim().split(/[:\s]+/))
        .filter(([name = '']) => name !== '' && name !== 'lo')
        .reduce((sum, columns) => sum + Number(columns[1] ?? 0) + Number(columns[9] ?? 0), 0);
      return {
        memory: 1 - kilobytes('MemAvailable') / Math.max(1, kilobytes('MemTotal')),
        processor: processorShare(),
        disk: 1 - bavail / blocks,
        emergencyMemoryUsed: kilobytes('SwapTotal') - kilobytes('SwapFree') > SOME_MEMORY,
        stagingRuns: existsSync(join(root, STAGING)),
        traffic,
      };
    },

    certificateEndsAt: () => askCertificate(new URL(address)),
  };
}

/** Asks our own web server, on this computer. Whether browsers trust the certificate does not matter here. */
export const askCertificate = ({ hostname, port }: URL, host = '127.0.0.1'): Promise<Date | null> =>
  new Promise((answer) => {
    const socket = connect(
      {
        host,
        port: port === '' ? 443 : Number(port),
        servername: hostname,
        // Nothing is sent. This only reads the end date, also of a certificate that has already ended.
        rejectUnauthorized: false,
      },
      () => {
        const { valid_to: end } = socket.getPeerCertificate();
        socket.destroy();
        const endsAt = new Date(end);
        answer(Number.isNaN(endsAt.getTime()) ? null : endsAt);
      },
    );
    const giveUp = (): void => {
      socket.destroy();
      answer(null);
    };
    socket.setTimeout(ASK_WITHIN, giveUp);
    socket.on('error', giveUp);
  });
