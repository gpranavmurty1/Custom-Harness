import { argon2, randomBytes, timingSafeEqual, type Argon2Parameters } from 'node:crypto';
import { promisify } from 'node:util';
import type { FinishingTime } from '../../platform/finishing-time.ts';
import { Fault } from '../../platform/problems.ts';

/**
 * Passwords are stored with Argon2id, a slow method made for passwords, with a different random
 * addition for each one (NFR8.3). Nobody can read them, including the development team.
 */
export interface PasswordWork {
  memoryKiB: number;
  rounds: number;
}

/** The starting setting. It may be made stronger after measuring, but not weaker. */
export const PASSWORD_WORK: PasswordWork = { memoryKiB: 19_456, rounds: 2 };
export const SHORTEST_PASSWORD = 8;

/** Each check is slow on purpose, so at most 2 run at the same moment. */
const AT_ONCE = 2;

const slowHash = promisify(argon2) as (
  method: 'argon2id',
  parameters: Argon2Parameters,
) => Promise<Buffer>;

const STORED = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=1\$([\w-]+)\$([\w-]+)$/;

export interface Passwords {
  protect(password: string): Promise<string>;
  /** With `null`, a made-up password is checked, so that the answer takes equally long. */
  isRight(password: string, stored: string | null, finish: FinishingTime): Promise<boolean>;
}

export function createPasswords(work: PasswordWork): Passwords {
  let running = 0;
  const waiting: (() => void)[] = [];
  let madeUp: Promise<string> | undefined;

  const hash = (
    password: string,
    salt: Buffer,
    { memoryKiB, rounds }: PasswordWork,
  ): Promise<Buffer> =>
    slowHash('argon2id', {
      message: password,
      nonce: salt,
      parallelism: 1,
      tagLength: 32,
      memory: memoryKiB,
      passes: rounds,
    });

  async function protect(password: string): Promise<string> {
    const salt = randomBytes(16);
    const hashed = await hash(password, salt, work);
    const parts = [salt, hashed].map((bytes) => bytes.toString('base64url')).join('$');
    return `$argon2id$v=19$m=${work.memoryKiB},t=${work.rounds},p=1$${parts}`;
  }

  async function takeTurn(finish: FinishingTime): Promise<void> {
    if (running < AT_ONCE) {
      running += 1;
      return;
    }
    await new Promise<void>((next, giveUp) => {
      const enter = (): void => {
        clearTimeout(timer);
        next();
      };
      const timer = setTimeout(() => {
        waiting.splice(waiting.indexOf(enter), 1);
        giveUp(new Fault('OUT_OF_TIME'));
      }, finish.left());
      waiting.push(enter);
    });
  }

  function endTurn(): void {
    const next = waiting.shift();
    if (next === undefined) running -= 1;
    else next();
  }

  return {
    protect,
    async isRight(password, stored, finish) {
      await takeTurn(finish);
      try {
        madeUp ??= protect(randomBytes(16).toString('hex'));
        const [, memory, rounds, salt, expected] = STORED.exec(stored ?? (await madeUp)) ?? [];
        if (salt === undefined || expected === undefined) throw new Fault('PASSWORD_UNREADABLE');
        const hashed = await hash(password, Buffer.from(salt, 'base64url'), {
          memoryKiB: Number(memory),
          rounds: Number(rounds),
        });
        const same = timingSafeEqual(hashed, Buffer.from(expected, 'base64url'));
        return same && stored !== null;
      } finally {
        endTurn();
      }
    },
  };
}
