import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';
import type {
  CustomerOrderAnswer,
  MenuAnswer,
  RestaurantAnswer,
  RiderOrderPageAnswer,
  StaffOrderAnswer,
} from '../../../shared/answers.ts';
import { indiaTime } from '../../../shared/india-time.ts';
import { HEADERS } from '../../../shared/protocol.ts';
import { setPageAlarm } from '../../../web/parts/alarm.ts';
import { createAsker } from '../../../web/parts/ask.ts';
import { createOpenPage, PageProvider } from '../../../web/parts/page.tsx';
import { CustomerPages } from '../../../web/customer/customer-pages.tsx';
import { createPhoneMemory } from '../../../web/customer/on-this-phone.ts';
import { StaffPages } from '../../../web/staff/staff-pages.tsx';

/** Pages open in a pretend browser, against a pretend program that each test tells what to answer. */
export interface Sent {
  method: string;
  path: string;
  headers: Headers;
  body: unknown;
}

export interface Reply {
  status?: number;
  body?: unknown;
  /** Sent in this form instead of as JSON. */
  text?: string;
  fingerprint?: string;
  /** Answered after this many milliseconds. */
  after?: number;
}
type Answering = Reply | 'noConnection' | ((sent: Sent) => Reply | 'noConnection');

export const EVENING = '2027-01-04T19:00:00+05:30';
export const at = (time: string): string => `2027-01-04T${time}:00.000+05:30`;
export const now = (): string => indiaTime(new Date());

export const RESTAURANT: RestaurantAnswer = {
  name: 'Test Kitchen',
  phoneNumber: '0000000000',
  businessDayEndsAt: '2027-01-05T05:00:00.000+05:30',
};
export const MENU: MenuAnswer = {
  groups: [
    {
      dishGroupId: 'starters',
      name: 'Starters',
      dishes: [
        { dishId: 'tikka', name: 'Paneer Tikka', price: 220, canOrder: true },
        { dishId: 'soup', name: 'Soup', price: 90, canOrder: false },
      ],
    },
    {
      dishGroupId: 'breads',
      name: 'Breads',
      dishes: [{ dishId: 'naan', name: 'Butter Naan', price: 40, canOrder: true }],
    },
  ],
};
export const CUSTOMER_ORDER: CustomerOrderAnswer = {
  orderNumber: '1040',
  step: 'placed',
  finishedSteps: [{ step: 'placed', at: at('18:42') }],
  lines: [
    { dishName: 'Paneer Tikka', unitPrice: 220, quantity: 1 },
    { dishName: 'Butter Naan', unitPrice: 40, quantity: 3 },
  ],
  total: 340,
  address: '1 Test Street',
  askToCall: false,
  asOf: at('19:00'),
};
export const CUSTOMER = {
  name: 'Asha Test',
  mobileNumber: '9800000001',
  address: '1 Test Street\nFlat 2',
  pinCode: '560001',
};
export const STAFF_ORDER: StaffOrderAnswer = {
  asOf: at('19:00'),
  orderNumber: '1040',
  step: 'placed',
  placedAt: at('18:42'),
  lines: CUSTOMER_ORDER.lines,
  total: 340,
  customer: CUSTOMER,
  allowedActions: ['tellKitchen'],
};
export const RIDER_ORDER: RiderOrderPageAnswer = {
  asOf: at('19:00'),
  orderNumber: '1040',
  state: 'onTheWay',
  step: 'onItsWay',
  placedAt: at('18:42'),
  lines: [{ dishName: 'Paneer Tikka', quantity: 1 }],
  total: 340,
  customer: CUSTOMER,
  allowedActions: ['deliver'],
};

export const refused = (code: string, more: object = {}, message = 'No.'): Reply => ({
  status: code === 'SIGNED_OUT' ? 401 : 409,
  body: { refusals: [{ code, message }], ...more },
});
export const FAULT: Reply = {
  status: 500,
  body: {
    fault: {
      reference: '7F3A 91C2',
      message: 'Something went wrong on our side. Reference 7F3A 91C2.',
    },
  },
};

export interface OpenedPages {
  user: UserEvent;
  /** Everything that the page sent, oldest first. */
  sent: Sent[];
  sentTo(method: string, path: string): Sent[];
  /** From now on, this is the answer. */
  answer(request: string, answering: Answering): void;
  forward(milliseconds: number): Promise<void>;
  hide(isHidden: boolean): Promise<void>;
}

