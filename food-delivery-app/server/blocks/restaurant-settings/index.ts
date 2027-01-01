import type { RestaurantAnswer } from '../../../shared/answers.ts';
import { businessDayOf, indiaTime, type BusinessDay } from '../../../shared/india-time.ts';
import type { Clock } from '../../platform/clock.ts';
import { sql, type Change, type Reading } from '../../platform/database.ts';
import { Fault } from '../../platform/problems.ts';

/** The public file of the block RestaurantSettings. U3 adds opening hours, area and pause. */
export interface RestaurantSettings {
  restaurant(reading: Reading): Promise<RestaurantAnswer>;
  /** Contract C9. From 5 am to 5 am in India. U3 takes this over, and the request stays the same. */
  businessDayOf(at: Date): BusinessDay;
  /** For the command that developers run. No page can ask for it in U1. */
  setProfile(change: Change, profile: { name: string; phoneNumber: string }): Promise<void>;
}

export const createRestaurantSettings = (clock: Clock): RestaurantSettings => ({
  async restaurant(reading) {
    const profile = await reading.row<{ name: string; phone_number: string }>(
      sql`SELECT name, phone_number FROM restaurant_profile`,
    );
    if (profile === undefined) throw new Fault('RESTAURANT_PROFILE_MISSING');
    return {
      name: profile.name,
      phoneNumber: profile.phone_number,
      businessDayEndsAt: indiaTime(businessDayOf(clock.now()).endsAt),
    };
  },
  businessDayOf,
  async setProfile(change, { name, phoneNumber }) {
    await change.run(
      sql`UPDATE restaurant_profile SET name = ${name}, phone_number = ${phoneNumber}`,
    );
  },
});
