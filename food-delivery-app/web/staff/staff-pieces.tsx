import { useCallback, useRef, type ReactNode, type RefObject } from 'react';
import { Button, Notice } from '../parts/pieces.tsx';
import type { OrderAction } from './action.ts';

/** Says that a press was not saved, or what someone else did first. */
export function ActionProblem({
  action,
  about,
}: {
  action: OrderAction;
  /** Such as "order 1043", for the spoken name of "Try again". */
  about: string;
}): ReactNode {
  const { problem, isSaving, tryAgain } = action;
  if (problem === null) return null;
  return (
    <Notice kind="problem" loud testId="action-problem">
      <p>{problem.words}</p>
      {problem.more === undefined ? null : <p className="small">{problem.more}</p>}
      {problem.canTryAgain ? (
        <div className="buttons">
          <Button
            testId="try-again-button"
            label={`Try again, ${about}`}
            off={isSaving}
            onPress={tryAgain}
          >
            Try again
          </Button>
        </div>
      ) : null}
    </Notice>
  );
}

/**
 * A button that was pressed often goes away once it has worked. The keyboard then continues at the place
 * that shows the result, instead of starting again at the top of the page.
 */
export function useNextPlace<Part extends HTMLElement>(): {
  place: RefObject<Part | null>;
  goThere: () => void;
} {
  const place = useRef<Part>(null);
  const goThere = useCallback(() => {
    // After the change is on the screen.
    setTimeout(() => place.current?.focus(), 0);
  }, []);
  return { place, goThere };
}
