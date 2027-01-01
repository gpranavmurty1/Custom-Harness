import { createHash } from 'node:crypto';
import { createAmazon, type Amazon } from '../../../hosting/amazon/amazon.ts';
import { DAY, type TestClock } from './test-clock.ts';

/**
 * Stands in for Amazon and PagerDuty, inside the test. Like the real storage, it keeps every version of a
 * file, hides instead of deleting, and refuses to delete a version while its lock lasts.
 */
export interface StoredFile {
  name: string;
  version: string;
  at: Date;
  content: Buffer;
  isMarker: boolean;
  lockedUntil: Date | null;
}

export interface AmazonStandIn {
  fetchIt: typeof fetch;
  amazon: Amazon;
  /** The files of a storage, by the first part of its address. */
  files(storage: string): StoredFile[];
  /** Puts a file there without asking, as if it had arrived at that time. */
  put(
    storage: string,
    name: string,
    content: Buffer | string,
    at: Date,
    days?: number | null,
  ): void;
  parameters: Map<string, string>;
  emails: string[];
  pagerDuty: { action: string; name: string; summary: string | undefined }[];
  metrics: string[];
  lightsail: { what: string; body: Record<string, unknown> }[];
  answers: { lightsail: Record<string, unknown>; works: () => Response | Promise<Response> };
  /** Everything that was asked for, such as "PUT backups". */
  asked: string[];
  /** Everything that begins like this fails from now on, such as "storage" or "pagerDuty". */
  broken: Set<string>;
}

const xml = (body: string, status = 200): Response => new Response(body, { status });
const refused = (code: string, status = 403): Response =>
  xml(`<?xml version="1.0"?><Error><Code>${code}</Code></Error>`, status);

