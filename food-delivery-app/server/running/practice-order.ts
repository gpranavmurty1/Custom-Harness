import type { WorkingAnswer } from '../../shared/answers.ts';
import type { Ordering } from '../blocks/ordering/index.ts';
import type { Clock } from '../platform/clock.ts';
import { sql, type Database } from '../platform/database.ts';
import { finishWithin } from '../platform/finishing-time.ts';
import { codeOf, placeOf } from '../platform/problems.ts';
import type { Records } from '../platform/records.ts';

type YesOrNo = WorkingAnswer['answer'];

export interface PracticeOrder {
  /** Practises at most once in 30 seconds. In between, everyone gets the last answer. */
  ask(): Promise<YesOrNo>;
}

const NOT_AGAIN_FOR = 30_000;

/** Goes through a whole order and undoes it, then saves one small line (NFR6.1). */
export function createPracticeOrder(parts: {
  database: Database;
  ordering: Pick<Ordering, 'practise'>;
  clock: Clock;
  records: Records;
  /** The watcher works, and every alert has been sent. Otherwise someone outside has to ring. */
  isWatched: () => boolean;
  onAnswer: (answer: YesOrNo) => void;
}): PracticeOrder {
  const { database, ordering, clock, records, isWatched, onAnswer } = parts;
  let last: { at: number; answer: Promise<YesOrNo> } | null = null;

  async function practise(): Promise<YesOrNo> {
    // Both parts share the same 8 seconds.
    const finish = finishWithin();
    try {
      await database.tryAndUndo((change) => ordering.practise(change), finish);
      // Really saved, so that a full or broken disk is noticed as well.
      await database.change(
        (change) =>
          change.run(sql`
            INSERT INTO practice_order_mark (last_at) VALUES (${clock.now()})
            ON CONFLICT (only_row) DO UPDATE SET last_at = EXCLUDED.last_at`),
        finish,
      );
      return 'yes';
    } catch (error) {
      records.write({
        event: 'fault',
        kind: 'practiceOrder',
        result: 'fault',
        code: codeOf(error),
        place: placeOf(error),
      });
      return 'no';
    }
  }

  return {
    async ask() {
      const now = clock.now().getTime();
      if (last === null || now - last.at >= NOT_AGAIN_FOR || now < last.at) {
        last = { at: now, answer: practise() };
      }
      const answer = (await last.answer) === 'yes' && isWatched() ? 'yes' : 'no';
      onAnswer(answer);
      return answer;
    },
  };
}
