import { useMemo } from 'react';
import { ArrowUpRight, ArrowDownRight, ExternalLink, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { Period, getPeriodComparisonLabel, getSimulatedChange } from '@/lib/periodUtils';
import { DEMO_FLOWS } from '@/lib/buildFlags';
import { DashboardPeriodSelector } from '@/components/DashboardPeriodSelector';
import type { NetWorthSummary } from '@/lib/finance';
import { isHiddenSection } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { StatValue } from '@/components/StatValue';

interface NetWorthCardProps {
  summary: NetWorthSummary;
  /** Shown instead of a net worth of zero while there is nothing owned or owed yet */
  monthExpenses: number;
  period: Period;
  onPeriodChange: (period: Period) => void;
}

const tileClass = 'stat-box block p-3 sm:p-4 rounded-lg bg-muted/30';
const linkTileClass = cn(
  tileClass,
  'hover:bg-muted/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
);

export function NetWorthCard({ summary, monthExpenses, period, onPeriodChange }: NetWorthCardProps) {
  const { formatAmount } = useFormattedCurrency();
  const { invested, cash, cashIsEstimate, owned, debts, netWorth } = summary;

  const nothingYet = owned === 0 && debts === 0;
  const showSpending = nothingYet && monthExpenses > 0;
  const share = (amount: number) => (owned > 0 ? ((amount / owned) * 100).toFixed(1) : '0.0');

  // Simulated change based on period. Shown in demo builds only: there is no
  // recorded history yet to work out a real change from.
  const changePercent = useMemo(() => getSimulatedChange(period), [period]);
  const isPositive = changePercent > 0;
  const comparisonLabel = getPeriodComparisonLabel(period);

  return (
    <div className="wealth-card relative overflow-hidden">
      {/* Glow effect */}
      <div className="absolute -top-20 -right-20 w-60 h-60 bg-primary/10 rounded-full blur-3xl" />

      <div className="relative stat-box">
        <div className="flex items-center justify-between mb-2">
          <p className="wealth-label">{showSpending ? 'Spent this month' : 'Total Net Worth'}</p>
          <DashboardPeriodSelector value={period} onChange={onPeriodChange} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <div className="flex items-center gap-3 flex-wrap">
            <StatValue as="h2" className="font-bold font-mono tracking-tight [--stat-max:3rem]">
              {formatAmount(showSpending ? monthExpenses : netWorth)}
            </StatValue>
            {DEMO_FLOWS && !nothingYet && (
              <div className="flex items-center gap-2">
                <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${
                  isPositive ? 'bg-wealth-positive/10 text-wealth-positive' : 'bg-wealth-negative/10 text-wealth-negative'
                }`}>
                  {isPositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {Math.abs(changePercent).toFixed(1)}%
                </div>
                <span className="text-xs text-muted-foreground hidden sm:inline">{comparisonLabel}</span>
              </div>
            )}
          </div>

          {!isHiddenSection('/trends') && (
            <Button asChild variant="ghost" size="sm" className="gap-1 text-muted-foreground hover:text-foreground"><Link to="/trends" aria-label="What changed?">
                <span className="hidden sm:inline">What changed?</span>
                <ExternalLink className="w-4 h-4" />
              </Link></Button>
          )}
        </div>

        {nothingYet ? (
          <Link to="/accounts" className={linkTileClass}>
            <p className="text-sm font-medium flex items-center gap-1">
              Add your bank balance to see your net worth
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Net worth is what you own minus what you owe.
            </p>
          </Link>
        ) : (
          <div className="stat-grid">
            <div className={tileClass}>
              <p className="wealth-label mb-1">Invested</p>
              <StatValue className="font-bold font-mono [--stat-max:1.25rem]">{formatAmount(invested)}</StatValue>
              <p className="text-xs text-muted-foreground mt-1">{share(invested)}% of what you own</p>
            </div>
            <Link to="/accounts" className={linkTileClass}>
              <p className="wealth-label mb-1 flex items-center gap-1">
                Cash
                <ChevronRight className="w-3 h-3" aria-hidden="true" />
              </p>
              <StatValue className="font-bold font-mono [--stat-max:1.25rem] text-wealth-positive">{formatAmount(cash)}</StatValue>
              <p className="text-xs text-muted-foreground mt-1">
                {cashIsEstimate ? 'Estimated: income minus spending' : `${share(cash)}% of what you own`}
              </p>
            </Link>
            {debts > 0 && (
              <Link to="/debt" className={linkTileClass}>
                <p className="wealth-label mb-1 flex items-center gap-1">
                  Debts
                  <ChevronRight className="w-3 h-3" aria-hidden="true" />
                </p>
                <StatValue className="font-bold font-mono [--stat-max:1.25rem] text-wealth-negative">-{formatAmount(debts)}</StatValue>
                <p className="text-xs text-muted-foreground mt-1">Taken off your net worth</p>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
