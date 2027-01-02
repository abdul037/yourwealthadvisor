import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { Progress } from '@/components/ui/progress';
import { useAssets } from '@/hooks/useAssets';
import { useDebts } from '@/hooks/useDebts';
import { useIncomes } from '@/hooks/useIncomes';
import { useNetWorth } from '@/hooks/useNetWorth';
import { useExpenses } from '@/hooks/useTransactions';
import { isCashEquivalent } from '@/lib/currencyUtils';
import { averageMonthlySpending, sumInAED } from '@/lib/finance';
import { cn } from '@/lib/utils';

/** How many months of spending a safety net should cover */
const SAFE_MONTHS = 6;

function Row({ to, title, value, tone, children }: {
  to: string;
  title: string;
  value?: string;
  tone?: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-lg py-3 transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium">{title}</span>
          {value && <span className={cn('shrink-0 text-sm font-semibold tabular-nums', tone)}>{value}</span>}
        </span>
        {children}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

/** How long the money would last without an income, and where this pace leads in a year. */
export function LookingAhead() {
  const { formatAmount } = useFormattedCurrency();
  const { assets } = useAssets();
  const { cash, cashIsEstimate } = useNetWorth();
  const { recurringMonthlyIncome } = useIncomes();
  const { totalMinimumPayments } = useDebts();
  const { transactions: expenses } = useExpenses();

  const spending = averageMonthlySpending(expenses);
  // What can be used within days: cash, and the assets marked that way.
  const reachable = (cashIsEstimate ? 0 : cash)
    + sumInAED(assets.filter(asset => asset.liquidity_level === 'L1' && !isCashEquivalent(asset.category)));
  const months = spending > 0 ? reachable / spending : 0;
  const monthsLabel = months < 1 ? 'Under a month' : `${Math.floor(months)} ${Math.floor(months) === 1 ? 'month' : 'months'}`;

  const inAYear = (recurringMonthlyIncome - spending - totalMinimumPayments) * 12;
  const canForecast = recurringMonthlyIncome > 0 && spending > 0;

  return (
    <section aria-label="Looking ahead" className="wealth-card">
      <h2 className="text-base font-semibold">Looking ahead</h2>
      <div className="-mb-2 divide-y divide-border/60">
        {spending > 0 && reachable > 0 ? (
          <Row to="/savings" title="Safety net" value={monthsLabel} tone={months < 1 ? 'text-wealth-negative' : undefined}>
            <Progress
              value={Math.min((months / SAFE_MONTHS) * 100, 100)}
              className="my-2 h-1.5"
              aria-label={`Safety net, compared with ${SAFE_MONTHS} months of spending`}
            />
            <span className="block text-xs text-muted-foreground">
              {formatAmount(reachable)} of ready money.{' '}
              {months >= SAFE_MONTHS
                ? `That is past the usual aim of ${SAFE_MONTHS} months.`
                : `The usual aim is 3 to ${SAFE_MONTHS} months of spending.`}
            </span>
          </Row>
        ) : (
          <Row to={reachable > 0 ? '/expenses' : '/accounts'} title="Safety net">
            <span className="block text-xs text-muted-foreground">
              {reachable > 0
                ? 'Log what you spend to see how long your money would last.'
                : 'Add your bank balance to see how long your money would last.'}
            </span>
          </Row>
        )}
        {canForecast && (
          <Row
            to={inAYear < 0 ? '/expenses' : '/income'}
            title="A year from now"
            value={`${inAYear < 0 ? '-' : '+'}${formatAmount(Math.abs(Math.round(inAYear)))}`}
            tone={inAYear < 0 ? 'text-wealth-negative' : 'text-wealth-positive'}
          >
            <span className="mt-1 block text-xs text-muted-foreground">
              {`If you keep earning ${formatAmount(Math.round(recurringMonthlyIncome))} and spending ${formatAmount(Math.round(spending))} a month`}
              {totalMinimumPayments > 0 && `, after ${formatAmount(Math.round(totalMinimumPayments))} for your debts`}.
            </span>
          </Row>
        )}
      </div>
    </section>
  );
}
