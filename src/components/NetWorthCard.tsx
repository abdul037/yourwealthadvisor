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

interface NetWorthCardProps {
  summary: NetWorthSummary;
  /** Shown instead of a net worth of zero while there is nothing owned or owed yet */
  monthExpenses: number;
  period: Period;
  onPeriodChange: (period: Period) => void;
}

const tileClass = 'block p-4 rounded-lg bg-muted/30';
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

      <div className="relative">
        <div className="flex items-center justify-between mb-2">
          <p className="wealth-label">{showSpending ? 'Spent this month' : 'Total Net Worth'}</p>
          <DashboardPeriodSelector value={period} onChange={onPeriodChange} />
        </div>

        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold font-mono tracking-tight">
              {formatAmount(showSpending ? monthExpenses : netWorth)}
            </h2>
            {DEMO_FLOWS && !nothingYet && (
              <div className="flex items-center gap-2">
                <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${
                  isPositive ? 'bg-wealth-positive/20 text-wealth-positive' : 'bg-wealth-negative/20 text-wealth-negative'
                }`}>
                  {isPositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {Math.abs(changePercent).toFixed(1)}%
                </div>
                <span className="text-xs text-muted-foreground hidden sm:inline">{comparisonLabel}</span>
              </div>
            )}
          </div>

          {!isHiddenSection('/trends') && (
            <Link to="/trends">
              <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground hover:text-foreground">
                <span className="hidden sm:inline">What changed?</span>
                <ExternalLink className="w-4 h-4" />
              </Button>
            </Link>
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
          <div className={cn('grid grid-cols-2 gap-3 sm:gap-4', debts > 0 && 'sm:grid-cols-3')}>
            <div className={tileClass}>
              <p className="wealth-label mb-1">Invested</p>
              <p className="text-lg sm:text-xl font-bold font-mono">{formatAmount(invested)}</p>
              <p className="text-xs text-muted-foreground mt-1">{share(invested)}% of what you own</p>
            </div>
            <Link to="/accounts" className={linkTileClass} aria-label="Cash: open your accounts">
              <p className="wealth-label mb-1 flex items-center gap-1">
                Cash
                <ChevronRight className="w-3 h-3" aria-hidden="true" />
              </p>
              <p className="text-lg sm:text-xl font-bold font-mono text-wealth-positive">{formatAmount(cash)}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {cashIsEstimate ? 'Estimated: income minus spending' : `${share(cash)}% of what you own`}
              </p>
            </Link>
            {debts > 0 && (
              <Link to="/debt" className={cn(linkTileClass, 'col-span-2 sm:col-span-1')} aria-label="Debts: open your debts">
                <p className="wealth-label mb-1 flex items-center gap-1">
                  Debts
                  <ChevronRight className="w-3 h-3" aria-hidden="true" />
                </p>
                <p className="text-lg sm:text-xl font-bold font-mono text-wealth-negative">-{formatAmount(debts)}</p>
                <p className="text-xs text-muted-foreground mt-1">Taken off your net worth</p>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
