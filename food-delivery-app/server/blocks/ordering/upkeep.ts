import { refusal } from '../../../shared/refusals.ts';
import { isActive } from '../../../shared/words.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Change, type Database, type Reading } from '../../platform/database.ts';
import { finishWithin, type FinishingTime } from '../../platform/finishing-time.ts';
import type { Locker } from '../../platform/locker.ts';
import { Fault, Refused } from '../../platform/problems.ts';
import { relockDetails } from './customer-details.ts';
import { addEvent } from './history.ts';
import { lockOrder } from './orders.ts';

/** Removing details, replacing keys and tidying up. Nobody does this from a page. */
export interface Upkeep {
  /**
   * Removes the customer's details and any typed reason. The order, its dishes and its cash stay
   * (NFR9.1). A second time changes nothing.
   */
  removeDetails(change: Change, orderNumber: number): Promise<void>;
  /** Orders that finished before this time and still have details. U6 removes them every day. */
  ordersWithOldDetails(reading: Reading, finishedBefore: Date): Promise<number[]>;
  /** Writes the table with the details completely new, so that no trace stays in the files. */
  rewriteDetails(database: Database): Promise<void>;
  /** Locks values again that were locked with a key that has been replaced. Gives how many were left. */
  relockOldValues(change: Change): Promise<number>;
  /** Deletes receipts that are older than 7 days. */
  tidyReceipts(change: Change): Promise<number>;
  /** After a restore: numbers that may have been given out already are never given again. */
  moveNumbersForward(change: Change, by: number): Promise<number>;
}

const SEVEN_DAYS = 7 * 86_400_000;
const REWRITE_WITHIN = 5 * 60_000;
const AT_ONCE = 200;
const LOOK_AGAIN_AFTER = 100;

/**
 * PostgreSQL copies a removed row into the new file as long as work that began before the removal is
 * still going on, in any database of the same server. Then a customer's details would stay behind,
 * and nobody would notice. So the rewriting starts only when all such work has ended.
 */
async function waitForOlderWork(database: Database, finish: FinishingTime): Promise<void> {
  const now = await database.oneReading((reading) =>
    reading.row<{ mark: string }>(
      sql`SELECT pg_snapshot_xmax(pg_current_snapshot())::text AS mark`,
    ),
  );
  if (now === undefined) throw new Fault('OLDER_WORK_UNKNOWN');
  for (;;) {
    const older = await database.oneReading((reading) =>
      reading.row<{ is_over: boolean }>(sql`
        SELECT pg_snapshot_xmin(pg_current_snapshot()) >= ${now.mark}::xid8 AND NOT EXISTS (
          SELECT 1 FROM pg_stat_activity
          WHERE datname = current_database() AND pid <> pg_backend_pid()
            AND age(backend_xmin) > age(${now.mark}::xid8::xid)
        ) AS is_over`),
    );
    if (older?.is_over === true) return;
    if (finish.left() <= LOOK_AGAIN_AFTER) throw new Fault('OLDER_WORK_STILL_RUNNING');
    await new Promise((done) => setTimeout(done, LOOK_AGAIN_AFTER));
  }
}

export const createUpkeep = (parts: { locker: Locker; clock: Clock }): Upkeep => {
  const { locker, clock } = parts;
  return {
    async removeDetails(change, orderNumber) {
      const order = await lockOrder(change, orderNumber);
      if (order === undefined) throw new Refused(refusal('NOT_FOUND'));
      if (isActive(order.step)) {
        throw new Refused(refusal('NOT_ALLOWED', 'This order is not finished yet.'));
      }
      const removed = await change.run(
        sql`DELETE FROM customer_details WHERE order_number = ${orderNumber}`,
      );
      if (removed === 0) return;
      await addEvent(change, {
        orderNumber,
        whatHappened: 'detailsRemoved',
        happenedAt: clock.now(),
        doneBy: 'app',
      });
    },

    async ordersWithOldDetails(reading, finishedBefore) {
      const rows = await reading.rows<{ number: number }>(sql`
        SELECT order_number AS number FROM orders JOIN customer_details USING (order_number)
        WHERE finished_at < ${finishedBefore} ORDER BY 1`);
      return rows.map(({ number }) => number);
    },

    async rewriteDetails(database) {
      const finish = finishWithin(REWRITE_WITHIN);
      await waitForOlderWork(database, finish);
      await database.alone(sql`VACUUM (FULL) customer_details`, finish);
    },

    async relockOldValues(change) {
      const { details, search } = locker.currentKeyNames;
      const old = await change.rows<Record<string, string | number | null>>(sql`
        SELECT order_number, name, mobile_number, address, pin_code, landmark, cancellation_reason
        FROM customer_details
        WHERE split_part(name, '.', 1) <> ${details}
           OR split_part(mobile_number_search, '.', 1) <> ${search}
        ORDER BY order_number LIMIT ${AT_ONCE} FOR UPDATE`);
      for (const row of old) await relockDetails(change, locker, row);
      const keys = await change.rows<{ order_number: number; locked: string }>(sql`
        SELECT order_number, viewing_key_locked AS locked FROM orders
        WHERE split_part(viewing_key_locked, '.', 1) <> ${details}
        ORDER BY order_number LIMIT ${AT_ONCE} FOR UPDATE`);
      for (const { order_number: orderNumber, locked } of keys) {
        const place = { orderNumber, field: 'viewingKey' } as const;
        await change.run(sql`
          UPDATE orders SET viewing_key_locked = ${locker.lock(place, locker.open(place, locked))}
          WHERE order_number = ${orderNumber}`);
      }
      return old.length + keys.length;
    },

    tidyReceipts: (change) =>
      change.run(sql`
        DELETE FROM change_receipt WHERE saved_at < ${new Date(clock.now().getTime() - SEVEN_DAYS)}`),

    async moveNumbersForward(change, by) {
      const row = await change.row<{ number: number }>(sql`
        UPDATE order_number_counter SET last_number = last_number + ${by} RETURNING last_number AS number`);
      return row?.number ?? 0;
    },
  };
};
