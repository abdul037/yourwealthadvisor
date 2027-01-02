// The money rules every screen shares, so the same figure is the same everywhere.
import { format, startOfMonth, subMonths } from 'date-fns';
import { convertToAED, isCashEquivalent } from '@/lib/currencyUtils';

interface Money {
  amount: number;
  currency?: string | null;
}

/** Adds up amounts in different currencies, in AED. */
export function sumInAED(items: Money[]): number {
  return items.reduce((sum, item) => sum + convertToAED(Number(item.amount), item.currency), 0);
}

/**
 * A day as yyyy-MM-dd on the person's own clock. Don't use toISOString() for this: in the UAE it
 * gives the day before for a date picked in a calendar, and for "today" until 4am.
 */
export const localDate = (day: Date) => format(day, 'yyyy-MM-dd');
export const localToday = () => localDate(new Date());

/** The day a plain date or a timestamp falls on here. `new Date('2027-01-02')` is midnight in London. */
export const localDay = (value: string) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00` : value);

/** yyyy-MM for a plain date or a timestamp. */
export function monthKey(value: string | Date): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value.slice(0, 7);
  return format(new Date(value), 'yyyy-MM');
}

export const isInMonth = (value: string, month: Date = new Date()) => monthKey(value) === monthKey(month);

// ─── Income ───────────────────────────────────────────────────────────────────

const PAYMENTS_PER_YEAR: Record<string, number> = {
  daily: 365,
  weekly: 52,
  'bi-weekly': 26,
  biweekly: 26,
  monthly: 12,
  quarterly: 4,
  annual: 1,
  annually: 1,
  yearly: 1,
};

const isOneTime = (frequency: string | null | undefined) => frequency === 'one-time';

/** What a repeating amount comes to per month. A one-time amount does not repeat, so it is 0. */
export function monthlyAmountInAED(item: Money & { frequency?: string | null }): number {
  if (isOneTime(item.frequency)) return 0;
  const perYear = PAYMENTS_PER_YEAR[item.frequency || 'monthly'] ?? 12;
  return (convertToAED(Number(item.amount), item.currency) * perYear) / 12;
}

/** What an income source brings in during one month: one-time income counts only in the month it was added. */
export function incomeInMonth(
  item: Money & { frequency?: string | null; date?: string | null },
  month: Date = new Date(),
): number {
  const added = item.date ? monthKey(item.date) : null;
  const wanted = monthKey(month);
  if (isOneTime(item.frequency)) {
    return added === wanted ? convertToAED(Number(item.amount), item.currency) : 0;
  }
  return added && added > wanted ? 0 : monthlyAmountInAED(item);
}

// ─── Spending ─────────────────────────────────────────────────────────────────

/**
 * Typical spending per month: the average of up to six finished months, counted from the first
 * month with an expense. Someone who started this month gets this month's spending so far.
 */
export function averageMonthlySpending(
  expenses: (Money & { transaction_date: string })[],
  now: Date = new Date(),
): number {
  const thisMonth = monthKey(now);
  const finished = Array.from({ length: 6 }, (_, i) => monthKey(subMonths(startOfMonth(now), i + 1)));
  const inFinished = expenses.filter(e => finished.includes(monthKey(e.transaction_date)));

  if (inFinished.length === 0) {
    return sumInAED(expenses.filter(e => monthKey(e.transaction_date) === thisMonth));
  }
  const first = inFinished.map(e => monthKey(e.transaction_date)).sort()[0];
  return sumInAED(inFinished) / finished.filter(m => m >= first).length;
}

// ─── Net worth ────────────────────────────────────────────────────────────────

export interface NetWorthSummary {
  /** Assets that are not cash */
  invested: number;
  /** Account balances and cash assets, or an estimate from records when there are none */
  cash: number;
  /** True when `cash` is recorded income minus spending, because no balance was entered */
  cashIsEstimate: boolean;
  /** Everything owned: invested + cash */
  owned: number;
  debts: number;
  netWorth: number;
  /** Positive balances of the person's accounts, part of `cash` */
  accountsBalance: number;
}

/**
 * Net worth = what you own minus what you owe, in AED.
 *
 * Balances the person entered already include their income and spending, so records are not added
 * on top. Only someone with no account and no cash asset gets an estimate from their records, and
 * it never goes below zero: logging a coffee does not mean owing money.
 */
export function calculateNetWorth({ assets, accounts, debts, transactions }: {
  assets: (Money & { category?: string | null })[];
  accounts: { opening_balance: number; currency?: string | null }[];
  debts: { current_balance: number; currency?: string | null }[];
  transactions: (Money & { type: string })[];
}): NetWorthSummary {
  const cashAssets = assets.filter(a => isCashEquivalent(a.category));
  const invested = sumInAED(assets.filter(a => !isCashEquivalent(a.category)));
  // Cards and overdrafts belong in debts, so a negative balance is not counted here.
  const accountsBalance = sumInAED(
    accounts.map(a => ({ amount: Math.max(Number(a.opening_balance) || 0, 0), currency: a.currency })),
  );

  const cashIsEstimate = accounts.length === 0 && cashAssets.length === 0;
  const recorded = sumInAED(transactions.filter(t => t.type === 'income'))
    - sumInAED(transactions.filter(t => t.type === 'expense'));
  const cash = cashIsEstimate ? Math.max(recorded, 0) : accountsBalance + sumInAED(cashAssets);

  const owed = sumInAED(debts.map(d => ({ amount: d.current_balance, currency: d.currency })));
  const owned = invested + cash;

  return { invested, cash, cashIsEstimate, owned, debts: owed, netWorth: owned - owed, accountsBalance };
}
