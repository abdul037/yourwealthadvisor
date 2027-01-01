import { ArrowDownRight, ArrowUpRight, Wallet, Target } from 'lucide-react';
import { Expense, Budget } from '@/lib/expenseData';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { format, subMonths } from 'date-fns';
import { Link } from 'react-router-dom';
import { isInMonth, sumInAED } from '@/lib/finance';
import { StatValue } from '@/components/StatValue';

interface MonthlyOverviewProps {
  expenses: Expense[];
  budgets: Budget[];
}

export function MonthlyOverview({ expenses, budgets }: MonthlyOverviewProps) {
  const { formatAmount } = useFormattedCurrency();
  const now = new Date();
  const thisMonthTotal = sumInAED(expenses.filter(e => isInMonth(e.date, now)));
  const lastMonthTotal = sumInAED(expenses.filter(e => isInMonth(e.date, subMonths(now, 1))));
  
  const totalBudget = budgets.reduce((sum, b) => sum + b.limit, 0);
  const budgetRemaining = totalBudget - thisMonthTotal;
  const budgetPercentUsed = totalBudget > 0 ? (thisMonthTotal / totalBudget) * 100 : 0;
  
  const changePercent = lastMonthTotal > 0 
    ? ((thisMonthTotal - lastMonthTotal) / lastMonthTotal) * 100 
    : 0;
  const isIncrease = changePercent > 0;
  
  const dailyAverage = thisMonthTotal / now.getDate();
  
  return (
    <div className="wealth-card relative overflow-hidden">
      {/* Glow effect */}
      <div className="absolute -top-20 -right-20 w-60 h-60 bg-destructive/10 rounded-full blur-3xl" />
      
      <div className="relative">
        <div className="mb-6">
          <div className="stat-box">
            <p className="wealth-label mb-1">{format(new Date(), 'MMMM yyyy')} Spending</p>
            <div className="flex flex-wrap items-center gap-3">
              <StatValue as="h2" className="font-bold font-mono tracking-tight text-destructive [--stat-max:3rem]">
                {formatAmount(thisMonthTotal)}
              </StatValue>
              {lastMonthTotal > 0 && (
                <div className={`flex items-center gap-1 whitespace-nowrap px-2 py-1 rounded-full text-xs font-semibold ${
                  isIncrease ? 'bg-destructive/10 text-destructive' : 'bg-wealth-positive/10 text-wealth-positive'
                }`}>
                  {isIncrease ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {Math.abs(changePercent).toFixed(1)}% vs last month
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div className="stat-grid">
          <div className="stat-box p-3 sm:p-4 rounded-lg bg-muted/30">
            <div className="flex items-center gap-2 mb-2">
              <Wallet className="w-4 h-4 text-muted-foreground" />
              <p className="wealth-label">Daily Avg</p>
            </div>
            <StatValue className="font-bold font-mono [--stat-max:1.25rem]">{formatAmount(dailyAverage)}</StatValue>
          </div>
          
          <div className="stat-box p-3 sm:p-4 rounded-lg bg-muted/30">
            <div className="flex items-center gap-2 mb-2">
              <Target className="w-4 h-4 text-muted-foreground" />
              <p className="wealth-label">Total Budget</p>
            </div>
            {totalBudget > 0 ? (
              <StatValue className="font-bold font-mono [--stat-max:1.25rem]">{formatAmount(totalBudget)}</StatValue>
            ) : (
              <>
                <p className="text-sm font-medium">No budget yet</p>
                <Link to="/budget" className="text-xs text-primary hover:underline underline-offset-4">Set one</Link>
              </>
            )}
          </div>
          
          {totalBudget > 0 && (
            <div className="stat-box p-3 sm:p-4 rounded-lg bg-muted/30">
              <div className="flex items-center gap-2 mb-2">
                <p className="wealth-label">{budgetRemaining < 0 ? 'Over budget' : 'Budget left'}</p>
              </div>
              <StatValue className={`font-bold font-mono [--stat-max:1.25rem] ${budgetRemaining < 0 ? 'text-destructive' : 'text-wealth-positive'}`}>
                {formatAmount(Math.abs(budgetRemaining))}
              </StatValue>
              <p className="text-xs text-muted-foreground mt-1">
                {budgetPercentUsed.toFixed(0)}% used
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
