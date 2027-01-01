import type { CustomerAnswer } from '../../../shared/answers.ts';
import type { CustomerDetails } from '../../../shared/order-details.ts';
import { sql, type Change, type Reading } from '../../platform/database.ts';
import type { Locker } from '../../platform/locker.ts';

/**
 * Who ordered, and where to deliver. Locked before it reaches the database (BR5.1), and kept apart
 * from the order so that it can be removed.
 */
interface DetailsRow {
  order_number: number;
  name: string;
  mobile_number: string;
  address: string;
  pin_code: string;
  landmark: string | null;
}

export async function saveDetails(
  change: Change,
  locker: Locker,
  orderNumber: number,
  details: CustomerDetails,
  consentGivenAt: Date | null,
): Promise<void> {
  const lock = (field: keyof CustomerDetails): string =>
    locker.lock({ orderNumber, field }, details[field]);
  await change.run(sql`
    INSERT INTO customer_details (order_number, name, mobile_number, mobile_number_search, address,
                                  pin_code, landmark, consent_given_at)
    VALUES (${orderNumber}, ${lock('name')}, ${lock('mobileNumber')},
            ${locker.scramble('mobileNumber', details.mobileNumber)}, ${lock('address')},
            ${lock('pinCode')}, ${details.landmark === '' ? null : lock('landmark')}, ${consentGivenAt})`);
}

/** Orders whose details were removed are missing from the answer. */
export async function readDetails(
  reading: Reading,
  locker: Locker,
  orderNumbers: readonly number[],
): Promise<Map<number, CustomerAnswer>> {
  if (orderNumbers.length === 0) return new Map();
  const rows = await reading.rows<DetailsRow>(sql`
    SELECT order_number, name, mobile_number, address, pin_code, landmark
    FROM customer_details WHERE order_number = ANY(${orderNumbers}::int[])`);
  return new Map(
    rows.map((row) => {
      const open = (field: keyof CustomerDetails, locked: string): string =>
        locker.open({ orderNumber: row.order_number, field }, locked);
      return [
        row.order_number,
        {
          name: open('name', row.name),
          mobileNumber: open('mobileNumber', row.mobile_number),
          address: open('address', row.address),
          pinCode: open('pinCode', row.pin_code),
          ...(row.landmark === null ? {} : { landmark: open('landmark', row.landmark) }),
        },
      ];
    }),
  );
}

export async function readAddress(
  reading: Reading,
  locker: Locker,
  orderNumber: number,
): Promise<string | undefined> {
  const row = await reading.row<{ address: string }>(
    sql`SELECT address FROM customer_details WHERE order_number = ${orderNumber}`,
  );
  return row === undefined
    ? undefined
    : locker.open({ orderNumber, field: 'address' }, row.address);
}

export const detailsExist = async (reading: Reading, orderNumber: number): Promise<boolean> =>
  (await reading.row(sql`SELECT 1 FROM customer_details WHERE order_number = ${orderNumber}`)) !==
  undefined;

export async function saveCancellationReason(
  change: Change,
  locker: Locker,
  orderNumber: number,
  reason: string,
): Promise<void> {
  await change.run(sql`
    UPDATE customer_details
    SET cancellation_reason = ${locker.lock({ orderNumber, field: 'cancellationReason' }, reason)}
    WHERE order_number = ${orderNumber}`);
}

const LOCKED_FIELDS = [
  ['name', 'name'],
  ['mobileNumber', 'mobile_number'],
  ['address', 'address'],
  ['pinCode', 'pin_code'],
  ['landmark', 'landmark'],
  ['cancellationReason', 'cancellation_reason'],
] as const;

/** Locks one order's details again with the newest key, and makes the searchable copy anew. */
export async function relockDetails(
  change: Change,
  locker: Locker,
  row: Record<string, string | number | null>,
): Promise<void> {
  const orderNumber = Number(row.order_number);
  const again = Object.fromEntries(
    LOCKED_FIELDS.map(([field, column]) => {
      const locked = row[column];
      if (typeof locked !== 'string') return [field, null];
      const place = { orderNumber, field };
      return [field, locker.lock(place, locker.open(place, locked))];
    }),
  );
  const mobileNumber = locker.open(
    { orderNumber, field: 'mobileNumber' },
    String(row.mobile_number),
  );
  await change.run(sql`
    UPDATE customer_details
    SET name = ${again.name}, mobile_number = ${again.mobileNumber}, address = ${again.address},
        pin_code = ${again.pinCode}, landmark = ${again.landmark},
        cancellation_reason = ${again.cancellationReason},
        mobile_number_search = ${locker.scramble('mobileNumber', mobileNumber)}
    WHERE order_number = ${orderNumber}`);
}
