import { refusal, type Refusal } from './refusals.ts';
import { MOST_OF_ONE_DISH } from './words.ts';

/** The checks of BR2.5. The page and the program use the same ones. */
export interface CustomerDetails {
  name: string;
  mobileNumber: string;
  address: string;
  pinCode: string;
  landmark: string;
}

export type DetailField = keyof CustomerDetails;

export const LONGEST = { name: 100, address: 300, landmark: 100, cancellationReason: 200 } as const;

/** Removes spaces, a leading +91, and a leading 0 when 11 digits remain. */
export function tidyMobileNumber(typed: string): string {
  const digits = typed.replaceAll(/\s/g, '').replace(/^\+91/, '');
  return /^0\d{10}$/.test(digits) ? digits.slice(1) : digits;
}

export function tidyDetails(
  typed: Omit<CustomerDetails, 'landmark'> & { landmark?: string | undefined },
): CustomerDetails {
  return {
    name: typed.name.trim(),
    mobileNumber: tidyMobileNumber(typed.mobileNumber),
    address: typed.address.trim(),
    pinCode: typed.pinCode.trim(),
    landmark: (typed.landmark ?? '').trim(),
  };
}

const lengthOf = (text: string): number => Array.from(text).length;

const CHECKS: Record<DetailField, (value: string) => string | null> = {
  name: (value) =>
    value === ''
      ? 'Enter your name'
      : lengthOf(value) > LONGEST.name
        ? `Use up to ${LONGEST.name} letters`
        : null,
  mobileNumber: (value) => (/^[0-9]{10}$/.test(value) ? null : 'Enter a 10-digit mobile number'),
  address: (value) =>
    value === ''
      ? 'Enter your address'
      : lengthOf(value) > LONGEST.address
        ? `Use up to ${LONGEST.address} letters`
        : null,
  pinCode: (value) => (/^[0-9]{6}$/.test(value) ? null : 'Enter a 6-digit PIN code'),
  landmark: (value) =>
    lengthOf(value) > LONGEST.landmark ? `Use up to ${LONGEST.landmark} letters` : null,
};

export const DETAIL_FIELDS = Object.keys(CHECKS) as DetailField[];

/** What is wrong with one tidied field, in words, or nothing. */
export const problemWith = (field: DetailField, value: string): string | null =>
  CHECKS[field](value);

export function checkDetails(details: CustomerDetails): Refusal[] {
  return DETAIL_FIELDS.flatMap((field) => {
    const problem = problemWith(field, details[field]);
    return problem === null ? [] : [refusal('DETAILS_INVALID', problem, { field })];
  });
}

export interface WantedLine {
  dishId: string;
  quantity: number;
}

/** Adds up lines for the same dish, keeping the order in which dishes were first named. */
export function joinLines(lines: readonly WantedLine[]): WantedLine[] {
  const quantities = new Map<string, number>();
  for (const { dishId, quantity } of lines) {
    quantities.set(dishId, (quantities.get(dishId) ?? 0) + quantity);
  }
  return Array.from(quantities, ([dishId, quantity]) => ({ dishId, quantity }));
}

export const CHOOSE_A_DISH = 'Choose at least one dish';

export function checkLines(asked: readonly WantedLine[], joined: readonly WantedLine[]): Refusal[] {
  if (asked.length === 0) return [refusal('DETAILS_INVALID', CHOOSE_A_DISH, { field: 'lines' })];
  const fine = (line: WantedLine): boolean => Number.isInteger(line.quantity) && line.quantity >= 1;
  return joined
    .filter(
      (line) =>
        line.quantity > MOST_OF_ONE_DISH ||
        !asked.filter((one) => one.dishId === line.dishId).every(fine),
    )
    .map((line) =>
      refusal('DETAILS_INVALID', `Choose from 1 to ${MOST_OF_ONE_DISH} of each dish`, {
        field: 'lines',
        dishId: line.dishId,
      }),
    );
}
