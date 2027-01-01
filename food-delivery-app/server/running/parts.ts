import { createDelivery, type Delivery } from '../blocks/delivery/index.ts';
import { createMenu, type Menu } from '../blocks/menu/index.ts';
import { createOrdering, type Ordering } from '../blocks/ordering/index.ts';
import {
  createRestaurantSettings,
  type RestaurantSettings,
} from '../blocks/restaurant-settings/index.ts';
import { createStaff, type LimitReached, type Staff } from '../blocks/staff/index.ts';
import type { Clock } from '../platform/clock.ts';
import { openDatabase, type Database } from '../platform/database.ts';
import { createLocker, type Locker } from '../platform/locker.ts';
import { createRecords, type Records } from '../platform/records.ts';
import type { Secrets, Settings } from '../platform/settings.ts';

/** The blocks and the pieces they stand on. The app and the developers' commands use the same ones. */
export interface AppParts {
  clock: Clock;
  database: Database;
  locker: Locker;
  records: Records;
  menu: Menu;
  restaurantSettings: RestaurantSettings;
  staff: Staff;
  ordering: Ordering;
  delivery: Delivery;
}

export function createParts(given: {
  settings: Settings;
  secrets: Secrets;
  clock: Clock;
  onLimitReached?: (limit: LimitReached) => void;
}): AppParts {
  const { settings, secrets, clock, onLimitReached = () => undefined } = given;
  const database = openDatabase({ address: secrets.databaseAddress });
  const locker = createLocker(secrets.detailsKeys, secrets.searchKeys);
  const records = createRecords(settings.recordsFolder, clock);
  const staff = createStaff({
    database,
    locker,
    clock,
    writeSignIn: (record) => {
      records.writeSignIn(record);
    },
    onLimitReached,
    passwordWork: settings.passwordWork,
  });
  const menu = createMenu();
  const { ordering, forDelivery } = createOrdering({ locker, clock, menu, staff });
  return {
    clock,
    database,
    locker,
    records,
    menu,
    staff,
    ordering,
    restaurantSettings: createRestaurantSettings(clock),
    delivery: createDelivery({ ordering: forDelivery, staff, clock }),
  };
}
