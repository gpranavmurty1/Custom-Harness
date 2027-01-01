import type { ReactNode } from 'react';
import { riderDeliveriesShape, type RiderOrderAnswer } from '../../shared/answers.ts';
import { showTime } from '../../shared/india-time.ts';
import { showMoney } from '../../shared/money.ts';
import type { RiderOrderState } from '../../shared/words.ts';
import { PageLink, Place, useFresh, useOpenPage } from '../parts/page.tsx';
import { ConnectionNotice, CouldNotLoad, Outline, PageHeading } from '../parts/pieces.tsx';

export const RIDER_SEES: Record<RiderOrderState, string> = {
  toPickUp: 'To pick up',
  onTheWay: 'On the way',
  delivered: 'Delivered',
  notDelivered: 'Not delivered',
  cancelled: 'Cancelled',
  givenToAnother: 'Given to someone else',
};

/** R1: on the way, to pick up, and finished today (BR4.7). */
export function DeliveriesPage(): ReactNode {
  const fresh = useFresh({
    path: '/api/staff/deliveries',
    shape: riderDeliveriesShape,
    restsWhileHidden: true,
  });
  const { answer, couldNotLoad, refused, refresher } = fresh;
  const inState = (state: RiderOrderState): RiderOrderAnswer[] =>
    answer?.active.filter((order) => order.state === state) ?? [];
  return (
    <div className="stack loose">
      <PageHeading>My deliveries</PageHeading>
      <ConnectionNotice fresh={fresh} />
      <Place name="cashTotal" />
      <Place name="takenAwayNotice" />
      {answer === null ? (
        couldNotLoad || refused !== null ? (
          <CouldNotLoad
            words="We could not load your deliveries. Try again"
            again={refresher.refreshNow}
          />
        ) : (
          <Outline />
        )
      ) : (
        <>
          {answer.active.length === 0 ? (
            <p data-testid="no-deliveries">No deliveries right now</p>
          ) : null}
          <Part name="On the way" id="on-the-way" orders={inState('onTheWay')} />
          <Part name="To pick up" id="to-pick-up" orders={inState('toPickUp')} />
          <Part name="Finished today" id="finished-today" orders={answer.finishedToday} />
        </>
      )}
    </div>
  );
}

function Part({
  name,
  id,
  orders,
}: {
  name: string;
  id: string;
  orders: RiderOrderAnswer[];
}): ReactNode {
  if (orders.length === 0) return null;
  return (
    <section className="stack" aria-labelledby={id} data-testid={`${id}-part`}>
      <h2 id={id}>{name}</h2>
      <ul className="stack">
        {orders.map((order) => (
          <DeliveryCard key={order.orderNumber} order={order} />
        ))}
      </ul>
    </section>
  );
}

function DeliveryCard({ order }: { order: RiderOrderAnswer }): ReactNode {
  const { asker } = useOpenPage();
  const { orderNumber, state, total, customer, endedAt, cash } = order;
  return (
    <li className="card stack tight" data-testid={`delivery-${orderNumber}`}>
      <h3>
        <PageLink
          to={`/staff/deliveries/${orderNumber}`}
          testId={`open-delivery-${orderNumber}-link`}
        >
          Order {orderNumber}
        </PageLink>
      </h3>
      {total === undefined ? null : <p>Collect {showMoney(total)}</p>}
      {customer === undefined ? null : (
        <p className="kept-lines">
          {customer.address}
          {'\n'}
          {customer.pinCode}
        </p>
      )}
      {endedAt === undefined ? null : (
        <p>
          {RIDER_SEES[state]} at {showTime(new Date(endedAt), asker.now())}
        </p>
      )}
      {cash === undefined ? null : <p>Cash: {showMoney(cash)}</p>}
    </li>
  );
}
