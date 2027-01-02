import { useState } from 'react';
import { ChoiceBar } from '@/components/ChoiceBar';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { Debt, getAvalancheOrder, getSnowballOrder } from '@/lib/debtData';
import { cn } from '@/lib/utils';

const WAYS = {
  cheapest: {
    label: 'Saves most',
    why: 'Any money left over goes to the debt with the highest interest. This costs you the least.',
    order: getAvalancheOrder,
  },
  quickest: {
    label: 'Quick wins',
    why: 'Any money left over goes to the smallest debt. You finish one sooner, which helps to keep going.',
    order: getSnowballOrder,
  },
};

/** With several debts: which one to pay off first. */
export function DebtStrategy({ debts }: { debts: Debt[] }) {
  const { formatAmount } = useFormattedCurrency();
  const [way, setWay] = useState<keyof typeof WAYS>('cheapest');

  return (
    <section aria-label="Which debt first" className="wealth-card">
      <h2 className="text-base font-semibold">Which one first?</h2>
      <ChoiceBar<keyof typeof WAYS>
        label="Which debt first"
        options={(Object.keys(WAYS) as (keyof typeof WAYS)[]).map(id => ({ value: id, label: WAYS[id].label }))}
        value={way}
        onChange={setWay}
        className="mt-3"
      />
      <p className="mt-3 text-sm text-muted-foreground">{WAYS[way].why}</p>
      <ol className="-mb-2 mt-1 divide-y divide-border/60">
        {WAYS[way].order(debts).map((debt, index) => (
          <li key={debt.id} className="flex items-center gap-3 py-2">
            <span
              aria-hidden="true"
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                index === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              )}
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium">{debt.name}</p>
              <p className="text-xs text-muted-foreground">
                {index === 0 ? 'Pay extra here' : 'Keep paying the usual amount'} · {debt.interestRate}%
              </p>
            </div>
            <p className="shrink-0 text-sm font-semibold tabular-nums">{formatAmount(debt.currentBalance, debt.currency)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