export interface Opening {
  answers?: Record<string, Answering>;
}

const setHidden = (isHidden: boolean): void => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: isHidden ? 'hidden' : 'visible',
  });
};

const forward = async (milliseconds: number): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
};

/** Long enough for an answer, for the page that it opens, and for what that page then asks. */
const settle = async (): Promise<void> => {
  for (let round = 0; round < 3; round += 1) await forward(1);
};

async function open(
  who: 'customer' | 'staff',
  path: string,
  opening: Opening,
): Promise<OpenedPages> {
  const answers = new Map<string, Answering>(Object.entries(opening.answers ?? {}));
  const sent: Sent[] = [];
  const program = async (input: unknown, init: RequestInit = {}): Promise<Response> => {
    const asked: Sent = {
      method: init.method ?? 'GET',
      path: String(input),
      headers: new Headers(init.headers),
      body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
    };
    sent.push(asked);
    const answering = answers.get(`${asked.method} ${asked.path}`);
    const reply = typeof answering === 'function' ? answering(asked) : answering;
    if (reply === undefined || reply === 'noConnection') throw new TypeError('Failed to fetch');
    const { status = 200, body, text, fingerprint, after = 0 } = reply;
    await new Promise((done, stop) => {
      const timer = setTimeout(done, after);
      init.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        stop(new DOMException('Stopped', 'AbortError'));
      });
    });
    return new Response(status === 204 ? null : (text ?? JSON.stringify(body)), {
      status,
      headers: {
        date: new Date().toUTCString(),
        ...(fingerprint === undefined ? {} : { [HEADERS.fingerprint]: fingerprint }),
      },
    });
  };
  window.history.replaceState(null, '', path);
  const page = createOpenPage({
    asker: createAsker(program),
    setAlarm: setPageAlarm,
  });
  render(
    <PageProvider value={page}>
      {who === 'customer' ? <CustomerPages phone={createPhoneMemory()} /> : <StaffPages />}
    </PageProvider>,
  );
  await settle();
  return {
    user: userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTimeAsync(ms) }),
    sent,
    sentTo: (method, to) => sent.filter((one) => one.method === method && one.path === to),
    answer(request, answering) {
      answers.set(request, answering);
    },
    forward,
    async hide(isHidden) {
      setHidden(isHidden);
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'));
        await vi.advanceTimersByTimeAsync(0);
      });
    },
  };
}

export const openCustomer = (path: string, opening: Opening = {}): Promise<OpenedPages> =>
  open('customer', path, {
    answers: {
      'GET /api/restaurant': { body: RESTAURANT },
      'GET /api/menu': { body: MENU },
      ...opening.answers,
    },
  });

const me = (role: 'administrator' | 'rider') => ({
  username: `${role}-a`,
  role,
  endsAt: '2027-01-06T05:00:00.000+05:30',
});
export const openStaff = (
  role: 'administrator' | 'rider',
  path: string,
  opening: Opening = {},
): Promise<OpenedPages> =>
  open('staff', path, {
    answers: { 'GET /api/staff/me': { body: me(role) }, ...opening.answers },
  });
export { me };

/** This phone placed the order before. */
export const rememberOrder = (orderNumber: string, viewingKey: string): void => {
  window.localStorage.setItem('rememberedOrders', JSON.stringify([{ orderNumber, viewingKey }]));
};

export const textOf = (testId: string): string => screen.getByTestId(testId).textContent;
export const press = async (pages: OpenedPages, testId: string): Promise<void> => {
  await pages.user.click(screen.getByTestId(testId));
  await settle();
};
export const typeInto = async (pages: OpenedPages, field: string, words: string): Promise<void> => {
  const place = screen.getByTestId(`${field}-field`);
  await pages.user.clear(place);
  if (words !== '') await pages.user.type(place, words);
};

export function beforeEachPage(): void {
  vi.useFakeTimers({ now: new Date(EVENING) });
  // Testing Library asks for this when time is pretend. It knows it under another tool's name.
  vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) });
  vi.stubGlobal('scrollTo', () => undefined);
  setHidden(false);
  window.localStorage.clear();
  // The pretend browser has no pop-ups of its own. The real ones are tested in real browsers.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
}

export function afterEachPage(): void {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
}
