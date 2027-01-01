import { businessDayOf } from '../../shared/india-time.ts';
import type { Clock } from '../platform/clock.ts';
import { sql, type Database } from '../platform/database.ts';
import { codeOf, placeOf } from '../platform/problems.ts';
import type { Records } from '../platform/records.ts';

/** Jobs that run once each business day, at 5:05 am or at the next start (scalability-design.md). */
export interface DailyJob {
  /** Letters only, such as "tidyUp". */
  name: string;
  run(): Promise<void>;
}

export interface DailyJobs {
  /** Runs what is due. Called every minute. A job that fails is tried again until it works. */
  runDue(): Promise<void>;
  /** The jobs that have not finished half an hour after they were due. */
  late(): Promise<string[]>;
}

const MINUTE = 60_000;
const DUE_AFTER = 5 * MINUTE;
const LATE_AFTER = DUE_AFTER + 30 * MINUTE;
const NEXT_TRY_AFTER = 5 * MINUTE;
const KEEP_RUNS_DAYS = 40;

export function createDailyJobs(parts: {
  database: Database;
  clock: Clock;
  records: Records;
  jobs: DailyJob[];
}): DailyJobs {
  const { database, clock, records, jobs } = parts;
  let isRunning = false;
  /** So that the database is not asked every minute of the day about something that is done. */
  const finished = new Map<string, string>();
  const nextTry = new Map<string, number>();

  async function unfinished(after: number): Promise<string[]> {
    const { businessDay, startsAt } = businessDayOf(clock.now());
    if (clock.now().getTime() < startsAt.getTime() + after) return [];
    const open = jobs.map(({ name }) => name).filter((name) => finished.get(name) !== businessDay);
    if (open.length === 0) return [];
    const done = await database.oneReading((reading) =>
      reading.rows<{ job: string }>(
        sql`SELECT job FROM daily_job_run WHERE business_day = ${businessDay}::date`,
      ),
    );
    for (const { job } of done) finished.set(job, businessDay);
    return open.filter((name) => finished.get(name) !== businessDay);
  }

  return {
    async runDue() {
      if (isRunning) return;
      isRunning = true;
      try {
        const due = await unfinished(DUE_AFTER);
        for (const job of jobs.filter(({ name }) => due.includes(name))) {
          const now = clock.now().getTime();
          if (now < (nextTry.get(job.name) ?? 0)) continue;
          nextTry.set(job.name, now + NEXT_TRY_AFTER);
          const { businessDay } = businessDayOf(clock.now());
          try {
            await job.run();
            await database.change(async (change) => {
              await change.run(sql`
                INSERT INTO daily_job_run (job, business_day, finished_at)
                VALUES (${job.name}, ${businessDay}::date, ${clock.now()})
                ON CONFLICT (job, business_day) DO NOTHING`);
              await change.run(sql`
                DELETE FROM daily_job_run
                WHERE business_day < ${businessDay}::date - ${KEEP_RUNS_DAYS}::int`);
            });
            finished.set(job.name, businessDay);
            records.write({ event: 'dailyJob', job: job.name, result: 'done' });
          } catch (error) {
            records.write({
              event: 'dailyJob',
              job: job.name,
              result: 'fault',
              code: codeOf(error),
              place: placeOf(error),
            });
          }
        }
      } finally {
        isRunning = false;
      }
    },
    late: () => unfinished(LATE_AFTER),
  };
}
