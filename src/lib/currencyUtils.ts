// One place for every currency conversion in the app.

/**
 * How many dirhams one unit of each currency is worth.
 * These are fixed, approximate rates (checked December 2026), not live ones.
 * The dollar, riyal, Omani rial and Jordanian dinar are pegged, so those barely move.
 */
const AED_PER_UNIT: Record<string, number> = {
  AED: 1,
  USD: 3.6725,
  SAR: 0.9793,
  EUR: 4.26,
  GBP: 4.92,
  INR: 0.0397,
  PKR: 0.0132,
  OMR: 9.5515,
  KWD: 11.95,
  JOD: 5.18,
  BTC: 367000,
  // Older codes still used by the sample portfolio
  PND: 4.92,
  JOR: 5.18,
};

/** Currencies offered in entry forms. */
export const ENTRY_CURRENCIES = ['AED', 'USD', 'EUR', 'GBP', 'SAR', 'INR', 'PKR'] as const;

const rateFor = (currency: string | null | undefined) =>
  AED_PER_UNIT[(currency || 'AED').toUpperCase()] ?? 1;

export function convertToAED(amount: number, currency: string | null = 'AED'): number {
  if (!amount || isNaN(amount)) return 0;
  return amount * rateFor(currency);
}

export function convertFromAED(amount: number, targetCurrency: string | null = 'AED'): number {
  if (!amount || isNaN(amount)) return 0;
  return amount / rateFor(targetCurrency);
}

export function convertBetween(amount: number, from: string, to: string): number {
  if (from === to) return amount;
  return convertFromAED(convertToAED(amount, from), to);
}

// Categories that should be treated as cash equivalents
export const CASH_EQUIVALENT_CATEGORIES = [
  'Cash',
  'Fixed Deposit',
  'Savings',
  'Bank Account',
  'Money Market',
];

// Check if a category is a cash equivalent
export function isCashEquivalent(category: string | null | undefined): boolean {
  return CASH_EQUIVALENT_CATEGORIES.some(
    c => c.toLowerCase() === (category || '').toLowerCase()
  );
}
