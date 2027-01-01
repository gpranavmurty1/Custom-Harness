import { request as forward } from 'node:http';
import { createServer } from 'node:https';
import type { AddressInfo, Socket } from 'node:net';
import { VISITOR_ADDRESS_HEADER } from '../../../../server/http/protection.ts';

/**
 * Stands where Caddy stands on the real computer: an encrypted connection in front of the app. A test
 * can cut the connection, or let the app do its work and then lose the answer on the way back.
 */
export interface TestWebServer {
  address: string;
  /** Where the app listens. Only known after the web server has an address of its own. */
  sendTo(app: string): void;
  /** Nothing gets through, and open connections break. */
  cut(isCut: boolean): void;
  /**
   * Answers to requests whose address ends like this never arrive. Losing only one is not enough:
   * some browsers then send the same request again by themselves.
   */
  loseAnswers(ending: string | null): void;
  /** Bytes sent to browsers since the last look, for each address. */
  takeSent(): Map<string, number>;
  close(): Promise<void>;
}

export async function startWebServer(certificate: {
  key: string;
  cert: string;
}): Promise<TestWebServer> {
  let app = '';
  let isCut = false;
  let losing: string | null = null;
  let sent = new Map<string, number>();
  const sockets = new Set<Socket>();

  const server = createServer(certificate, (request, response) => {
    const url = request.url ?? '/';
    if (isCut) {
      request.socket.destroy();
      return;
    }
    const passed = forward(
      `${app}${url}`,
      {
        method: request.method,
        headers: { ...request.headers, [VISITOR_ADDRESS_HEADER]: '192.0.2.10' },
      },
      (answer) => {
        const parts: Buffer[] = [];
        answer.on('data', (part: Buffer) => parts.push(part));
        answer.on('end', () => {
          if (losing !== null && url.endsWith(losing)) {
            request.socket.destroy();
            return;
          }
          const body = Buffer.concat(parts);
          const head = answer.rawHeaders.join(': ').length;
          sent.set(url, (sent.get(url) ?? 0) + body.length + head);
          response.writeHead(answer.statusCode ?? 502, answer.headers).end(body);
        });
      },
    );
    passed.on('error', () => request.socket.destroy());
    request.pipe(passed);
  });
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    if (isCut) socket.destroy();
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));

  return {
    address: `https://localhost:${(server.address() as AddressInfo).port}`,
    sendTo(next) {
      app = next;
    },
    cut(next) {
      isCut = next;
      if (next) for (const socket of sockets) socket.destroy();
    },
    loseAnswers(ending) {
      losing = ending;
    },
    takeSent() {
      const before = sent;
      sent = new Map();
      return before;
    },
    close: () =>
      new Promise((done) => {
        for (const socket of sockets) socket.destroy();
        server.close(() => {
          done();
        });
      }),
  };
}
