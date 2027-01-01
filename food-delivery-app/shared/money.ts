const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** "₹340", or "₹1,250" from one thousand. Always whole rupees. */
export const showMoney = (amount: number): string => `₹${rupees.format(amount)}`;

export const totalOf = (lines: readonly { unitPrice: number; quantity: number }[]): number =>
  lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
