import { useExpenses, Transaction } from '@/hooks/useTransactions';
import { useBudgets } from '@/hooks/useBudgets';
import { ExpenseDialog } from '@/components/ExpenseDialog';
import { CategoryBars } from '@/components/CategoryBars';
import { ExpenseList } from '@/components/ExpenseList';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { MonthBars } from '@/components/MonthBars';
import { SummaryCard } from '@/components/SummaryCard';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/PageHeader';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { Expense } from '@/lib/expenseData';
import { isInMonth, sumInAED } from '@/lib/finance';
import { format, startOfMonth, subMonths } from 'date-fns';
import { Plus, Receipt } from 'lucide-react';
import { useState } from 'react';

// Adapter to convert DB transaction to expense format
const adaptExpense = (transaction: Transaction): Expense => ({
  id: transaction.id,
  category: transaction.category,
  description: transaction.description || '',
  amount: transaction.amount,
  currency: (transaction.currency || 'AED') as Expense['currency'],
  date: transaction.transaction_date,
});

/** What was spent, on what, and every entry behind it. Budgets are set on their own page. */
const Expenses = () => {
  const { transactions, isLoading: expensesLoading, addTransaction, updateTransaction, deleteTransaction } = useExpenses();
  const { totalAllocated, isLoading: budgetsLoading } = useBudgets();
  const { formatAmount } = useFormattedCurrency();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  const isLoading = expensesLoading || budgetsLoading;
  const expenses: Expense[] = transactions.map(adaptExpense);

  const handleAddExpense = async (expense: Omit<Expense, 'id'>) => {
    await addTransaction.mutateAsync({
      type: 'expense',
      category: expense.category,
      description: expense.description,
      amount: expense.amount,
      currency: expense.currency,
      transaction_date: expense.date,
    });
  };

  const handleChangeExpense = async (expense: Omit<Expense, 'id'>) => {
    await updateTransaction.mutateAsync({
      id: editing!.id,
      category: expense.category,
      description: expense.description,
      amount: expense.amount,
      transaction_date: expense.date,
    });
  };

  const handleDeleteExpense = async (id: string) => {
    await deleteTransaction.mutateAsync(id);
  };

  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => subMonths(startOfMonth(now), 5 - i)).map(month => ({
    label: format(month, 'MMM'),
    total: sumInAED(expenses.filter(e => isInMonth(e.date, month))),
  }));
  const spent = months[5].total;
  const lastMonth = months[4].total;
  const left = totalAllocated - spent;

  const byCategory: Record<string, number> = {};
  expenses.filter(e => isInMonth(e.date, now)).forEach(e => {
    byCategory[e.category] = (byCategory[e.category] || 0) + sumInAED([e]);
  });

  const isEmpty = expenses.length === 0;

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 sm:px-6 pt-4 pb-6 sm:py-8 max-w-full overflow-x-hidden">
        <PageHeader
          title="Expenses"
          description="What you spent, and on what"
          actions={!isLoading && !isEmpty && (
            <Button size="sm" onClick={() => setAdding(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add expense
            </Button>
          )}
        />

        {isLoading ? (
          <DashboardSkeleton variant="full" />
        ) : isEmpty ? (
          <EmptyState
            icon={Receipt}
            title="No expenses yet"
            description="Add what you paid for today. After a few, you'll see here where your money goes."
            actionLabel="Add expense"
            onAction={() => setAdding(true)}
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-2">
            <div className="min-w-0 space-y-4 sm:space-y-6">
              <SummaryCard
                label={`Spent in ${format(now, 'MMMM')}`}
                value={formatAmount(spent)}
                stats={[
                  { label: 'A day', value: formatAmount(Math.round(spent / now.getDate())) },
                  ...(lastMonth > 0 ? [{ label: format(subMonths(now, 1), 'MMMM'), value: formatAmount(lastMonth) }] : []),
                  totalAllocated > 0
                    ? {
                        label: left < 0 ? 'Over budget' : 'Budget left',
                        value: formatAmount(Math.abs(left)),
                        to: '/budget',
                        tone: left < 0 ? 'negative' as const : undefined,
                      }
                    : { label: 'Budget', value: 'Set one', to: '/budget', tone: 'action' as const },
                ]}
              />
              <CategoryBars title="Where it went" totals={byCategory} />
              <MonthBars title="Month by month" months={months} />
            </div>
            <ExpenseList expenses={expenses} onEdit={setEditing} onDelete={handleDeleteExpense} />
          </div>
        )}
      </main>
      {adding && <ExpenseDialog onClose={() => setAdding(false)} onSave={handleAddExpense} />}
      {editing && <ExpenseDialog expense={editing} onClose={() => setEditing(null)} onSave={handleChangeExpense} />}
    </div>
  );
};

export default Expenses;
