import type { ReactNode } from 'react';
import {
  staffOrderListShape,
  type StaffOrderListAnswer,
  type StaffOrderRow,
} from '../../shared/answers.ts';
import { showTime } from '../../shared/india-time.ts';
import { showMoney } from '../../shared/money.ts';
import { MOST_ORDERS_IN_A_LIST } from '../../shared/protocol.ts';
import { isActive, STAFF_SEES } from '../../shared/words.ts';
import { PageLink, useFresh, useOpenPage } from '../parts/page.tsx';
import {
  Button,
  ConnectionNotice,
  CouldNotLoad,
  Notice,
  Outline,
  PageHeading,
} from '../parts/pieces.tsx';
import { isStaffOrder, useOrderAction, type AnyOrder } from './action.ts';
import { ActionProblem, useNextPlace } from './staff-pieces.tsx';

/** One row, changed to what an action was answered with. */
const withOrder = (list: StaffOrderListAnswer, order: AnyOrder): StaffOrderListAnswer => ({
  ...list,
  orders: list.orders.map((row) => {
    if (row.orderNumber !== order.orderNumber || !isStaffOrder(order)) return row;
    const [next] = order.allowedActions;
    return {
      ...row,
      step: order.step,
      nextAction: next === 'tellKitchen' || next === 'assignRider' ? next : 'none',
    };
  }),
});

/** Plain A1: active orders first, oldest first, then those finished today (BR4.11). U6 replaces it. */
export function OrdersPage(): ReactNode {
  const fresh = useFresh({
    path: '/api/staff/orders',
    shape: staffOrderListShape,
    restsWhileHidden: false,
  });
  const { answer: list, couldNotLoad, refused, refresher } = fresh;
  const active = list?.orders.filter((order) => isActive(order.step)) ?? [];
  const finished = list?.orders.filter((order) => !isActive(order.step)) ?? [];

  const onOrder = (order: AnyOrder): void => {
    const { answer } = refresher.state.get();
    if (answer !== null) refresher.show(withOrder(answer, order));
  };
  const rows = (orders: StaffOrderRow[]): ReactNode => (
    <ul className="stack order-rows">
      {orders.map((order) => (
        <OrderRow
          key={order.orderNumber}
          order={order}
          onOrder={onOrder}
          onNotSure={refresher.refreshNow}
        />
      ))}
    </ul>
  );

  return (
    <div className="stack loose">
      <PageHeading>Orders</PageHeading>
      <ConnectionNotice fresh={fresh} />
      {list === null ? (
        couldNotLoad || refused !== null ? (
          <CouldNotLoad
            words="We could not load the orders. Try again"
            again={refresher.refreshNow}
          />
        ) : (
          <Outline rows={5} />
        )
      ) : list.orders.length === 0 ? (
        <p data-testid="no-orders">No orders yet today</p>
      ) : (
        <>
          {list.moreNotShown ? (
            <Notice testId="more-not-shown">
              <p>There are more orders. Only the first {MOST_ORDERS_IN_A_LIST} are shown</p>
            </Notice>
          ) : null}
          <section className="stack" aria-labelledby="in-progress">
            <h2 id="in-progress">In progress</h2>
            {active.length === 0 ? <p>None right now</p> : rows(active)}
          </section>
          {finished.length === 0 ? null : (
            <section className="stack" aria-labelledby="finished-today">
              <h2 id="finished-today">Finished today</h2>
              {rows(finished)}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function OrderRow({
  order,
  onOrder,
  onNotSure,
}: {
  order: StaffOrderRow;
  onOrder: (order: AnyOrder) => void;
  onNotSure: () => void;
}): ReactNode {
  const { asker, spoken } = useOpenPage();
  const { orderNumber, step, nextAction } = order;
  const { place, goThere } = useNextPlace<HTMLHeadingElement>();
  const action = useOrderAction({
    orderNumber,
    step,
    onNotSure,
    onOrder(changed, wasSaved) {
      onOrder(changed);
      if (wasSaved && isStaffOrder(changed)) {
        spoken.set(`Order ${orderNumber}: ${STAFF_SEES[changed.step]}`);
        goThere();
      }
    },
  });
  const time = (at: string): string => showTime(new Date(at), asker.now());
  const page = `/staff/orders/${orderNumber}`;
  return (
    <li className="card" data-testid={`order-row-${orderNumber}`}>
      <div className="grow">
        <h3 ref={place} tabIndex={-1}>
          <PageLink to={page} testId={`open-order-${orderNumber}-link`}>
            Order {orderNumber}
          </PageLink>
        </h3>
        <p data-testid={`order-row-${orderNumber}-step`}>{STAFF_SEES[step]}</p>
      </div>
      <p className="small">
        Placed {time(order.placedAt)}
        {order.finishedAt === undefined ? null : `, finished ${time(order.finishedAt)}`}
      </p>
      <p>
        {showMoney(order.total)}, {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
      </p>
      {order.riderName === undefined ? null : <p>Rider: {order.riderName}</p>}
      {nextAction === 'tellKitchen' ? (
        <Button
          testId={`kitchen-told-${orderNumber}-button`}
          main
          label={`${action.isSaving ? 'Saving' : 'Kitchen told'}, order ${orderNumber}`}
          off={action.isSaving}
          onPress={() => {
            action.act('tellKitchen');
          }}
        >
          {action.isSaving ? 'Saving' : 'Kitchen told'}
        </Button>
      ) : null}
      {nextAction === 'assignRider' ? (
        <PageLink
          to={page}
          testId={`assign-rider-${orderNumber}-link`}
          className="button main"
          label={`Assign rider, order ${orderNumber}`}
        >
          Assign rider
        </PageLink>
      ) : null}
      <ActionProblem action={action} about={`order ${orderNumber}`} />
    </li>
  );
}
