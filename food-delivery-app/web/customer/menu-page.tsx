import { useEffect, useRef, type ReactNode } from 'react';
import {
  menuShape,
  type DishAnswer,
  type MenuAnswer,
  type RestaurantAnswer,
} from '../../shared/answers.ts';
import { showMoney, totalOf } from '../../shared/money.ts';
import type { DetailField } from '../../shared/order-details.ts';
import { MOST_OF_ONE_DISH } from '../../shared/words.ts';
import { Place, useOnce } from '../parts/page.tsx';
import {
  Button,
  CallButton,
  CouldNotLoad,
  Notice,
  Outline,
  PageHeading,
  TextField,
} from '../parts/pieces.tsx';
import { useCheckout, type Checkout } from './checkout.ts';
import type { PhoneMemory } from './on-this-phone.ts';

const NOT_SURE =
  'We are not sure your order went through. Try again: we will not make a second order.';

const FIELDS: {
  field: DetailField;
  label: string;
  autoComplete: string;
  digits?: boolean;
  long?: boolean;
}[] = [
  { field: 'name', label: 'Name', autoComplete: 'name' },
  { field: 'mobileNumber', label: 'Mobile number', autoComplete: 'tel', digits: true },
  { field: 'address', label: 'Address', autoComplete: 'street-address', long: true },
  { field: 'pinCode', label: 'PIN code', autoComplete: 'postal-code', digits: true },
  { field: 'landmark', label: 'Landmark (optional)', autoComplete: 'off' },
];

/** Menu and order form. U2 replaces the plain menu, and U4 the form. */
export function MenuPage({
  phone,
  restaurant,
}: {
  phone: PhoneMemory;
  /** Null while loading, and undefined when it could not be loaded. */
  restaurant: RestaurantAnswer | null | undefined;
}): ReactNode {
  const { answer, failed, message, again } = useOnce('/api/menu', menuShape);
  const isReady = answer !== null && restaurant !== null;
  return (
    <div className="stack loose">
      <PageHeading>Menu</PageHeading>
      <Place name="orderingOffNotice" />
      {isReady ? (
        <MenuAndForm phone={phone} restaurant={restaurant} menu={answer} onMenuChanged={again} />
      ) : failed ? (
        <CouldNotLoad
          words="We could not load the menu. Try again"
          message={message}
          again={again}
        />
      ) : (
        <Outline rows={6} />
      )}
    </div>
  );
}

function MenuAndForm({
  phone,
  restaurant,
  menu,
  onMenuChanged,
}: {
  phone: PhoneMemory;
  restaurant: RestaurantAnswer | undefined;
  menu: MenuAnswer;
  onMenuChanged: () => void;
}): ReactNode {
  const checkout = useCheckout({
    phone,
    menu,
    businessDayEndsAt: restaurant?.businessDayEndsAt,
    onMenuChanged,
  });
  const { state, quantities, mistakes, reasons, showMistakes } = checkout;
  const isLocked = state.step !== 'filling';
  const whole = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (showMistakes === 0) return;
    const first = whole.current?.querySelector<HTMLElement>(
      '[data-first-mistake], [aria-invalid="true"]',
    );
    first?.focus();
  }, [showMistakes]);

  const lines = menu.groups
    .flatMap((group) => group.dishes)
    .map((dish) => ({ unitPrice: dish.price, quantity: quantities[dish.dishId] ?? 0 }));
  const wholeOrder = reasons.filter((reason) => reason.dishId === undefined);

  return (
    <div className="stack loose" ref={whole}>
      {state.step === 'notSure' ? (
        <PendingOrderNotice checkout={checkout} message={state.message} restaurant={restaurant} />
      ) : null}
      {wholeOrder.length === 0 ? null : (
        <Notice kind="problem" testId="order-refused">
          <ul className="stack tight" tabIndex={-1} data-first-mistake>
            {wholeOrder.map((reason) => (
              <li key={reason.code}>{reason.message}</li>
            ))}
          </ul>
        </Notice>
      )}
      <section className="stack" aria-labelledby="dishes">
        <h2 id="dishes" className="hidden-text">
          Dishes
        </h2>
        {mistakes.lines === undefined ? null : (
          <p className="mistake" tabIndex={-1} data-first-mistake data-testid="lines-mistake">
            {mistakes.lines}
          </p>
        )}
        {menu.groups.map((group) => (
          <section key={group.dishGroupId} aria-labelledby={`group-${group.dishGroupId}`}>
            <h3 id={`group-${group.dishGroupId}`}>{group.name}</h3>
            <ul>
              {group.dishes.map((dish) => (
                <DishRow
                  key={dish.dishId}
                  dish={dish}
                  quantity={quantities[dish.dishId] ?? 0}
                  isLocked={isLocked}
                  problems={reasons
                    .filter((reason) => reason.dishId === dish.dishId)
                    .map((reason) => reason.message)}
                  onChoose={(quantity) => {
                    checkout.choose(dish.dishId, quantity);
                  }}
                />
              ))}
            </ul>
          </section>
        ))}
      </section>
      <form
        className="stack"
        noValidate
        aria-labelledby="your-details"
        onSubmit={(event) => {
          event.preventDefault();
          checkout.placeOrder();
        }}
      >
        <h2 id="your-details">Your details</h2>
        {FIELDS.map(({ field, ...look }) => (
          <TextField
            key={field}
            {...look}
            name={field}
            needed={field !== 'landmark'}
            value={checkout.details[field]}
            mistake={mistakes[field]}
            off={isLocked}
            onType={(value) => {
              checkout.type(field, value);
            }}
            onLeave={() => {
              checkout.leave(field);
            }}
          />
        ))}
        <p className="card cash" role="status" data-testid="order-form-total">
          Cash to pay: {showMoney(totalOf(lines))}
        </p>
        {state.step === 'notSure' ? null : (
          <Button testId="place-order-button" main across submits off={isLocked}>
            {isLocked ? 'Placing your order' : 'Place order'}
          </Button>
        )}
        {restaurant === undefined || state.step === 'notSure' ? null : (
          <CallButton number={restaurant.phoneNumber} whom="the restaurant" />
        )}
      </form>
      <Place name="cartBar" />
    </div>
  );
}

