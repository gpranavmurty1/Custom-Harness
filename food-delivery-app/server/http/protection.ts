import type { IncomingMessage } from 'node:http';

/**
 * What browsers are told about every answer (NFR8.1, NFR8.5, NFR8.6). Only the app's own files may run,
 * nothing written inside a page may, and no other website may show the app inside its own page.
 */
export const PROTECTIVE_HEADERS = {
  'content-security-policy': [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  // Our addresses are not passed on to other websites.
  'referrer-policy': 'same-origin',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'strict-transport-security': 'max-age=31536000',
} as const;

/** Order information and the first page itself are never kept by a browser or on the way. */
export const NEVER_KEEP = 'no-store';

/** Browsers accept these names only from the app's exact address, over an encrypted connection. */
export const COOKIES = {
  /** Who is signed in. */
  signIn: '__Host-sign-in',
  /** This browser signed in here before (NFR7.5). */
  knownDevice: '__Host-known-device',
  /** Counts requests for each device. Holds nothing about a person, and ends with the browser. */
  mark: '__Host-mark',
} as const;

export const COOKIE_SETTINGS = {
  path: '/',
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
} as const;

/** Our web server writes the visitor's internet address here, over anything the visitor wrote. */
export const VISITOR_ADDRESS_HEADER = 'x-visitor-address';

const isThisComputer = (address: string): boolean =>
  address === '::1' || /^(::ffff:)?127\./.test(address);

/** The header counts only when it comes from our own web server on this computer. */
export function visitorAddress(request: IncomingMessage, behindWebServer: boolean): string {
  const address = request.socket.remoteAddress ?? 'unknown';
  if (!behindWebServer || !isThisComputer(address)) return address;
  const told = request.headers[VISITOR_ADDRESS_HEADER];
  return typeof told === 'string' && told !== '' ? told : address;
}

/** A request that changes something has to come from one of the app's own pages (NFR8.5). */
export const isFromOurPage = (request: IncomingMessage, addresses: readonly string[]): boolean =>
  addresses.some((address) => new URL(address).origin === request.headers.origin);
