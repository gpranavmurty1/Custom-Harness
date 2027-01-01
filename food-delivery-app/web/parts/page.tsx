import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
} from 'react';
import type * as z from 'zod/mini';
import type { SetAlarm } from './alarm.ts';
import type { Asker } from './ask.ts';
import { createRefresher, type Fresh, type Refresher } from './refresher.ts';
import { createStore, useStore, type Store } from './store.ts';

/**
 * Named places that later units fill, page by page (contract C6). An empty place shows nothing, so each
 * unit can be built and tested before the others.
 */
export type PlaceName =
  | 'openingStatus'
  | 'myOrders'
  | 'licenceNumber'
  | 'privacyLink'
  | 'dishControls'
  | 'cartBar'
  | 'orderingOffNotice'
  | 'resultCard'
  | 'pleaseCall'
  | 'newOrderBanner'
  | 'orderingStatus'
  | 'history'
  | 'tillMark'
  | 'warning'
  | 'blockNumber'
  | 'riderAndResult'
  | 'cancel'
  | 'testMark'
  | 'cashTotal'
  | 'takenAwayNotice'
  | 'notDelivered';
/** What a place is told: which order or dish it is about, if any. */
export interface PlaceProps {
  orderNumber?: string;
  dishId?: string;
}
export type Places = Partial<Record<PlaceName, ComponentType<PlaceProps>>>;

/** What every part of an open page can use. */
export interface OpenPage {
  asker: Asker;
  setAlarm: SetAlarm;
  /** The address without the website's name, such as "/order/1040". */
  path: Store<string>;
  goTo: (path: string, how?: { replace?: boolean }) => void;
  /** Whether anyone has moved between pages since everything was loaded. */
  hasMoved: () => boolean;
  /** Read aloud by screen readers, without moving the keyboard's place. */
  spoken: Store<string>;
  places: Places;
}

export function createOpenPage(
  parts: Pick<OpenPage, 'asker' | 'setAlarm'> & { places?: Places },
): OpenPage {
  const path = createStore(window.location.pathname);
  let moved = false;
  window.addEventListener('popstate', () => {
    moved = true;
    path.set(window.location.pathname);
  });
  return {
    places: {},
    ...parts,
    path,
    hasMoved: () => moved,
    spoken: createStore(''),
    goTo(next, { replace = false } = {}) {
      if (replace) window.history.replaceState(null, '', next);
      else window.history.pushState(null, '', next);
      moved = true;
      path.set(next);
      window.scrollTo(0, 0);
    },
  };
}

const PageContext = createContext<OpenPage | null>(null);
export const PageProvider = PageContext.Provider;

export function useOpenPage(): OpenPage {
  const page = useContext(PageContext);
  if (page === null) throw new Error('A page part is used outside a page');
  return page;
}

export function Place({ name, ...about }: PlaceProps & { name: PlaceName }): ReactNode {
  const Filling = useOpenPage().places[name];
  return Filling === undefined ? null : <Filling {...about} />;
}

/** A link inside the app. It changes the page without loading everything again. */
export function PageLink({
  to,
  testId,
  className,
  label,
  children,
}: {
  to: string;
  testId: string;
  className?: string;
  /** The full name, when the words alone do not say enough. */
  label?: string;
  children: ReactNode;
}): ReactNode {
  const { goTo } = useOpenPage();
  const press = (event: MouseEvent): void => {
    // Opening in a new tab or window still works as usual.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    goTo(to);
  };
  return (
    <a href={to} onClick={press} className={className} aria-label={label} data-testid={testId}>
      {children}
    </a>
  );
}

export interface FreshAnswer<Answer> extends Fresh<Answer> {
  refresher: Refresher<Answer>;
}

/** An answer that stays up to date while the page is open. */
export function useFresh<Answer>(question: {
  path: string;
  shape: z.ZodMiniType<Answer>;
  headers?: Record<string, string>;
  restsWhileHidden: boolean;
}): FreshAnswer<Answer> {
  const { asker, setAlarm } = useOpenPage();
  // Each page asks one question for as long as it is open. Another order is another page (see `key`).
  const [refresher] = useState(() => createRefresher({ asker, setAlarm, ...question }));
  useEffect(() => {
    refresher.start();
    return () => {
      refresher.stop();
    };
  }, [refresher]);
  return { ...useStore(refresher.state), refresher };
}

/** Reads something once when the page opens, and again when asked to. */
export function useOnce<Answer>(
  path: string,
  shape: z.ZodMiniType<Answer>,
): { answer: Answer | null; failed: boolean; message: string | undefined; again: () => void } {
  const { asker } = useOpenPage();
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<{
    answer: Answer | null;
    failed: boolean;
    message: string | undefined;
  }>({ answer: null, failed: false, message: undefined });
  useEffect(() => {
    const leaving = new AbortController();
    void asker.ask(path, { shape, signal: leaving.signal }).then((outcome) => {
      if (leaving.signal.aborted) return;
      if (outcome.kind === 'answer') {
        setState({ answer: outcome.answer, failed: false, message: undefined });
        return;
      }
      const message = outcome.kind === 'unclear' ? outcome.message : undefined;
      // What was already shown stays.
      setState((before) => ({ ...before, failed: before.answer === null, message }));
    });
    return () => {
      leaving.abort();
    };
  }, [asker, path, shape, tries]);
  return {
    ...state,
    again: () => {
      setState((before) => ({ ...before, failed: false, message: undefined }));
      setTries((count) => count + 1);
    },
  };
}
