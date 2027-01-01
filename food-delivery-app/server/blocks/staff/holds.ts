import { refusal } from '../../../shared/refusals.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Change, type Reading } from '../../platform/database.ts';
import { Refused } from '../../platform/problems.ts';

/** A rider who is needed for an unfinished order is held (contract C4, ADR-005). */
export interface Holds {
  holdRider(change: Change, hold: { riderId: string; orderNumber: number }): Promise<void>;
  /** Also fine when there was no hold. */
  releaseRider(change: Change, orderNumber: number): Promise<void>;
  holdsOf(reading: Reading, staffId: string): Promise<string[]>;
}

export const createHolds = (clock: Clock): Holds => ({
  async holdRider(change, { riderId, orderNumber }) {
    // Whoever removes a rider takes this row for themselves first, so the two cannot miss each other.
    const rider = await change.row(sql`
      SELECT 1 FROM staff_member
      WHERE staff_id = ${Number(riderId)} AND role = 'rider' AND removed_at IS NULL FOR SHARE`);
    if (rider === undefined) throw new Refused(refusal('RIDER_UNAVAILABLE'));
    await change.run(sql`
      INSERT INTO rider_hold (order_number, staff_id, held_at)
      VALUES (${orderNumber}, ${Number(riderId)}, ${clock.now()})
      ON CONFLICT (order_number) DO UPDATE SET staff_id = excluded.staff_id, held_at = excluded.held_at`);
  },

  async releaseRider(change, orderNumber) {
    await change.run(sql`DELETE FROM rider_hold WHERE order_number = ${orderNumber}`);
  },

  async holdsOf(reading, staffId) {
    const holds = await reading.rows<{ number: number }>(sql`
      SELECT order_number AS number FROM rider_hold WHERE staff_id = ${Number(staffId)} ORDER BY 1`);
    return holds.map(({ number }) => String(number));
  },
});
