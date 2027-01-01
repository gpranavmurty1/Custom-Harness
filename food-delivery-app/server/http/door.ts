import { finished } from 'node:stream';
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { HEADERS, OLDEST_PAGE_VERSION } from '../../shared/protocol.ts';
import { refusal } from '../../shared/refusals.ts';
import type { Person, Staff } from '../blocks/staff/index.ts';
import type { Clock } from '../platform/clock.ts';
import type { Change, Database, Reading } from '../platform/database.ts';
import { finishWithin, type FinishingTime } from '../platform/finishing-time.ts';
import type { Locker } from '../platform/locker.ts';
import { codeOf, placeOf, Refused } from '../platform/problems.ts';
import type { Records } from '../platform/records.ts';
import {
  internetAddressGroup,
  newDeviceMark,
  readDeviceMark,
  type RequestLimits,
} from '../platform/request-limits.ts';
import { checkIsListed, listedRequest, type RequestKind } from '../platform/request-list.ts';
import {
  faultAnswer,
  fingerprintOfAnswer,
  nothingNew,
  NotUnderstood,
  notUnderstoodAnswer,
  refusedAnswer,
  statusOf,
  waitAnswer,
  type RequestResult,
} from './answers.ts';
import {
  COOKIE_SETTINGS,
  COOKIES,
  isFromOurPage,
  NEVER_KEEP,
  PROTECTIVE_HEADERS,
  visitorAddress,
} from './protection.ts';

/** What the watcher hears about each request. It holds nothing about a person. */
export interface HandledRequest {
  kind: string;
  result: RequestResult;
  code?: string | undefined;
  milliseconds: number;
  /** An order or a staff action. Its faults are counted (NFR6.1). */
  matters: boolean;
  /** A repeat with the same key counts as the same fault (R-17). */
  key?: string | undefined;
  device: string;
  /** Seconds between the last two answers that this page received. */
  answerGap?: number | undefined;
}

/** What is known about one request while it is being handled. */
export interface Asked {
  readonly startedAt: number;
  /** 8 seconds after it arrived (NFR1.4). */
  readonly finish: FinishingTime;
  readonly internetAddress: string;
  readonly device: string;
  key?: string;
  orderNumber?: string;
  staffNumber?: string;
  result?: RequestResult;
  code?: string;
  isRecorded?: true;
}

declare module 'fastify' {
  interface FastifyRequest {
    asked: Asked;
  }
  interface FastifyContextConfig {
    kind?: RequestKind;
  }
}

export interface DoorParts {
  database: Database;
  staff: Staff;
  locker: Locker;
  clock: Clock;
  records: Records;
  limits: RequestLimits;
  version: string;
  addresses: readonly string[];
  behindWebServer: boolean;
  onHandled: (request: HandledRequest) => void;
}

export interface Answer {
  status?: number;
  body: object | null;
}

export interface Door {
  /** Reads something. Everything comes from one moment, and "nothing new" is said in a few bytes. */
  read(
    kind: RequestKind,
    work: (reading: Reading, request: FastifyRequest) => Promise<object>,
  ): void;
  /** The same for a signed-in person, after their sign-in and role were checked. */
  readAsStaff(
    kind: RequestKind,
    work: (reading: Reading, by: Person, request: FastifyRequest) => Promise<object>,
  ): void;
  /** Anything else. `work` opens its own change. */
  handle(
    kind: RequestKind,
    work: (request: FastifyRequest, reply: FastifyReply) => Promise<Answer>,
  ): void;
  /** Who is asking, and may they use this request at all? (checks 2 and 3 of W8) */
  personAsking(reading: Reading | Change, request: FastifyRequest): Promise<Person>;
}

/** More waiting requests than this are sent away at once, so that the ones inside can finish (NFR3.3). */
export const MOST_WAITING = 200;
const COME_BACK_AFTER = 5;

const isApi = (request: FastifyRequest): boolean => request.url.startsWith('/api/');

/**
 * Every request passes here first. The order counts: too many requests, the page's version, the app's own
 * address, and only then who is asking.
 */
