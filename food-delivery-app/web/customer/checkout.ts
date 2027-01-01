import { useEffect, useRef, useState } from 'react';
import { placedOrderShape, type MenuAnswer } from '../../shared/answers.ts';
import { businessDayOf } from '../../shared/india-time.ts';
import {
  CHOOSE_A_DISH,
  DETAIL_FIELDS,
  problemWith,
  tidyDetails,
  type CustomerDetails,
  type DetailField,
} from '../../shared/order-details.ts';
import { totalOf } from '../../shared/money.ts';
import { PLACE_ORDER_REFUSALS, type Refusal } from '../../shared/refusals.ts';
import type { PlaceOrderRequest } from '../../shared/requests.ts';
import { newKey } from '../parts/keys.ts';
import { useOpenPage } from '../parts/page.tsx';
import { isOver, type PendingCheckout, type PhoneMemory } from './on-this-phone.ts';

export type Mistakes = Partial<Record<DetailField | 'lines', string>>;
export type Quantities = Readonly<Record<string, number>>;

export type CheckoutState =
  | { step: 'filling' }
  | { step: 'sending' }
  /** No clear answer: the form is locked until there is one (BR2.9). */
  | { step: 'notSure'; pending: PendingCheckout; message?: string | undefined };

export interface Checkout {
  state: CheckoutState;
  details: CustomerDetails;
  quantities: Quantities;
  mistakes: Mistakes;
  /** Reasons that belong to a dish or to the whole order, not to a field. */
  reasons: Refusal[];
  /** Goes up each time that the first mistake should get the keyboard. */
  showMistakes: number;
  type: (field: DetailField, value: string) => void;
  leave: (field: DetailField) => void;
  choose: (dishId: string, quantity: number) => void;
  placeOrder: () => void;
  tryAgain: () => void;
}

const without = (mistakes: Mistakes, repaired: keyof Mistakes): Mistakes =>
  Object.fromEntries(Object.entries(mistakes).filter(([name]) => name !== repaired));

const NOTHING_TYPED: CustomerDetails = {
  name: '',
  mobileNumber: '',
  address: '',
  pinCode: '',
  landmark: '',
};

const quantitiesOf = (request: PlaceOrderRequest): Quantities =>
  Object.fromEntries(request.lines.map((line) => [line.dishId, line.quantity]));

