import type { ComponentType } from 'react';
import { Calculator, Car, CreditCard, GraduationCap, Home, MoreHorizontal, Wallet } from 'lucide-react';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { RowMenu } from '@/components/RowMenu';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { calculatePayoffProjection, Debt, getMonthsToPayoff, isPaidOff } from '@/lib/debtData';

interface DebtListProps {
  debts: Debt[];
  onEdit: (debt: Debt) => void;
  onDelete: (id: string) => Promise<void>;
  onSelectDebt: (debt: Debt) => void;
}

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  credit_card: CreditCard,
  car_loan: Car,
  mortgage: Home,
  personal_loan: Wallet,
  student_loan: GraduationCap,
};

/** Every debt, the most expensive one first. */
export function DebtList({ debts, onEdit, onDelete, onSelectDebt }: DebtListProps) {
  const { formatAmount } = useFormattedCurrency();
  const sorted = [...debts].sort((a, b) => b.interestRate - a.interestRate);

  return (
    <section aria-label="Your debts" className="wealth-card">
      <h2 className="text-base font-semibold">Your debts</h2>
      <ul className="-mb-2 divide-y divide-border/60">
        {sorted.map(debt => {
          const Icon = ICONS[debt.type] ?? MoreHorizontal;
          const paid = debt.principal > 0
            ? Math.max(0, ((debt.principal - debt.currentBalance) / debt.principal) * 100)
            : 0;
          const plan = calculatePayoffProjection(debt);
          const monthsLeft = getMonthsToPayoff(plan);

          return (
            <li key={debt.id} className="py-4">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden="true">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <p className="break-words font-medium">{debt.name}</p>
                    <p className="shrink-0 font-semibold tabular-nums">{formatAmount(debt.currentBalance, debt.currency)}</p>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
                    <p className="break-words">{debt.lender}</p>
                    <p className="shrink-0">
                      {debt.interestRate > 20
                        ? <span className="font-medium text-wealth-negative">{debt.interestRate}% a year, high</span>
                        : `${debt.interestRate}% a year`}
                    </p>
                  </div>
                  <Progress value={paid} className="mt-3 h-1.5" aria-label={`${debt.name} paid off`} />
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {Math.round(paid)}% of {formatAmount(debt.principal, debt.currency)} paid off
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatAmount(debt.monthlyPayment, debt.currency)} a month{' '}
                    {debt.currentBalance <= 0
                      ? 'and nothing left to pay'
                      : isPaidOff(plan)
                        ? `and ${monthsLeft} ${monthsLeft === 1 ? 'month' : 'months'} left`
                        : <span className="font-medium text-wealth-negative">doesn't cover the interest</span>}
                  </p>
                  <div className="-mb-2 -mr-2 mt-1 flex items-center justify-between gap-2">
                    <Button variant="ghost" size="sm" onClick={() => onSelectDebt(debt)} className="-ml-3 gap-2 text-primary hover:text-primary">
                      <Calculator className="h-4 w-4" />
                      Pay it off faster
                    </Button>
                    <RowMenu name={debt.name} onEdit={() => onEdit(debt)} onDelete={() => onDelete(debt.id)} />
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