/** The order was sent, and nobody knows yet whether it was saved (BR2.9). */
function PendingOrderNotice({
  checkout,
  message,
  restaurant,
}: {
  checkout: Checkout;
  message: string | undefined;
  restaurant: RestaurantAnswer | undefined;
}): ReactNode {
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    notice.current?.focus();
  }, []);
  return (
    <div ref={notice} tabIndex={-1}>
      <Notice kind="problem" loud testId="pending-order-notice">
        <p>{NOT_SURE}</p>
        {message === undefined ? null : <p className="small">{message}</p>}
        <Button testId="try-again-button" main across onPress={checkout.tryAgain}>
          Try again
        </Button>
        {restaurant === undefined ? null : (
          <CallButton number={restaurant.phoneNumber} whom="the restaurant" />
        )}
      </Notice>
    </div>
  );
}

function DishRow({
  dish,
  quantity,
  isLocked,
  problems,
  onChoose,
}: {
  dish: DishAnswer;
  quantity: number;
  isLocked: boolean;
  problems: string[];
  onChoose: (quantity: number) => void;
}): ReactNode {
  return (
    <li className="dish" data-testid={`dish-${dish.dishId}`}>
      <div className="words">
        <h4 className="dish-name">{dish.name}</h4>
        {dish.description === undefined ? null : <p className="small muted">{dish.description}</p>}
        <p>{showMoney(dish.price)}</p>
        {problems.map((problem) => (
          <p
            key={problem}
            className="mistake"
            tabIndex={-1}
            data-first-mistake
            data-testid={`dish-${dish.dishId}-mistake`}
          >
            {problem}
          </p>
        ))}
      </div>
      {dish.canOrder ? (
        <div className="quantity" role="group" aria-label={`How many ${dish.name}`}>
          <Button
            testId={`dish-${dish.dishId}-minus-button`}
            round
            off={isLocked || quantity === 0}
            label={`One ${dish.name} less`}
            onPress={() => {
              onChoose(quantity - 1);
            }}
          >
            −
          </Button>
          <output data-testid={`dish-${dish.dishId}-quantity`}>{quantity}</output>
          <Button
            testId={`dish-${dish.dishId}-plus-button`}
            round
            off={isLocked || quantity >= MOST_OF_ONE_DISH}
            label={`One ${dish.name} more`}
            onPress={() => {
              onChoose(quantity + 1);
            }}
          >
            +
          </Button>
        </div>
      ) : (
        <p>Cannot be ordered right now</p>
      )}
      {quantity >= MOST_OF_ONE_DISH ? (
        <p className="small">{MOST_OF_ONE_DISH} is the most for one dish</p>
      ) : null}
      <Place name="dishControls" dishId={dish.dishId} />
    </li>
  );
}