/** Workflow W2: from "Place order" to a clear answer. */
export function useCheckout({
  phone,
  menu,
  businessDayEndsAt,
  onMenuChanged,
}: {
  phone: PhoneMemory;
  menu: MenuAnswer;
  businessDayEndsAt: string | undefined;
  onMenuChanged: () => void;
}): Checkout {
  const { asker, goTo } = useOpenPage();
  const [waiting] = useState(() => {
    const pending = phone.pending();
    if (pending === null) return null;
    if (businessDayEndsAt !== undefined && isOver(pending, businessDayEndsAt)) {
      phone.forgetPending(pending.whatWasSent.checkoutKey);
      return null;
    }
    return pending;
  });
  const sentBefore = waiting?.whatWasSent;
  const [state, setState] = useState<CheckoutState>(
    waiting === null ? { step: 'filling' } : { step: 'notSure', pending: waiting },
  );
  const [details, setDetails] = useState<CustomerDetails>({
    ...NOTHING_TYPED,
    ...sentBefore?.customer,
    landmark: sentBefore?.customer.landmark ?? '',
  });
  const [quantities, setQuantities] = useState<Quantities>(
    sentBefore === undefined ? {} : quantitiesOf(sentBefore),
  );
  const [mistakes, setMistakes] = useState<Mistakes>({});
  const [reasons, setReasons] = useState<Refusal[]>([]);
  const [showMistakes, setShowMistakes] = useState(0);
  /** The same for every try, until an order was placed with it. */
  const checkoutKey = useRef(sentBefore?.checkoutKey ?? newKey());
  /** Two presses in the same moment must not send twice. */
  const isSending = useRef(false);

  const pendingNow = state.step === 'notSure' ? state.pending : null;
  useEffect(() => {
    if (pendingNow === null) return;
    // The page may stay open past 5 am. The phone then forgets the waiting order, and the form opens.
    const { endsAt } = businessDayOf(new Date(pendingNow.sentAt));
    const timer = setTimeout(
      () => {
        phone.forgetPending(pendingNow.whatWasSent.checkoutKey);
        checkoutKey.current = newKey();
        setState({ step: 'filling' });
      },
      Math.max(0, endsAt.getTime() - asker.now().getTime()),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [pendingNow, asker, phone]);

  const send = async (pending: PendingCheckout): Promise<void> => {
    if (isSending.current) return;
    const { whatWasSent } = pending;
    const other = phone.pending();
    if (other !== null && other.whatWasSent.checkoutKey !== whatWasSent.checkoutKey) {
      // Another open page on this phone has an order without a clear answer. That one comes first.
      checkoutKey.current = other.whatWasSent.checkoutKey;
      setDetails(tidyDetails(other.whatWasSent.customer));
      setQuantities(quantitiesOf(other.whatWasSent));
      setState({ step: 'notSure', pending: other });
      return;
    }
    isSending.current = true;
    // Kept before it is sent: a closed page can still find out what became of it.
    phone.keepPending(pending);
    setState({ step: 'sending' });
    setReasons([]);
    const outcome = await asker.ask('/api/orders', { body: whatWasSent, shape: placedOrderShape });
    isSending.current = false;

    if (outcome.kind === 'answer') {
      phone.remember(outcome.answer);
      phone.forgetPending(whatWasSent.checkoutKey);
      goTo(`/order/${outcome.answer.orderNumber}`);
      return;
    }
    if (
      outcome.kind === 'refused' &&
      outcome.refusals.every(({ code }) => PLACE_ORDER_REFUSALS.includes(code))
    ) {
      phone.forgetPending(whatWasSent.checkoutKey);
      setState({ step: 'filling' });
      const isField = ({ field, dishId }: Refusal): boolean =>
        dishId === undefined && (field === 'lines' || DETAIL_FIELDS.some((one) => one === field));
      setMistakes(
        Object.fromEntries(
          outcome.refusals.filter(isField).map(({ field, message }) => [field, message] as const),
        ) as Mistakes,
      );
      setReasons(outcome.refusals.filter((refusal) => !isField(refusal)));
      setShowMistakes((count) => count + 1);
      const { refusals } = outcome;
      if (refusals.some(({ code }) => code === 'DISH_UNAVAILABLE' || code === 'PRICE_CHANGED')) {
        onMenuChanged();
      }
      return;
    }
    const message = outcome.kind === 'unclear' ? outcome.message : undefined;
    setState({ step: 'notSure', pending, message });
  };

  return {
    state,
    details,
    quantities,
    mistakes,
    reasons,
    showMistakes,
    type(field, value) {
      setDetails((before) => ({ ...before, [field]: value }));
      // A message goes as soon as the mistake is repaired, and never appears in the middle of typing.
      if (mistakes[field] !== undefined) {
        const problem = problemWith(field, tidyDetails({ ...details, [field]: value })[field]);
        if (problem === null) setMistakes((before) => without(before, field));
      }
    },
    leave(field) {
      if (details[field] === '') return;
      const problem = problemWith(field, tidyDetails(details)[field]);
      if (problem !== null) setMistakes((before) => ({ ...before, [field]: problem }));
    },
    choose(dishId, quantity) {
      setQuantities((before) => ({ ...before, [dishId]: quantity }));
      setMistakes((before) => without(before, 'lines'));
      setReasons((before) => before.filter((reason) => reason.dishId !== dishId));
    },
    placeOrder() {
      if (state.step !== 'filling') return;
      const tidied = tidyDetails(details);
      const chosen = menu.groups
        .flatMap((group) => group.dishes)
        .map((dish) => ({ dish, quantity: quantities[dish.dishId] ?? 0 }))
        .filter(({ dish, quantity }) => dish.canOrder && quantity > 0);
      const found: Mistakes = {};
      if (chosen.length === 0) found.lines = CHOOSE_A_DISH;
      for (const field of DETAIL_FIELDS) {
        const problem = problemWith(field, tidied[field]);
        if (problem !== null) found[field] = problem;
      }
      setMistakes(found);
      if (Object.keys(found).length > 0) {
        setShowMistakes((count) => count + 1);
        return;
      }
      const { landmark, ...needed } = tidied;
      void send({
        sentAt: asker.now().toISOString(),
        whatWasSent: {
          checkoutKey: checkoutKey.current,
          lines: chosen.map(({ dish, quantity }) => ({ dishId: dish.dishId, quantity })),
          totalSeen: totalOf(
            chosen.map(({ dish, quantity }) => ({ unitPrice: dish.price, quantity })),
          ),
          // U1 uses no real details, so it has no box to tick. U4 adds it.
          consent: false,
          customer: landmark === '' ? needed : { ...needed, landmark },
        },
      });
    },
    tryAgain() {
      if (state.step === 'notSure') void send(state.pending);
    },
  };
}