export function createAmazonStandIn(clock: TestClock, lockDays = 8): AmazonStandIn {
  const storages = new Map<string, StoredFile[]>();
  let versions = 0;
  const files = (storage: string): StoredFile[] => {
    const known = storages.get(storage) ?? [];
    storages.set(storage, known);
    return known;
  };
  const standIn: Omit<AmazonStandIn, 'fetchIt' | 'amazon'> = {
    files,
    put(storage, name, content, at, days = lockDays) {
      versions += 1;
      files(storage).push({
        name,
        version: `v${versions}`,
        at,
        content: Buffer.from(content),
        isMarker: false,
        lockedUntil: days === null ? null : new Date(at.getTime() + days * DAY),
      });
    },
    parameters: new Map(),
    emails: [],
    pagerDuty: [],
    metrics: [],
    lightsail: [],
    answers: {
      lightsail: {},
      works: () => Response.json({ answer: 'yes', version: '1.0.1' }),
    },
    asked: [],
    broken: new Set(),
  };

  function storageAnswer(url: URL, method: string, headers: Headers, content: Buffer): Response {
    const storage = url.hostname.split('.')[0] ?? '';
    standIn.asked.push(`${method} ${storage}`);
    const name = decodeURIComponent(url.pathname.slice(1));
    const known = files(storage);
    const one = known.find(
      (file) => file.name === name && file.version === url.searchParams.get('versionId'),
    );
    if (method === 'PUT') {
      const check = createHash('sha256').update(content).digest();
      // A storage with a lock refuses a file that comes without a check value.
      if (headers.get('x-amz-checksum-sha256') !== check.toString('base64')) {
        return refused('BadDigest', 400);
      }
      if (headers.get('x-amz-content-sha256') !== check.toString('hex')) {
        return refused('XAmzContentSHA256Mismatch', 400);
      }
      standIn.put(storage, name, content, clock.now());
      return new Response(null, {
        headers: { 'x-amz-checksum-sha256': check.toString('base64') },
      });
    }
    if (url.searchParams.has('versions')) return xml(listOf(known, url.searchParams));
    if (one === undefined) return refused('NoSuchVersion', 404);
    if (method === 'DELETE') {
      if (one.lockedUntil !== null && one.lockedUntil > clock.now()) return refused('AccessDenied');
      known.splice(known.indexOf(one), 1);
      return new Response(null, { status: 204 });
    }
    if (url.searchParams.has('retention')) {
      if (one.lockedUntil === null) return refused('NoSuchObjectLockConfiguration', 404);
      return xml(
        `<Retention><Mode>COMPLIANCE</Mode><RetainUntilDate>${one.lockedUntil.toISOString()}</RetainUntilDate></Retention>`,
      );
    }
    return new Response(new Uint8Array(one.content));
  }

  /** Three on each page, so that the pages are tested too. */
  function listOf(known: StoredFile[], asked: URLSearchParams): string {
    const all = known
      .filter(({ name }) => name.startsWith(asked.get('prefix') ?? ''))
      .sort((a, b) => a.name.localeCompare(b.name) || b.at.getTime() - a.at.getTime());
    const marker = asked.get('version-id-marker');
    const start = marker === null ? 0 : all.findIndex(({ version }) => version === marker) + 1;
    const page = all.slice(start, start + 3);
    const goesOn = start + 3 < all.length;
    const last = page.at(-1);
    const entries = page.map((file) => {
      const kind = file.isMarker ? 'DeleteMarker' : 'Version';
      return `<${kind}><Key>${encodeURIComponent(file.name)}</Key><VersionId>${file.version}</VersionId><LastModified>${file.at.toISOString()}</LastModified><Size>${file.content.length}</Size></${kind}>`;
    });
    return `<?xml version="1.0"?><ListVersionsResult><IsTruncated>${goesOn}</IsTruncated>${
      goesOn && last !== undefined
        ? `<NextKeyMarker>${encodeURIComponent(last.name)}</NextKeyMarker><NextVersionIdMarker>${last.version}</NextVersionIdMarker>`
        : ''
    }${entries.join('')}</ListVersionsResult>`;
  }

  function parameterAnswer(what: string, body: Record<string, unknown>): Response {
    if (what === 'PutParameter') {
      const value = String(body.Value);
      if (Buffer.byteLength(value) > 4096) {
        return Response.json({ __type: 'ValidationException' }, { status: 400 });
      }
      standIn.parameters.set(String(body.Name), value);
      return Response.json({ Version: 1 });
    }
    const names = body.Names as string[];
    return Response.json({
      Parameters: names.flatMap((Name) => {
        const Value = standIn.parameters.get(Name);
        return Value === undefined ? [] : [{ Name, Value }];
      }),
    });
  }

  const fetchIt: typeof fetch = async (input, init) => {
    // Our own programs always give an address, a method and a body of their own.
    const url = new URL(input instanceof Request ? input.url : input);
    const headers = new Headers(init?.headers);
    const content = init?.body === undefined ? '' : await new Response(init.body).arrayBuffer();
    const bytes = Buffer.from(content as ArrayBuffer);
    const service = url.hostname.split('.')[0] ?? '';
    const breaks = (name: string): boolean => standIn.broken.has(name);
    if (url.hostname === 'events.pagerduty.com') {
      if (breaks('pagerDuty')) return new Response('{"status":"invalid"}', { status: 400 });
      const event = JSON.parse(bytes.toString()) as {
        event_action: string;
        dedup_key: string;
        payload?: { summary: string };
      };
      standIn.pagerDuty.push({
        action: event.event_action,
        name: event.dedup_key,
        summary: event.payload?.summary,
      });
      return new Response('{}', { status: 202 });
    }
    if (url.hostname.endsWith('.amazonaws.com')) {
      if (!(headers.get('authorization') ?? '').startsWith('AWS4-HMAC-SHA256')) {
        return refused('MissingAuthentication');
      }
      if (url.hostname.includes('.s3.')) {
        if (breaks('storage')) throw new TypeError('fetch failed');
        return storageAnswer(url, init?.method ?? 'GET', headers, bytes);
      }
      if (service === 'sns') {
        if (breaks('emails')) return refused('InternalError', 500);
        standIn.emails.push(new URLSearchParams(bytes.toString()).get('Message') ?? '');
        return xml('<PublishResponse/>');
      }
      if (service === 'monitoring') {
        const fields = new URLSearchParams(bytes.toString());
        standIn.metrics.push(fields.get('MetricData.member.1.MetricName') ?? '');
        return xml('<PutMetricDataResponse/>');
      }
      const what = (headers.get('x-amz-target') ?? '').split('.')[1] ?? '';
      const body = JSON.parse(bytes.toString()) as Record<string, unknown>;
      if (service === 'ssm') return parameterAnswer(what, body);
      if (service === 'lightsail') {
        standIn.lightsail.push({ what, body });
        return Response.json(standIn.answers.lightsail[what] ?? {});
      }
    }
    if (url.pathname === '/api/working') return standIn.answers.works();
    throw new Error(`No test may ask ${url.hostname}`);
  };

  return {
    ...standIn,
    fetchIt,
    amazon: createAmazon({
      keys: { keyId: 'made-up-id', secretKey: 'made-up-secret' },
      region: 'ap-south-1',
      fetchIt,
    }),
  };
}

/** What Amazon gives a small program at its start. */
export const SURROUNDINGS = {
  AWS_REGION: 'ap-southeast-1',
  AWS_ACCESS_KEY_ID: 'made-up-id',
  AWS_SECRET_ACCESS_KEY: 'made-up-secret',
  AWS_SESSION_TOKEN: 'made-up-token',
  COMPUTER: 'food-app',
  WARNINGS: 'made-up-list',
  BACKUPS: 'https://backups.s3.ap-south-1.amazonaws.com',
  BACKUP_DAYS: '8',
  RECORDS: 'https://records.s3.ap-south-1.amazonaws.com',
  RECORD_DAYS: '8',
  MEMORY_REGION: 'ap-southeast-1',
  APP_ADDRESS: 'https://order.example.test',
  REPAIR_STEPS: 'https://example.test/repair',
};
