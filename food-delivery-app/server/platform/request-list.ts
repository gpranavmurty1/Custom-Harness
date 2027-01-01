/**
 * Every request that the app accepts, and who may use it (NFR7.1, NFR7.2).
 *
 * A request that is missing here is refused, and the app does not start if it has one without an entry.
 * The access tests are made from this list, so a new request is tested for every kind of person.
 */
export type WhoMayAsk =
  /** Anyone. Nothing about an order or a person is shown. */
  | 'anyone'
  /** Whoever has the key of this order. */
  | 'viewingKey'
  | 'administrator'
  | 'rider'
  /** Any signed-in person. The block then decides, for example whether an order is this rider's. */
  | 'signedIn';

export interface ListedRequest {
  /** The name used in records, never the typed address. */
  kind: string;
  method: 'GET' | 'POST';
  path: string;
  who: WhoMayAsk;
  /** Saves something. It must come from the app's own address, and uses the kept connections. */
  changes: boolean;
  /** Counts for "Orders in 10 minutes". */
  isOrder?: true;
  /** Counts as a real failure when it ends in a fault (NFR6.1). */
  matters?: true;
  /** Not a page of ours: no page version is asked for. */
  withoutPageVersion?: true;
}

export const REQUEST_LIST = [
  {
    kind: 'practiceOrder',
    method: 'GET',
    path: '/api/working',
    who: 'anyone',
    changes: false,
    withoutPageVersion: true,
  },
  { kind: 'restaurant', method: 'GET', path: '/api/restaurant', who: 'anyone', changes: false },
  { kind: 'menu', method: 'GET', path: '/api/menu', who: 'anyone', changes: false },
  {
    kind: 'placeOrder',
    method: 'POST',
    path: '/api/orders',
    who: 'anyone',
    changes: true,
    isOrder: true,
    matters: true,
  },
  {
    kind: 'customerOrder',
    method: 'GET',
    path: '/api/orders/:orderNumber',
    who: 'viewingKey',
    changes: false,
  },
  { kind: 'signIn', method: 'POST', path: '/api/staff/sign-in', who: 'anyone', changes: true },
  { kind: 'signOut', method: 'POST', path: '/api/staff/sign-out', who: 'signedIn', changes: true },
  { kind: 'staffMe', method: 'GET', path: '/api/staff/me', who: 'signedIn', changes: false },
  {
    kind: 'riders',
    method: 'GET',
    path: '/api/staff/riders',
    who: 'administrator',
    changes: false,
  },
  {
    kind: 'staffOrders',
    method: 'GET',
    path: '/api/staff/orders',
    who: 'administrator',
    changes: false,
  },
  {
    kind: 'staffOrder',
    method: 'GET',
    path: '/api/staff/orders/:orderNumber',
    who: 'signedIn',
    changes: false,
  },
  {
    kind: 'orderAction',
    method: 'POST',
    path: '/api/staff/orders/:orderNumber/actions',
    who: 'signedIn',
    changes: true,
    matters: true,
  },
  {
    kind: 'deliveries',
    method: 'GET',
    path: '/api/staff/deliveries',
    who: 'rider',
    changes: false,
  },
] as const satisfies readonly ListedRequest[];

export type RequestKind = (typeof REQUEST_LIST)[number]['kind'];

export function listedRequest(kind: RequestKind): ListedRequest {
  const found = REQUEST_LIST.find((request) => request.kind === kind);
  if (found === undefined) throw new Error(`The request "${kind}" is not in the request list`);
  return found;
}

/** Called for every address that the program answers. Stops the start if nobody said who may use it. */
export function checkIsListed(method: string, path: string): void {
  // The answer to HEAD is the one to GET, without its content.
  const asked = method === 'HEAD' ? 'GET' : method;
  const known = REQUEST_LIST.some((request) => request.method === asked && request.path === path);
  if (!known) {
    throw new Error(`Nobody has said who may use ${method} ${path}. Add it to the request list`);
  }
}
