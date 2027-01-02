import { useMemo } from 'react';
import { format, isToday, isYesterday } from 'date-fns';
import { Link } from 'react-router-dom';
import { CategoryIcon } from '@/components/CategoryIcon';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { localDay } from '@/lib/finance';
import { Transaction } from '@/lib/portfolioData';
import { cn } from '@/lib/utils';

const dayLabel = (date: string) => {
  const day = localDay(date);
  if (isToday(day)) return 'Today';
  if (isYesterday(day)) return 'Yesterday';
  return format(day, 'd MMM');
};

/** The last few entries, newest first. */
export function RecentTransactions({ transactions }: { transactions: Transaction[] }) {
  const { formatAmount } = useFormattedCurrency();
  const latest = useMemo(
    () => [...transactions].sort((a, b) => localDay(b.date).getTime() - localDay(a.date).getTime()).slice(0, 5),
    [transactions],
  );

  return (
    <section aria-label="Recent activity" className="wealth-card">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">Recent activity</h2>
        {latest.length > 0 && (
          <Link to="/expenses" className="tap-area text-xs font-medium text-primary hover:underline underline-offset-4">
            View expenses
          </Link>
        )}
      </div>

      {latest.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">
          Nothing logged yet. Tap + to add what you spent or earned.
        </p>
      ) : (
        <ul className="-mb-2 divide-y divide-border/60">
          {latest.map(transaction => {
            const isIncome = transaction.type === 'income';
            return (
              <li key={transaction.id} className="flex items-center gap-3 py-3">
                <CategoryIcon category={transaction.category} className={isIncome ? 'bg-wealth-positive/15 text-wealth-positive' : undefined} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{transaction.description || transaction.category}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {transaction.description ? `${transaction.category} · ` : ''}{dayLabel(transaction.date)}
                  </p>
                </div>
                <p className={cn('shrink-0 text-right text-sm font-semibold tabular-nums', isIncome && 'text-wealth-positive')}>
                  {isIncome ? '+' : ''}{formatAmount(transaction.amount, transaction.currency)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
