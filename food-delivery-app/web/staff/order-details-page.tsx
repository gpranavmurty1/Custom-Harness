import { useState, type ReactNode } from 'react';
import { ridersShape, staffOrderShape, type RiderAnswer } from '../../shared/answers.ts';
import { showTime } from '../../shared/india-time.ts';
import { STAFF_SEES } from '../../shared/words.ts';
import { PageLink, Place, useFresh, useOpenPage } from '../parts/page.tsx';
import {
  Button,
  CallButton,
  ChoiceField,
  ConnectionNotice,
  CouldNotLoad,
  CustomerCard,
  Notice,
  OrderLines,
  Outline,
  PageHeading,
} from '../parts/pieces.tsx';
import { isStaffOrder, useOrderAction } from './action.ts';
import { ActionProblem, useNextPlace } from './staff-pieces.tsx';

/** Plain A2: one order, telling the kitchen and choosing a rider (W4, W5). U6 replaces it. */
export function OrderDetailsPage({ orderNumber }: { orderNumber: string }): ReactNode {
  const { asker, spoken } = useOpenPage();
  const fresh = useFresh({
    path: `/api/staff/orders/${orderNumber}`,
    shape: staffOrderShape,
    restsWhileHidden: false,
  });
  const { answer: order, refused, couldNotLoad, refresher } = fresh;
  const { place, goThere } = useNextPlace<HTMLHeadingElement>();
  const action = useOrderAction({
    orderNumber,
    step: order?.step,
    onNotSure: refresher.refreshNow,
    onOrder(changed, wasSaved) {
      if (!isStaffOrder(changed)) return;
      refresher.show(changed);
      if (wasSaved) spoken.set(`Order ${orderNumber}: ${STAFF_SEES[changed.step]}`);
      goThere();
    },
  });
  const time = (at: string): string => showTime(new Date(at), asker.now());

  if (order === null) {
    return (
      <div className="stack loose">
        <PageHeading>{`Order ${orderNumber}`}</PageHeading>
        {refused !== null ? (
          <Notice kind="problem" loud testId="order-not-found">
            <p>We could not find this order</p>
            <PageLink to="/staff/orders" testId="orders-button" className="button">
              Go to Orders
            </PageLink>
          </Notice>
        ) : couldNotLoad ? (
          <CouldNotLoad words="We could not load this. Try again" again={refresher.refreshNow} />
        ) : (
          <Outline rows={6} />
        )}
      </div>
    );
  }

  const canTell = order.allowedActions.includes('tellKitchen');
  const canAssign = order.allowedActions.includes('assignRider');
  return (
    <div className="stack loose">
      <PageHeading>{`Order ${orderNumber}`}</PageHeading>
      <ConnectionNotice fresh={fresh} />
      <Place name="warning" orderNumber={orderNumber} />
      <ActionProblem action={action} about={`order ${orderNumber}`} />
      <div className="side-by-side stack">
        <div className="stack">
          <section className="card stack tight" aria-labelledby="summary">
            <h2 id="summary" ref={place} tabIndex={-1} data-testid="order-step">
              {STAFF_SEES[order.step]}
            </h2>
            <p>Placed {time(order.placedAt)}</p>
            {order.finishedAt === undefined ? null : <p>Finished {time(order.finishedAt)}</p>}
            <OrderLines lines={order.lines} total={order.total} />
          </section>
          <Place name="tillMark" orderNumber={orderNumber} />
          <Place name="testMark" orderNumber={orderNumber} />
          {canTell ? (
            <Button
              testId="kitchen-told-button"
              main
              across
              off={action.isSaving}
              label={`${action.isSaving ? 'Saving' : 'Kitchen told'}, order ${orderNumber}`}
              onPress={() => {
                action.act('tellKitchen');
              }}
            >
              {action.isSaving ? 'Saving' : 'Kitchen told'}
            </Button>
          ) : null}
        </div>
        <div className="stack">
          {order.customer === undefined ? (
            <p data-testid="details-removed">Details removed</p>
          ) : (
            <>
              <CustomerCard customer={order.customer} showsNumber />
              <CallButton number={order.customer.mobileNumber} whom="the customer" />
            </>
          )}
          <Place name="blockNumber" orderNumber={orderNumber} />
          <section className="card stack" aria-labelledby="rider" data-testid="rider-part">
            <h2 id="rider">Rider</h2>
            {order.rider !== undefined ? (
              <p data-testid="rider-name">{order.rider.username}</p>
            ) : canAssign ? (
              <RiderChooser
                isSaving={action.isSaving}
                orderNumber={orderNumber}
                onChosen={(riderId) => {
                  action.act('assignRider', { riderId });
                }}
              />
            ) : canTell ? (
              <p>Tell the kitchen first</p>
            ) : (
              <p>No rider</p>
            )}
          </section>
          <Place name="riderAndResult" orderNumber={orderNumber} />
          <Place name="cancel" orderNumber={orderNumber} />
        </div>
      </div>
      <Place name="history" orderNumber={orderNumber} />
    </div>
  );
}

function RiderChooser({
  isSaving,
  orderNumber,
  onChosen,
}: {
  isSaving: boolean;
  orderNumber: string;
  onChosen: (riderId: string) => void;
}): ReactNode {
  const riders = useFresh({
    path: '/api/staff/riders',
    shape: ridersShape,
    restsWhileHidden: false,
  });
  const [chosen, setChosen] = useState<RiderAnswer | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  if (riders.answer === null) {
    return riders.couldNotLoad || riders.refused !== null ? (
      <CouldNotLoad
        words="We could not load the riders. Try again"
        again={riders.refresher.refreshNow}
      />
    ) : (
      <Outline rows={2} />
    );
  }
  const { list } = riders.answer;
  if (list.length === 0 && chosen === null) {
    return <p data-testid="no-riders">There are no riders to choose</p>;
  }
  // A refresh never clears the choice. If that rider has gone, the page says so.
  const isGone = chosen !== null && !list.some((rider) => rider.staffId === chosen.staffId);
  const shown = isGone ? [chosen, ...list] : list;
  return (
    <div className="stack">
      <ChoiceField
        label="Rider"
        name="rider"
        value={chosen?.staffId ?? ''}
        off={isSaving}
        mistake={
          isGone
            ? `${chosen.username} can no longer be chosen. Choose another`
            : isMissing
              ? 'Choose a rider'
              : null
        }
        choices={[
          { value: '', words: 'Choose a rider' },
          ...shown.map((rider) => ({ value: rider.staffId, words: rider.username })),
        ]}
        onType={(staffId) => {
          setChosen(shown.find((rider) => rider.staffId === staffId) ?? null);
          setIsMissing(false);
        }}
      />
      <Button
        testId="assign-rider-button"
        main
        across
        off={isSaving}
        label={`${isSaving ? 'Saving' : 'Assign rider'}, order ${orderNumber}`}
        onPress={() => {
          if (chosen === null) setIsMissing(true);
          else if (!isGone) onChosen(chosen.staffId);
        }}
      >
        {isSaving ? 'Saving' : 'Assign rider'}
      </Button>
    </div>
  );
}
