import { useEffect, useRef, type ReactNode } from 'react';
import {
  customerOrderShape,
  type CustomerOrderAnswer,
  type RestaurantAnswer,
} from '../../shared/answers.ts';
import { showTime } from '../../shared/india-time.ts';
import { showMoney } from '../../shared/money.ts';
import { HEADERS } from '../../shared/protocol.ts';
import { REFUSAL_MESSAGES } from '../../shared/refusals.ts';
import { CUSTOMER_SEES, type CustomerStep } from '../../shared/words.ts';
import { PageLink, Place, useFresh, useOpenPage } from '../parts/page.tsx';
import {
  CallButton,
  ConnectionNotice,
  CouldNotLoad,
  Notice,
  OrderLines,
  Outline,
  PageHeading,
} from '../parts/pieces.tsx';
import type { PhoneMemory } from './on-this-phone.ts';

const STEPS = ['placed', 'riderAssigned', 'onItsWay', 'delivered'] as const;
const RESULTS: Partial<Record<CustomerStep, string>> = {
  cancelled: 'Cancelled. You owe nothing',
  notDelivered: 'Not delivered. Please call the restaurant',
};

/** Workflow W3: an order's progress, for the phone that placed it. */
export function OrderStatusPage({
  orderNumber,
  phone,
  restaurant,
}: {
  orderNumber: string;
  phone: PhoneMemory;
  restaurant: RestaurantAnswer | null | undefined;
}): ReactNode {
  const viewingKey = phone.viewingKeyOf(orderNumber);
  const fresh = useFresh({
    path: `/api/orders/${orderNumber}`,
    shape: customerOrderShape,
    ...(viewingKey === undefined ? {} : { headers: { [HEADERS.viewingKey]: viewingKey } }),
    restsWhileHidden: true,
  });
  const { answer: order, refused, couldNotLoad, refresher } = fresh;
  const { spoken } = useOpenPage();

  // A new step is read aloud once. What the page opened with is not news.
  const lastStep = useRef<CustomerStep | null>(null);
  const step = order?.step ?? null;
  useEffect(() => {
    if (step === null) return;
    if (lastStep.current !== null && lastStep.current !== step) {
      spoken.set(RESULTS[step] ?? CUSTOMER_SEES[step]);
    }
    lastStep.current = step;
  }, [step, spoken]);

  return (
    <div className="stack loose">
      <PageHeading>{`Order ${orderNumber}`}</PageHeading>
      {refused !== null ? (
        <Notice kind="problem" loud testId="cannot-show-order">
          <p>{REFUSAL_MESSAGES.NOT_FOUND}</p>
          <PageLink to="/" testId="welcome-page-button" className="button">
            Go to the first page
          </PageLink>
        </Notice>
      ) : order !== null ? (
        <>
          <ConnectionNotice fresh={fresh} />
          <Progress order={order} />
          <Place name="resultCard" orderNumber={orderNumber} />
          <Place name="pleaseCall" orderNumber={orderNumber} />
          <OrderAtCheckout order={order} />
        </>
      ) : couldNotLoad ? (
        <CouldNotLoad words="We could not load this. Try again" again={refresher.refreshNow} />
      ) : (
        <Outline rows={6} />
      )}
      {restaurant ? <CallButton number={restaurant.phoneNumber} whom="the restaurant" /> : null}
      <PageLink to="/menu" testId="back-to-menu-link">
        Back to the menu
      </PageLink>
    </div>
  );
}

function Progress({ order }: { order: CustomerOrderAnswer }): ReactNode {
  const { asker } = useOpenPage();
  const result = RESULTS[order.step];
  if (result !== undefined) {
    return (
      <Notice kind="problem" testId="result-message">
        <h2>{result}</h2>
      </Notice>
    );
  }
  const at = new Map(order.finishedSteps.map((finished) => [finished.step, finished.at]));
  const isActive = order.step !== 'delivered';
  return (
    <>
      <ol className="steps card" data-testid="order-steps">
        {STEPS.map((step) => {
          const finishedAt = at.get(step);
          const isNow = order.step === step;
          return (
            <li
              key={step}
              className={finishedAt === undefined ? undefined : 'finished'}
              aria-current={isNow ? 'step' : undefined}
              data-testid={`step-${step}`}
            >
              <span className="mark" aria-hidden="true">
                {finishedAt === undefined ? '' : '✓'}
              </span>
              <span>
                <span className="name">{CUSTOMER_SEES[step]}</span>
                {isNow && isActive ? <strong> (now)</strong> : null}
                <br />
                <span className="small muted">
                  {finishedAt === undefined
                    ? 'Waiting'
                    : showTime(new Date(finishedAt), asker.now())}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {isActive ? (
        <p className="card cash" data-testid="cash-card">
          Have {showMoney(order.total)} ready in cash
        </p>
      ) : null}
      {order.step === 'placed' || order.step === 'riderAssigned' ? (
        <p data-testid="preparation-note">
          We do not show food preparation here. Call us if you are worried
        </p>
      ) : null}
    </>
  );
}

function OrderAtCheckout({ order }: { order: CustomerOrderAnswer }): ReactNode {
  return (
    <>
      <section className="card stack tight" aria-labelledby="your-order">
        <h2 id="your-order">Your order</h2>
        <OrderLines lines={order.lines} total={order.total} />
      </section>
      {order.address === undefined ? null : (
        <section className="card stack tight" aria-labelledby="address" data-testid="address-card">
          <h2 id="address">Address</h2>
          <p className="kept-lines">{order.address}</p>
        </section>
      )}
    </>
  );
}
