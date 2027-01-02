import { addMonths, format } from 'date-fns';
import { Debt, calculatePayoffProjection, calculateTotalInterest, getMonthsToPayoff, isPaidOff } from '@/lib/debtData';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { convertToAED } from '@/lib/currencyUtils';
import { SummaryCard } from '@/components/SummaryCard';

interface DebtOverviewProps {
  debts: Debt[];
}

export function DebtOverview({ debts }: DebtOverviewProps) {
  const { formatAmount } = useFormattedCurrency();
  const totalDebt = debts.reduce((sum, d) => sum + convertToAED(d.currentBalance, d.currency), 0);
  const totalMonthlyPayment = debts.reduce((sum, d) => sum + convertToAED(d.monthlyPayment, d.currency), 0);
  const weightedInterest = debts.reduce((sum, d) => sum + (d.interestRate * convertToAED(d.currentBalance, d.currency)), 0) / totalDebt || 0;
  
  const plans = debts.map(debt => ({ debt, plan: calculatePayoffProjection(debt) }));
  // A payment below the interest never ends the debt, so there is no date or total to show.
  const ends = plans.every(({ debt, plan }) => debt.currentBalance <= 0 || isPaidOff(plan));
  const totalInterest = plans.reduce((sum, { debt, plan }) => sum + convertToAED(calculateTotalInterest(plan), debt.currency), 0);
  const debtFree = addMonths(new Date(), Math.max(0, ...plans.map(({ plan }) => getMonthsToPayoff(plan))));

  return (
    <SummaryCard
      label="You owe"
      value={formatAmount(totalDebt)}
      note={ends && totalInterest > 0 ? `${formatAmount(Math.round(totalInterest))} interest still to come at today's payments` : undefined}
      stats={[
        { label: 'A month', value: formatAmount(totalMonthlyPayment) },
        { label: 'Interest', value: `${weightedInterest.toFixed(1)}%` },
        { label: 'Debt free', value: ends ? format(debtFree, 'MMM yyyy') : 'Not yet' },
      ]}
    />
  );
}
