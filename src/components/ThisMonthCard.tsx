import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { SummaryStats } from '@/components/SummaryCard';
import { Progress } from '@/components/ui/progress';
import { dueLabel, nameOf, RecurringTransaction } from '@/hooks/useRecurringTransactionsDB';
import { localToday } from '@/lib/finance';
import { cn } from '@/lib/utils';

interface ThisMonthCardProps {
  income: number;
  spent: number;
  /** All monthly budgets together, 0 when there are none */
  budget: number;
  /** Bills that are late or due within a week, the first one first */
  bills: RecurringTransaction[];
}

const linkClass =
  'tap-area rounded-lg transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const rowClass = `${linkClass} flex items-center justify-between gap-3 text-sm`;

/** Money in, money out and what is left, with the budget underneath. */
export function ThisMonthCard({ income, spent, budget, bills }: ThisMonthCardProps) {
  const { formatAmount, displayCurrency } = useFormattedCurrency();
  const left = income - spent;
  const used = budget > 0 ? (spent / budget) * 100 : 0;
  const [nextBill] = bills;
  const overBudget = budget > 0 && spent > budget;

  return (
    <section aria-label="This month" className="wealth-card space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">This month</h2>
        <p className="text-xs text-muted-foreground">{format(new Date(), 'MMMM yyyy')}{displayCurrency === 'AED' && ' · AED'}</p>
      </div>

      <SummaryStats
        stats={[
          income > 0
            ? { label: 'Income', value: formatAmount(income), to: '/income' }
            : { label: 'Income', value: 'Add it', to: '/income', tone: 'action' as const },
          { label: 'Spent', value: formatAmount(spent), to: '/expenses' },
          ...(income > 0
            ? [{
                label: left < 0 ? 'Over income' : 'Left',
                value: formatAmount(Math.abs(left)),
                tone: left < 0 ? 'negative' as const : 'positive' as const,
              }]
            : []),
        ]}
      />

      <div className="space-y-3 border-t border-border/60 pt-3">
        {budget > 0 ? (
          <Link to="/budget" className={`${linkClass} block space-y-2`}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">Budget</span>
              <span className={overBudget ? 'font-medium text-wealth-negative' : 'text-muted-foreground'}>
                {overBudget ? `${formatAmount(spent - budget)} over` : `${formatAmount(budget - spent)} left`}
              </span>
            </div>
            <Progress
              aria-label="Budget used"
              value={used}
              className="h-2"
              indicatorColor={overBudget ? 'bg-destructive' : undefined}
            />
          </Link>
        ) : (
          <Link to="/budget" className={rowClass}>
            <span className="text-muted-foreground">No budget yet</span>
            <span className="flex items-center gap-1 font-medium text-primary">
              Set one
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        )}
        {nextBill && (
          <Link to="/budget?tab=bills" className={rowClass}>
            <span className="min-w-0">
              <span className="block break-words font-medium">
                {nameOf(nextBill)}
                {bills.length > 1 && <span className="font-normal text-muted-foreground"> and {bills.length - 1} more</span>}
              </span>
              <span className={cn('block text-xs text-muted-foreground', nextBill.next_due_date < localToday() && 'font-medium text-wealth-negative')}>
                {dueLabel(nextBill.next_due_date)}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 font-medium tabular-nums">
              {formatAmount(nextBill.amount, nextBill.currency)}
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}