export function createDoor(app: FastifyInstance, parts: DoorParts): Door {
  const { database, staff, locker, clock, records, limits } = parts;
  let waiting = 0;

  app.addHook('onRoute', ({ method, path }) => {
    if (!path.startsWith('/api')) return;
    for (const one of [method].flat()) checkIsListed(one, path);
  });

  app.addHook('onRequest', (request, reply, next) => {
    const internetAddress = visitorAddress(request.raw, parts.behindWebServer);
    const mark = readDeviceMark(locker, request.cookies[COOKIES.mark]);
    request.asked = {
      startedAt: performance.now(),
      finish: finishWithin(),
      internetAddress,
      device: mark ?? `address ${internetAddressGroup(internetAddress)}`,
    };
    void reply.headers({ ...PROTECTIVE_HEADERS, 'cache-control': NEVER_KEEP });

    const { kind } = request.routeOptions.config;
    const listed = kind === undefined ? undefined : listedRequest(kind);
    const seconds =
      waiting >= MOST_WAITING && isApi(request)
        ? COME_BACK_AFTER
        : limits.take({ mark, internetAddress }, { isOrder: listed?.isOrder ?? false });
    if (seconds !== null) {
      request.asked.result = 'wait';
      void reply.code(429).header('retry-after', String(seconds)).send(waitAnswer(seconds));
      return;
    }
    if (mark === undefined) {
      void reply.setCookie(COOKIES.mark, newDeviceMark(locker), COOKIE_SETTINGS);
    }
    if (isApi(request)) {
      waiting += 1;
      finished(reply.raw, () => {
        waiting -= 1;
      });
    }
    if (listed !== undefined && listed.withoutPageVersion !== true) {
      // Before anything else is looked at (BR4.13). It says nothing about an earlier try.
      const version = Number(request.headers[HEADERS.pageVersion]);
      if (!(version >= OLDEST_PAGE_VERSION)) {
        next(new Refused(refusal('RELOAD_NEEDED')));
        return;
      }
      if (listed.changes && !isFromOurPage(request.raw, parts.addresses)) {
        next(new NotUnderstood(403));
        return;
      }
    }
    next();
  });

  app.addHook('onSend', (request, reply, _content, next) => {
    record(request, reply.statusCode);
    next();
  });

  app.setNotFoundHandler((request, reply) => {
    request.asked.result = 'notUnderstood';
    return reply.code(404).send(notUnderstoodAnswer());
  });

  app.setErrorHandler<FastifyError | Error>((error, request, reply) => {
    const { asked } = request;
    if (error instanceof Refused) {
      asked.result = 'refused';
      asked.code = error.refusals[0]?.code ?? 'NOT_ALLOWED';
      const { kind } = request.routeOptions.config;
      return reply.code(statusOf(error, kind)).send(refusedAnswer(error));
    }
    const status = error instanceof NotUnderstood ? error.status : clientFaultOf(error);
    if (status !== undefined) {
      asked.result = 'notUnderstood';
      return reply.code(status).send(notUnderstoodAnswer());
    }
    asked.result = 'fault';
    asked.code = codeOf(error);
    records.write({
      event: 'fault',
      request: request.id,
      kind: request.routeOptions.config.kind,
      code: asked.code,
      place: placeOf(error),
      version: parts.version,
    });
    return reply.code(500).send(faultAnswer(request.id));
  });

  /** One line for each request (NFR6.6), and a word to the watcher. */
  function record(request: FastifyRequest, status: number): void {
    const { asked } = request;
    if (asked.isRecorded === true) return;
    asked.isRecorded = true;
    const { kind } = request.routeOptions.config;
    const milliseconds = Math.round(performance.now() - asked.startedAt);
    const result = asked.result ?? (status < 400 ? 'done' : 'notUnderstood');
    const { code } = asked;
    const name = kind ?? (isApi(request) ? 'unknown' : 'page');
    records.write({
      event: 'request',
      request: request.id,
      kind: name,
      result,
      code,
      milliseconds,
      version: parts.version,
      orderNumber: asked.orderNumber,
      staffNumber: asked.staffNumber,
    });
    const gap = Number(request.headers[HEADERS.answerGap]);
    parts.onHandled({
      kind: name,
      result,
      code,
      milliseconds,
      matters: kind !== undefined && listedRequest(kind).matters === true,
      key: asked.key,
      device: asked.device,
      answerGap: gap > 0 && gap <= 3_600 ? gap : undefined,
    });
  }

  const personAsking = async (reading: Reading, request: FastifyRequest): Promise<Person> => {
    const person = await staff.whoIsAsking(reading, request.cookies[COOKIES.signIn]);
    request.asked.staffNumber = person.staffId;
    const { kind } = request.routeOptions.config;
    const who = kind === undefined ? undefined : listedRequest(kind).who;
    if (who !== 'signedIn' && who !== person.role) throw new Refused(refusal('NOT_ALLOWED'));
    return person;
  };

  const handle: Door['handle'] = (kind, work) => {
    const { method, path } = listedRequest(kind);
    app.route({
      method,
      url: path,
      config: { kind },
      handler: async (request, reply) => {
        const { status = 200, body } = await work(request, reply);
        // An action that was refused gives its own answer, with the order as it is now.
        request.asked.result ??= 'done';
        reply.code(status);
        return body === null ? reply.send() : reply.send(body);
      },
    });
  };

  const read: Door['read'] = (kind, work) => {
    handle(kind, async (request, reply) => {
      const answer = await database.oneReading(
        (reading) => work(reading, request),
        request.asked.finish,
      );
      const fingerprint = fingerprintOfAnswer(answer);
      reply.header(HEADERS.fingerprint, fingerprint);
      const isShown = request.headers[HEADERS.fingerprint] === fingerprint;
      return { body: isShown ? nothingNew(answer, clock.now()) : answer };
    });
  };

  return {
    handle,
    read,
    readAsStaff(kind, work) {
      read(kind, async (reading, request) =>
        work(reading, await personAsking(reading, request), request),
      );
    },
    personAsking,
  };
}

/** Things that a visitor did wrong, such as a request that is too large or not JSON. */
function clientFaultOf(error: FastifyError | Error): number | undefined {
  const status = 'statusCode' in error ? error.statusCode : undefined;
  return status !== undefined && status >= 400 && status < 500 ? status : undefined;
}
