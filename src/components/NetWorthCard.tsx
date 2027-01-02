import { useMemo } from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardPeriodSelector } from '@/components/DashboardPeriodSelector';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { StatValue } from '@/components/StatValue';
import { SummaryStats } from '@/components/SummaryCard';
import { DEMO_FLOWS } from '@/lib/buildFlags';
import type { NetWorthSummary } from '@/lib/finance';
import { isHiddenSection } from '@/lib/navigation';
import { Period, getPeriodComparisonLabel, getSimulatedChange } from '@/lib/periodUtils';

interface NetWorthCardProps {
  summary: NetWorthSummary;
  /** Shown instead of a net worth of zero while there is nothing owned or owed yet */
  monthExpenses: number;
  period: Period;
  onPeriodChange: (period: Period) => void;
}

const linkClass =
  'rounded-lg transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The first thing on Home: one number, and the parts it is made of. */
export function NetWorthCard({ summary, monthExpenses, period, onPeriodChange }: NetWorthCardProps) {
  const { formatAmount } = useFormattedCurrency();
  const { invested, cash, cashIsEstimate, owned, debts, netWorth } = summary;

  const nothingYet = owned === 0 && debts === 0;
  const showSpending = nothingYet && monthExpenses > 0;

  // Simulated change based on period. Shown in demo builds only: there is no
  // recorded history yet to work out a real change from.
  const changePercent = useMemo(() => getSimulatedChange(period), [period]);
  const isPositive = changePercent > 0;

  return (
    <section aria-label="Net worth" className="wealth-card border-primary/20 bg-gradient-to-br from-primary/15 via-card to-card">
      <div className="stat-box">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{showSpending ? 'Spent this month' : 'Net worth'}</p>
          {DEMO_FLOWS && !nothingYet && <DashboardPeriodSelector value={period} onChange={onPeriodChange} />}
          {!isHiddenSection('/trends') && (
            <Link to="/trends" className={`${linkClass} tap-area text-xs font-medium text-primary`}>What changed?</Link>
          )}
        </div>

        <StatValue as="h2" className="mt-1 font-bold tracking-tight [--stat-max:3rem]">
          {formatAmount(showSpending ? monthExpenses : netWorth)}
        </StatValue>

        {DEMO_FLOWS && !nothingYet && (
          <p className={`mt-1 flex items-center gap-1 text-xs font-medium ${isPositive ? 'text-wealth-positive' : 'text-wealth-negative'}`}>
            {isPositive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {Math.abs(changePercent).toFixed(1)}% {getPeriodComparisonLabel(period)}
          </p>
        )}
      </div>

      {nothingYet ? (
        <Link to="/accounts" className={`${linkClass} mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-4`}>
          <span>
            <span className="block text-sm font-medium">Add your bank balance to see your net worth</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">What you own minus what you owe.</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      ) : (
        <SummaryStats
          className="mt-4 border-t border-border/60 pt-4"
          stats={[
            { label: 'Invested', value: formatAmount(invested), to: '/investments' },
            { label: cashIsEstimate ? 'Cash (estimate)' : 'Cash', value: formatAmount(cash), to: '/accounts' },
            ...(debts > 0 ? [{ label: 'Debts', value: `-${formatAmount(debts)}`, to: '/debt', tone: 'negative' as const }] : []),
          ]}
        />
      )}
      {cashIsEstimate && !nothingYet && (
        <p className="mt-2 text-xs text-muted-foreground">
          Cash is your income minus your spending until you add a bank balance.
        </p>
      )}
    </section>
  );
}
