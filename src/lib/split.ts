/** The sums behind a split group: who paid, whose share is what, who owes whom. */

export interface SplitMember {
  id: string;
  user_id: string | null;
  name: string;
  is_creator: boolean;
  joined_at: string;
}

export interface MemberAmount {
  member_id: string;
  amount: number;
}

export type SplitWay = 'equal' | 'custom' | 'percentage';

export interface SplitCost {
  id: string;
  description: string;
  amount: number;
  split_type: SplitWay;
  paid_by_member_id: string;
  expense_date: string | null;
  created_at: string;
  /** Empty on old entries; then the one in paid_by_member_id paid it all. */
  payers: MemberAmount[];
  splits: (MemberAmount & { percentage: number | null })[];
}

export interface SplitPayment {
  id: string;
  from_member_id: string;
  to_member_id: string;
  amount: number;
  transaction_id: string | null;
  settlement_date: string | null;
  settled_at: string;
}

export interface SplitGroup {
  id: string;
  user_id: string;
  name: string;
  currency: string;
  invite_code: string;
  created_at: string;
  members: SplitMember[];
  expenses: SplitCost[];
  payments: SplitPayment[];
}

export interface Balance {
  member: SplitMember;
  paid: number;
  share: number;
  /** Above zero: gets money back. Below zero: owes. */
  balance: number;
}

/** An amount as it is in the group, so never turned into another currency: what you hand over must be exact. */
export const moneyIn = (currency: string, amount: number) =>
  `${currency}\u00a0${amount.toLocaleString('en-US', { minimumFractionDigits: cents(amount) % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

const cents = (amount: number) => Math.round(Number(amount) * 100);

/** Cuts an amount into equal parts that add up to exactly the amount: 100 by 3 is 33.34, 33.33, 33.33. */
export function equalParts(amount: number, count: number): number[] {
  if (count < 1) return [];
  const total = cents(amount);
  const part = Math.floor(total / count);
  const left = total - part * count;
  return Array.from({ length: count }, (_, i) => (part + (i < left ? 1 : 0)) / 100);
}

/** Turns percentages into amounts that add up to exactly the amount; the last one takes the rounding. */
export function percentParts(amount: number, percentages: number[]): number[] {
  const last = percentages.reduce((found, value, i) => (value > 0 ? i : found), -1);
  let left = cents(amount);
  const parts = percentages.map((value, i) => {
    if (i === last) return 0;
    const part = Math.round((cents(amount) * value) / 100);
    left -= part;
    return part;
  });
  return parts.map((part, i) => (i === last ? left : part) / 100);
}

/** Who paid a cost, and how much. */
export const payersOf = (cost: SplitCost): MemberAmount[] =>
  cost.payers.length > 0 ? cost.payers : [{ member_id: cost.paid_by_member_id, amount: cost.amount }];

export function balancesOf({ members, expenses, payments }: Pick<SplitGroup, 'members' | 'expenses' | 'payments'>): Balance[] {
  return members.map(member => {
    const mine = (rows: MemberAmount[]) =>
      rows.reduce((sum, row) => sum + (row.member_id === member.id ? Number(row.amount) : 0), 0);
    const paid = expenses.reduce((sum, cost) => sum + mine(payersOf(cost)), 0);
    const share = expenses.reduce((sum, cost) => sum + mine(cost.splits), 0);
    const moved = payments.reduce((sum, payment) => {
      if (payment.from_member_id === member.id) return sum + Number(payment.amount);
      if (payment.to_member_id === member.id) return sum - Number(payment.amount);
      return sum;
    }, 0);
    return { member, paid, share, balance: cents(paid - share + moved) / 100 };
  });
}

export interface Debt {
  from: SplitMember;
  to: SplitMember;
  amount: number;
}

/** The fewest payments (about) that make everyone even: the largest debt goes to the largest credit first. */
export function whoPaysWhom(balances: Balance[]): Debt[] {
  const owing = balances.filter(b => b.balance < 0).map(b => ({ member: b.member, left: -cents(b.balance) })).sort((a, b) => b.left - a.left);
  const getting = balances.filter(b => b.balance > 0).map(b => ({ member: b.member, left: cents(b.balance) })).sort((a, b) => b.left - a.left);
  const debts: Debt[] = [];
  let i = 0;
  let j = 0;
  while (i < owing.length && j < getting.length) {
    const amount = Math.min(owing[i].left, getting[j].left);
    // Old entries were not rounded to the cent, which can leave one behind.
    if (amount > 1) debts.push({ from: owing[i].member, to: getting[j].member, amount: amount / 100 });
    owing[i].left -= amount;
    getting[j].left -= amount;
    if (owing[i].left === 0) i++;
    if (getting[j].left === 0) j++;
  }
  return debts;
}

/** A difference of a cent is rounding, not a debt. */
export const isEven = (balance: number) => Math.abs(balance) < 0.015;

/** In a cost or a payment; taking such a person out would change what the others owe. */
export const isInUse = (group: SplitGroup, memberId: string) =>
  group.expenses.some(cost => [...payersOf(cost), ...cost.splits].some(row => row.member_id === memberId)) ||
  group.payments.some(payment => payment.from_member_id === memberId || payment.to_member_id === memberId);
