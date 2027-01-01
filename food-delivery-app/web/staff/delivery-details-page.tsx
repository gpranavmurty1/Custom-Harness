import { useState, type ReactNode } from 'react';
import {
  riderOrderPageShape,
  type CustomerAnswer,
  type RiderOrderAnswer,
} from '../../shared/answers.ts';
import { indiaTime, showTime } from '../../shared/india-time.ts';
import { showMoney } from '../../shared/money.ts';
import { PageLink, Place, useFresh, useOpenPage } from '../parts/page.tsx';
import {
  Button,
  CallButton,
  ConnectionNotice,
  CouldNotLoad,
  CustomerCard,
  Notice,
  OrderLines,
  Outline,
  PageHeading,
  Popup,
} from '../parts/pieces.tsx';
import { isStaffOrder, useOrderAction, type OrderAction } from './action.ts';
import { RIDER_SEES } from './deliveries-page.tsx';
import { ActionProblem, useNextPlace } from './staff-pieces.tsx';

/** R2: everything for one delivery, and only the result once it has ended (BR4.8 to BR4.10). */
export function DeliveryDetailsPage({ orderNumber }: { orderNumber: string }): ReactNode {
  const { asker, spoken } = useOpenPage();
  const fresh = useFresh({
    path: `/api/staff/orders/${orderNumber}`,
    shape: riderOrderPageShape,
    restsWhileHidden: true,
  });
  const { answer: order, refused, couldNotLoad, refresher } = fresh;
  const { place, goThere } = useNextPlace<HTMLHeadingElement>();
  const [isAsking, setIsAsking] = useState(false);
  const action = useOrderAction({
    orderNumber,
    step: order?.step,
    onNotSure: refresher.refreshNow,
    onOrder(changed, wasSaved) {
      if (isStaffOrder(changed)) return;
      setIsAsking(false);
      refresher.show({ ...changed, asOf: indiaTime(asker.now()) });
      if (wasSaved) spoken.set(`Order ${orderNumber}: ${RIDER_SEES[changed.state]}`);
      goThere();
    },
  });

  return (
    <div className="stack loose">
      <PageHeading>{`Order ${orderNumber}`}</PageHeading>
      {order === null ? (
        refused !== null ? (
          <Notice kind="problem" loud testId="cannot-open-order">
            <p>You cannot open this order</p>
            <PageLink to="/staff/deliveries" testId="my-deliveries-button" className="button">
              Go to My deliveries
            </PageLink>
          </Notice>
        ) : couldNotLoad ? (
          <CouldNotLoad words="We could not load this. Try again" again={refresher.refreshNow} />
        ) : (
          <Outline rows={6} />
        )
      ) : (
        <>
          <ConnectionNotice fresh={fresh} />
          <h2 ref={place} tabIndex={-1} data-testid="delivery-state">
            {RIDER_SEES[order.state]}
          </h2>
          {isAsking ? null : <ActionProblem action={action} about={`order ${orderNumber}`} />}
          {order.endedAt === undefined ? (
            <ActiveDelivery order={order} action={action} isAsking={isAsking} onAsk={setIsAsking} />
          ) : (
            <ResultOnly order={order} endedAt={order.endedAt} />
          )}
        </>
      )}
    </div>
  );
}

function ActiveDelivery({
  order,
  action,
  isAsking,
  onAsk,
}: {
  order: RiderOrderAnswer;
  action: OrderAction;
  isAsking: boolean;
  onAsk: (isAsking: boolean) => void;
}): ReactNode {
  const { orderNumber, customer, lines = [], total = 0, allowedActions } = order;
  return (
    <>
      <p className="card cash" data-testid="cash-card">
        Collect {showMoney(total)}
      </p>
      {customer === undefined ? null : (
        <>
          <CustomerCard customer={customer} />
          <CallButton number={customer.mobileNumber} whom="the customer" />
          <DirectionsButton customer={customer} />
        </>
      )}
      <section className="card stack tight" aria-labelledby="dishes">
        <h2 id="dishes">Dishes</h2>
        <OrderLines lines={lines} />
      </section>
      {allowedActions.includes('pickUp') ? (
        <Button
          testId="picked-up-button"
          main
          across
          off={action.isSaving}
          label={`${action.isSaving ? 'Saving' : 'I have picked it up'}, order ${orderNumber}`}
          onPress={() => {
            action.act('pickUp');
          }}
        >
          {action.isSaving ? 'Saving' : 'I have picked it up'}
        </Button>
      ) : null}
      {allowedActions.includes('deliver') ? (
        <>
          <Button
            testId="delivered-button"
            main
            across
            label={`Delivered and paid, order ${orderNumber}`}
            onPress={() => {
              onAsk(true);
            }}
          >
            Delivered and paid
          </Button>
          {isAsking ? (
            <ConfirmCashPopup
              total={total}
              orderNumber={orderNumber}
              action={action}
              onClose={() => {
                onAsk(false);
              }}
            />
          ) : null}
        </>
      ) : null}
      <Place name="notDelivered" orderNumber={orderNumber} />
    </>
  );
}

function ConfirmCashPopup({
  total,
  orderNumber,
  action,
  onClose,
}: {
  total: number;
  orderNumber: string;
  action: OrderAction;
  onClose: () => void;
}): ReactNode {
  const { isSaving } = action;
  return (
    <Popup
      testId="confirm-cash-popup"
      question={`Did you collect ${showMoney(total)}?`}
      onClose={isSaving ? undefined : onClose}
    >
      <ActionProblem action={action} about={`order ${orderNumber}`} />
      <div className="buttons">
        <Button testId="go-back-button" off={isSaving} onPress={onClose}>
          Go back
        </Button>
        {action.problem?.canTryAgain === true ? null : (
          <Button
            testId="yes-collected-button"
            main
            off={isSaving}
            onPress={() => {
              action.act('deliver', { cashConfirmed: total });
            }}
          >
            {isSaving ? 'Saving' : 'Yes, collected'}
          </Button>
        )}
      </div>
    </Popup>
  );
}

/** Opens the maps app of this phone, and only when pressed. The app itself contacts no map service. */
function DirectionsButton({ customer }: { customer: CustomerAnswer }): ReactNode {
  const address = encodeURIComponent(
    `${customer.address.replaceAll(/\s*\n\s*/g, ', ')}, ${customer.pinCode}`,
  );
  const isApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  return (
    <a
      className="button across"
      href={isApple ? `maps:?daddr=${address}` : `geo:0,0?q=${address}`}
      data-testid="directions-button"
    >
      Directions
    </a>
  );
}

function ResultOnly({ order, endedAt }: { order: RiderOrderAnswer; endedAt: string }): ReactNode {
  const { asker } = useOpenPage();
  const { orderNumber, state, cash } = order;
  const at = showTime(new Date(endedAt), asker.now());
  if (state === 'cancelled') {
    return (
      <Notice kind="problem" testId="result-only">
        <p>Order {orderNumber} was cancelled. If you have taken cash, call the restaurant</p>
        <p>At {at}</p>
      </Notice>
    );
  }
  if (state === 'givenToAnother') {
    return (
      <Notice testId="result-only">
        <p>Order {orderNumber} was given to someone else</p>
        <p>At {at}</p>
      </Notice>
    );
  }
  return (
    <Notice {...(state === 'delivered' ? { kind: 'done' as const } : {})} testId="result-only">
      <p>
        {RIDER_SEES[state]} at {at}
      </p>
      <p>Cash: {showMoney(cash ?? 0)}</p>
    </Notice>
  );
}
