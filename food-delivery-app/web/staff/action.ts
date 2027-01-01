import { useEffect, useRef, useState } from 'react';
import {
  actionDoneShape,
  type RiderOrderAnswer,
  type StaffOrderAnswer,
} from '../../shared/answers.ts';
import type { OrderActionRequest } from '../../shared/requests.ts';
import type { OrderStep, PageAction } from '../../shared/words.ts';
import { newKey } from '../parts/keys.ts';
import { useOpenPage } from '../parts/page.tsx';

export type AnyOrder = StaffOrderAnswer | RiderOrderAnswer;
export const isStaffOrder = (order: AnyOrder): order is StaffOrderAnswer => !('state' in order);

export const NOT_CONFIRMED = 'Not confirmed. Check your connection and try again.';

export interface Problem {
  words: string;
  /** The reference of a fault on our side. */
  more?: string | undefined;
  canTryAgain: boolean;
}

type Extra = Pick<OrderActionRequest, 'riderId' | 'cashConfirmed'>;

export interface OrderAction {
  isSaving: boolean;
  problem: Problem | null;
  act: (action: PageAction, more?: Extra) => void;
  tryAgain: () => void;
}

/**
 * One press on a button that saves (BR4.12, W8). Nothing looks saved before the program said so, and
 * trying again sends the same key, so nothing happens twice.
 */
export function useOrderAction({
  orderNumber,
  step,
  onOrder,
  onNotSure,
}: {
  orderNumber: string;
  /** The step that this page shows. The program refuses if the order has moved on (BR3.2). */
  step: OrderStep | undefined;
  /** The order as it is now, after a saved change or after someone else acted first. */
  onOrder: (order: AnyOrder, wasSaved: boolean) => void;
  /** Nobody knows whether it was saved. The page asks for the order again, which shows it. */
  onNotSure: () => void;
}): OrderAction {
  const { asker } = useOpenPage();
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  /** The request that has no clear answer yet. */
  const notSure = useRef<OrderActionRequest | null>(null);
  const isSending = useRef(false);

  // The order moved on, so there is nothing left to try again. What it shows now is the answer.
  useEffect(() => {
    notSure.current = null;
    setProblem((before) => (before?.canTryAgain === true ? null : before));
  }, [step]);

  const send = async (request: OrderActionRequest): Promise<void> => {
    if (isSending.current) return;
    isSending.current = true;
    notSure.current = request;
    setIsSaving(true);
    setProblem(null);
    const outcome = await asker.ask(`/api/staff/orders/${orderNumber}/actions`, {
      body: request,
      shape: actionDoneShape,
    });
    isSending.current = false;
    setIsSaving(false);
    if (outcome.kind === 'answer') {
      notSure.current = null;
      onOrder(outcome.answer.order, true);
    } else if (outcome.kind === 'refused') {
      notSure.current = null;
      const words = outcome.refusals.map(({ message }) => message).join(' ');
      setProblem({ words, canTryAgain: false });
      if (outcome.currentOrder === undefined) onNotSure();
      else onOrder(outcome.currentOrder, false);
    } else {
      const more = outcome.kind === 'unclear' ? outcome.message : undefined;
      setProblem({ words: NOT_CONFIRMED, more, canTryAgain: true });
      onNotSure();
    }
  };

  return {
    isSaving,
    problem,
    act(action, more = {}) {
      if (step === undefined) return;
      const before = notSure.current;
      const isTheSame =
        before?.action === action &&
        before.riderId === more.riderId &&
        before.cashConfirmed === more.cashConfirmed;
      const requestKey = isTheSame ? before.requestKey : newKey();
      void send({ action, expectedStep: step, requestKey, ...more });
    },
    tryAgain() {
      if (notSure.current !== null) void send(notSure.current);
    },
  };
}
