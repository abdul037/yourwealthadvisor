import { useState } from 'react';
import { format, isToday, isYesterday } from 'date-fns';
import { CategoryIcon } from '@/components/CategoryIcon';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { RowMenu } from '@/components/RowMenu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Expense } from '@/lib/expenseData';
import { localDay } from '@/lib/finance';

interface ExpenseListProps {
  expenses: Expense[];
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => Promise<void>;
}

const PAGE = 15;

const dayTitle = (day: Date) => {
  if (isToday(day)) return 'Today';
  if (isYesterday(day)) return 'Yesterday';
  return format(day, day.getFullYear() === new Date().getFullYear() ? 'EEEE, d MMMM' : 'd MMMM yyyy');
};

/** Every expense, newest first, under the day it was paid. */
export function ExpenseList({ expenses, onEdit, onDelete }: ExpenseListProps) {
  const { formatAmount } = useFormattedCurrency();
  const [category, setCategory] = useState('all');
  const [shown, setShown] = useState(PAGE);

  const categories = [...new Set(expenses.map(e => e.category))].sort();
  const matching = expenses
    .filter(e => category === 'all' || e.category === category)
    .sort((a, b) => localDay(b.date).getTime() - localDay(a.date).getTime());

  const days: { title: string; items: Expense[] }[] = [];
  matching.slice(0, shown).forEach(expense => {
    const title = dayTitle(localDay(expense.date));
    if (days[days.length - 1]?.title === title) days[days.length - 1].items.push(expense);
    else days.push({ title, items: [expense] });
  });

  return (
    <section aria-label="All expenses" className="wealth-card">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">All expenses</h2>
        {categories.length > 1 && (
          <Select value={category} onValueChange={value => { setCategory(value); setShown(PAGE); }}>
            <SelectTrigger aria-label="Filter by category" className="h-9 w-auto max-w-[11rem] gap-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="all">All categories</SelectItem>
              {categories.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      {days.length === 0 && (
        <p className="py-4 text-sm text-muted-foreground">Nothing logged yet.</p>
      )}
      {days.map(({ title, items }) => (
        <div key={title}>
          <h3 className="pt-3 text-xs font-medium text-muted-foreground">{title}</h3>
          <ul className="divide-y divide-border/60">
            {items.map(expense => (
              <li key={expense.id} className="flex items-center gap-3 py-2">
                <CategoryIcon category={expense.category} />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 break-words text-sm font-medium">{expense.description || expense.category}</p>
                  {expense.description && <p className="truncate text-xs text-muted-foreground">{expense.category}</p>}
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums">
                  {formatAmount(expense.amount, expense.currency)}
                </p>
                <RowMenu
                  name={expense.description || expense.category}
                  onEdit={() => onEdit(expense)}
                  onDelete={() => onDelete(expense.id)}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {matching.length > shown && (
        <button
          type="button"
          onClick={() => setShown(shown + 50)}
          className="tap-height mt-2 h-10 w-full text-center text-sm font-medium text-primary hover:underline underline-offset-4"
        >
          Show more ({matching.length - shown} left)
        </button>
      )}
    </section>
  );
}
