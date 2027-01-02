import { CategoryIcon } from '@/components/CategoryIcon';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { HOW_OFTEN } from '@/components/IncomeDialog';
import { RowMenu } from '@/components/RowMenu';
import { IncomeSource } from '@/lib/incomeData';

interface IncomeListProps {
  incomeSources: IncomeSource[];
  onEdit: (income: IncomeSource) => void;
  onDelete: (id: string) => Promise<void>;
}

/** Every income, newest first. */
export function IncomeList({ incomeSources, onEdit, onDelete }: IncomeListProps) {
  const { formatAmount } = useFormattedCurrency();
  const sorted = [...incomeSources].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <section aria-label="Your income" className="wealth-card">
      <h2 className="mb-1 text-base font-semibold">Your income</h2>
      <ul className="-mb-2 divide-y divide-border/60">
        {sorted.map(income => (
          <li key={income.id} className="flex items-center gap-3 py-2">
            <CategoryIcon category={income.type} />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 break-words text-sm font-medium">{income.description}</p>
              <p className="text-xs text-muted-foreground">
                {[HOW_OFTEN[income.frequency] ?? income.frequency, income.earner].filter(Boolean).join(' · ')}
              </p>
            </div>
            <p className="shrink-0 text-sm font-semibold tabular-nums">{formatAmount(income.amount, income.currency)}</p>
            <RowMenu name={income.description} onEdit={() => onEdit(income)} onDelete={() => onDelete(income.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
