import { useCallback, useEffect, useState, type ReactNode } from 'react';
import * as z from 'zod/mini';
import { staffMeShape, type StaffMeAnswer } from '../../shared/answers.ts';
import type { Role } from '../../shared/words.ts';
import { hasCode } from '../parts/ask.ts';
import { PageLink, Place, useOpenPage } from '../parts/page.tsx';
import { CouldNotLoad, Frame, Notice, Outline } from '../parts/pieces.tsx';
import { useStore } from '../parts/store.ts';
import { NOT_CONFIRMED } from './action.ts';
import { DeliveriesPage } from './deliveries-page.tsx';
import { DeliveryDetailsPage } from './delivery-details-page.tsx';
import { OrderDetailsPage } from './order-details-page.tsx';
import { OrdersPage } from './orders-page.tsx';
import { SignInPage } from './sign-in-page.tsx';

const HOME: Record<Role, { path: string; name: string }> = {
  administrator: { path: '/staff/orders', name: 'Orders' },
  rider: { path: '/staff/deliveries', name: 'My deliveries' },
};

/** The page at this address, if this role has it. The program checks every request as well (BR1.8). */
function pageFor(role: Role, path: string): ReactNode {
  const { path: home } = HOME[role];
  if (path === home) return role === 'administrator' ? <OrdersPage /> : <DeliveriesPage />;
  const [, orderNumber] = path.startsWith(`${home}/`)
    ? (/\/([0-9]{1,9})$/.exec(path.slice(home.length)) ?? [])
    : [];
  if (orderNumber === undefined) return null;
  return role === 'administrator' ? (
    <OrderDetailsPage key={orderNumber} orderNumber={orderNumber} />
  ) : (
    <DeliveryDetailsPage key={orderNumber} orderNumber={orderNumber} />
  );
}

type Session =
  | { state: 'asking' }
  | { state: 'couldNotAsk'; message: string | undefined }
  | { state: 'signedOut'; hasEnded: boolean }
  /** `endings` is how many sign-ins had ended when this one began. */
  | { state: 'signedIn'; me: StaffMeAnswer; endings: number };

export function StaffPages(): ReactNode {
  const { asker, path } = useOpenPage();
  const now = useStore(path);
  const endings = useStore(asker.signInEnded);
  const [session, setSession] = useState<Session>({ state: 'asking' });

  const signedIn = useCallback(
    (me: StaffMeAnswer): void => {
      setSession({ state: 'signedIn', me, endings: asker.signInEnded.get() });
    },
    [asker],
  );
  const whoAmI = useCallback(async (): Promise<void> => {
    const outcome = await asker.ask('/api/staff/me', { shape: staffMeShape });
    if (outcome.kind === 'answer') {
      signedIn(outcome.answer);
    } else if (outcome.kind === 'refused' && hasCode(outcome, 'SIGNED_OUT')) {
      setSession((before) =>
        before.state === 'signedIn' || before.state === 'signedOut'
          ? before
          : // Someone who opens the sign-in page itself expects to sign in.
            { state: 'signedOut', hasEnded: path.get() !== '/staff' },
      );
    } else {
      const message = outcome.kind === 'unclear' ? outcome.message : undefined;
      setSession((before) =>
        before.state === 'signedIn' || before.state === 'signedOut'
          ? before
          : { state: 'couldNotAsk', message },
      );
    }
  }, [asker, path, signedIn]);

  useEffect(() => {
    void whoAmI();
    // Someone else may have signed in from another tab of this browser.
    const lookAgain = (): void => {
      if (document.visibilityState === 'visible') void whoAmI();
    };
    document.addEventListener('visibilitychange', lookAgain);
    return () => {
      document.removeEventListener('visibilitychange', lookAgain);
    };
  }, [whoAmI]);

  if (session.state === 'asking' || session.state === 'couldNotAsk') {
    return (
      <Frame bar={<span>Staff</span>}>
        {session.state === 'asking' ? (
          <Outline />
        ) : (
          <CouldNotLoad
            words="We could not load this. Try again"
            message={session.message}
            again={() => {
              setSession({ state: 'asking' });
              void whoAmI();
            }}
          />
        )}
      </Frame>
    );
  }
  // The moment a sign-in ends, no order stays on the screen (BR4.14).
  const hasEndedNow = session.state === 'signedIn' && session.endings !== endings;
  if (session.state === 'signedOut' || hasEndedNow) {
    return (
      <Frame bar={<span>Staff</span>}>
        <SignInPage
          hasEnded={hasEndedNow || (session.state === 'signedOut' && session.hasEnded)}
          onSignedIn={signedIn}
        />
      </Frame>
    );
  }
  return (
    <SignedInPages
      key={session.me.username}
      me={session.me}
      path={now}
      onSignedOut={() => {
        setSession({ state: 'signedOut', hasEnded: false });
      }}
    />
  );
}

function SignedInPages({
  me,
  path,
  onSignedOut,
}: {
  me: StaffMeAnswer;
  path: string;
  onSignedOut: () => void;
}): ReactNode {
  const { asker, goTo } = useOpenPage();
  const home = HOME[me.role];
  const page = pageFor(me.role, path);
  const isElsewhere = page === null;
  useEffect(() => {
    if (isElsewhere) goTo(home.path, { replace: true });
  }, [isElsewhere, goTo, home]);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isNotSure, setIsNotSure] = useState(false);

  const signOut = async (): Promise<void> => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setIsNotSure(false);
    const outcome = await asker.ask('/api/staff/sign-out', { body: {}, shape: z.undefined() });
    setIsSigningOut(false);
    // A sign-in that had already ended is just as good.
    if (
      outcome.kind === 'answer' ||
      (outcome.kind === 'refused' && hasCode(outcome, 'SIGNED_OUT'))
    ) {
      goTo('/staff', { replace: true });
      onSignedOut();
    } else {
      setIsNotSure(true);
    }
  };

  return (
    <Frame
      wide={me.role === 'administrator'}
      bar={
        <nav className="staff-menu" aria-label="Staff">
          <PageLink to={home.path} testId="home-link">
            {home.name}
          </PageLink>
          <span className="who push" data-testid="signed-in-as">
            {me.username}
          </span>
          <button
            type="button"
            aria-disabled={isSigningOut}
            data-testid="sign-out-button"
            onClick={() => {
              void signOut();
            }}
          >
            {isSigningOut ? 'Signing out' : 'Sign out'}
          </button>
        </nav>
      }
      above={
        <>
          {isNotSure ? (
            <Notice kind="problem" loud across testId="sign-out-problem">
              <p>{NOT_CONFIRMED}</p>
            </Notice>
          ) : null}
          <Place name="newOrderBanner" />
          <Place name="orderingStatus" />
        </>
      }
    >
      {page}
    </Frame>
  );
}
