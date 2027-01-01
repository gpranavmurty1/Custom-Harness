import { AwsClient } from 'aws4fetch';

/** Signed requests to Amazon, for the backup sender, the restore commands and the small programs. */
export interface AmazonKeys {
  keyId: string;
  secretKey: string;
  /** Only with keys that Amazon hands out for a short time. */
  sessionToken?: string | undefined;
}

export interface AmazonOptions {
  keys: AmazonKeys;
  region: string;
  /** Tests send everything to a stand-in on this computer. */
  fetchIt?: typeof fetch | undefined;
}

/** Amazon answered, but not with success. Holds the status and Amazon's own code, never what was sent. */
export class AmazonRefused extends Error {
  override name = 'AmazonRefused';
  readonly status: number;
  readonly code: string;

  constructor(what: string, status: number, code: string) {
    super(`${what}: Amazon answered ${status} ${code}`);
    this.status = status;
    this.code = code;
  }
}

export interface Sending {
  what: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string | Blob;
  within?: number;
}

const WITHIN = 10_000;

const codeIn = (text: string): string =>
  /<Code>([\w.-]{1,80})<\/Code>/.exec(text)?.[1] ??
  /"(?:__type|code)"\s*:\s*"(?:[\w.]+#)?([\w.-]{1,80})"/.exec(text)?.[1] ??
  '';

export type Amazon = ReturnType<typeof createAmazon>;

export function createAmazon({ keys, region, fetchIt = fetch }: AmazonOptions) {
  const client = (service: string): AwsClient =>
    new AwsClient({
      accessKeyId: keys.keyId,
      secretAccessKey: keys.secretKey,
      ...(keys.sessionToken === undefined ? {} : { sessionToken: keys.sessionToken }),
      region,
      service,
      retries: 0,
    });

  /** Sends one signed request. Anything but success is an error. */
  async function send(service: string, address: string, sending: Sending): Promise<Response> {
    const { what, method = 'POST', headers = {}, body, within = WITHIN } = sending;
    // A file is signed by its check value, which the caller gives. So it is not read into memory here.
    const signed = await client(service).sign(address, {
      method,
      headers,
      ...(typeof body === 'string' ? { body } : {}),
    });
    const response = await fetchIt(signed.url, {
      method,
      headers: signed.headers,
      ...(body === undefined ? {} : { body }),
      signal: AbortSignal.timeout(within),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new AmazonRefused(what, response.status, codeIn(text));
    }
    return response;
  }

  return {
    send,

    /** For services that understand JSON, such as Lightsail and Parameter Store. */
    async json(service: string, target: string, body: unknown): Promise<unknown> {
      const response = await send(service, `https://${service}.${region}.amazonaws.com/`, {
        what: target,
        headers: { 'content-type': 'application/x-amz-json-1.1', 'x-amz-target': target },
        body: JSON.stringify(body),
      });
      return response.json();
    },

    /** For older services that understand forms, such as the emails (SNS) and CloudWatch. */
    async form(service: string, fields: Record<string, string>): Promise<void> {
      const response = await send(service, `https://${service}.${region}.amazonaws.com/`, {
        what: fields.Action ?? service,
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(fields).toString(),
      });
      await response.arrayBuffer();
    },
  };
}

/** Sends a warning email to everyone on a list. */
export const sendWarning = (amazon: Amazon, list: string, words: string): Promise<void> =>
  amazon.form('sns', {
    Action: 'Publish',
    Version: '2010-03-31',
    TopicArn: list,
    Subject: 'Food delivery app',
    Message: words,
  });
