import { useState } from 'react';
import { ChevronRight, Target } from 'lucide-react';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ConfirmDeleteButton } from '@/components/ConfirmDeleteButton';
import { EmptyState } from '@/components/EmptyState';
import { FormError } from '@/components/FormError';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { SummaryCard } from '@/components/SummaryCard';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { convertToAED } from '@/lib/currencyUtils';
import { Budget, EXPENSE_CATEGORIES, Expense } from '@/lib/expenseData';
import { isInMonth } from '@/lib/finance';
import { cn } from '@/lib/utils';

interface BudgetOverviewProps {
  budgets: Budget[];
  expenses: Expense[];
  monthlyIncome: number;
  onAdd: (budget: Omit<Budget, 'id'>) => Promise<void>;
  onUpdate: (id: string, limit: number) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  /** The form for a new budget is opened from the page's title too. */
  adding: boolean;
  onAddingChange: (open: boolean) => void;
}

/** What is left to spend this month, in total and by category. Tap a category to change it. */
export function BudgetOverview({
  budgets, expenses, monthlyIncome, onAdd, onUpdate, onDelete, adding, onAddingChange,
}: BudgetOverviewProps) {
  const { formatAmount } = useFormattedCurrency();
  const [editing, setEditing] = useState<Budget | null>(null);

  const spentOn: Record<string, number> = {};
  expenses.filter(e => isInMonth(e.date)).forEach(e => {
    spentOn[e.category] = (spentOn[e.category] || 0) + convertToAED(e.amount, e.currency);
  });

  const budgeted = budgets.reduce((sum, budget) => sum + budget.limit, 0);
  const spent = Object.values(spentOn).reduce((sum, value) => sum + value, 0);
  const left = budgeted - spent;
  const unplanned = monthlyIncome - budgeted;
  const withoutBudget = Object.entries(spentOn)
    .filter(([category]) => !budgets.some(budget => budget.category === category))
    .reduce((sum, [, value]) => sum + value, 0);

  const rows = budgets
    .map(budget => {
      const used = spentOn[budget.category] || 0;
      return { budget, used, share: budget.limit > 0 ? (used / budget.limit) * 100 : used > 0 ? 100 : 0 };
    })
    .sort((a, b) => b.share - a.share);

  return (
    <>
      {budgets.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Plan your month"
          description="Choose a category, like food or transport, and how much you want to spend on it. You'll see here what is left."
          actionLabel="Set a budget"
          onAction={() => onAddingChange(true)}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-3">
          <SummaryCard
            label={left < 0 ? 'Over budget this month' : 'Left to spend this month'}
            value={formatAmount(Math.abs(left))}
            tone={left < 0 ? 'negative' : undefined}
            stats={[
              { label: 'Budgeted', value: formatAmount(budgeted) },
              { label: 'Spent', value: formatAmount(spent), to: '/expenses' },
              ...(monthlyIncome > 0 ? [{
                label: unplanned < 0 ? 'Above income' : 'Not planned',
                value: formatAmount(Math.abs(unplanned)),
                tone: unplanned < 0 ? 'negative' as const : undefined,
              }] : []),
            ]}
          >
            <Progress
              aria-label="Budget used"
              value={budgeted > 0 ? (spent / budgeted) * 100 : 0}
              className="h-2"
              indicatorColor={left < 0 ? 'bg-destructive' : undefined}
            />
          </SummaryCard>

          <section aria-label="By category" className="wealth-card lg:col-span-2">
            <h2 className="text-base font-semibold">By category</h2>
            <ul className="-mb-3 mt-1 divide-y divide-border/60">
              {rows.map(({ budget, used, share }) => {
                const over = used > budget.limit;
                return (
                  <li key={budget.id} className="relative flex items-center gap-3 py-3 transition-opacity hover:opacity-80">
                    <CategoryIcon category={budget.category} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <button
                          type="button"
                          onClick={() => setEditing(budget)}
                          aria-label={`Change ${budget.category} budget`}
                          className="truncate rounded text-left font-medium after:absolute after:inset-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {budget.category}
                        </button>
                        <span className={cn('shrink-0 tabular-nums', over && 'font-medium text-wealth-negative')}>
                          {over ? `${formatAmount(used - budget.limit)} over` : `${formatAmount(budget.limit - used)} left`}
                        </span>
                      </div>
                      <Progress
                        aria-label={`${budget.category} budget used`}
                        value={share}
                        className="mt-1.5 h-1.5"
                        indicatorColor={over ? 'bg-destructive' : share >= 90 ? 'bg-yellow-500' : undefined}
                      />
                      <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                        {formatAmount(used)} of {formatAmount(budget.limit)}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </li>
                );
              })}
              {withoutBudget > 0 && (
                <li className="flex items-baseline justify-between gap-3 py-3 text-sm text-muted-foreground">
                  <span>Spent on things without a budget</span>
                  <span className="shrink-0 tabular-nums">{formatAmount(withoutBudget)}</span>
                </li>
              )}
            </ul>
          </section>
        </div>
      )}

      {(adding || editing) && (
        <BudgetDialog
          budget={editing}
          categories={EXPENSE_CATEGORIES.map(c => c.name).filter(name => !budgets.some(b => b.category === name))}
          spentOn={spentOn}
          onClose={() => {
            setEditing(null);
            onAddingChange(false);
          }}
          onAdd={onAdd}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      )}
    </>
  );
}

interface BudgetDialogProps extends Pick<BudgetOverviewProps, 'onAdd' | 'onUpdate' | 'onDelete'> {
  /** The budget to change, or null for a new one */
  budget: Budget | null;
  categories: string[];
  spentOn: Record<string, number>;
  onClose: () => void;
}

function BudgetDialog({ budget, categories, spentOn, onClose, onAdd, onUpdate, onDelete }: BudgetDialogProps) {
  const { formatAmount } = useFormattedCurrency();
  const { markBudgetCreated } = useOnboardingProgress();
  const [category, setCategory] = useState(budget?.category ?? '');
  const [limit, setLimit] = useState(budget ? String(budget.limit) : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(limit);
    if (!category) return setError('Choose a category.');
    if (!(amount > 0)) return setError('Enter a monthly limit above zero.');
    setError(null);
    setSaving(true);
    try {
      if (budget) {
        if (amount !== budget.limit) await onUpdate(budget.id, amount);
      } else {
        await onAdd({ category, limit: amount, currency: 'AED', period: 'monthly' });
        markBudgetCreated();
      }
    } catch {
      // The page already shows an error message; keep what was typed.
      setSaving(false);
      return;
    }
    onClose();
  };

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{budget ? `${budget.category} budget` : 'Add budget'}</DialogTitle>
          <DialogDescription>
            {category && spentOn[category]
              ? `You spent ${formatAmount(spentOn[category])} on this so far this month.`
              : 'The most you want to spend on this each month.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {!budget && (
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger aria-label="Category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="budget-limit">Monthly limit (AED)</Label>
            <Input
              id="budget-limit"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0"
              value={limit}
              onChange={e => setLimit(e.target.value)}
            />
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>{saving ? 'Saving...' : budget ? 'Save changes' : 'Add budget'}</Button>
        </form>
        {budget && (
          <div className="flex justify-center">
            <ConfirmDeleteButton
              label="Delete budget"
              itemName={`Your ${budget.category} budget`}
              onConfirm={async () => {
                await onDelete(budget.id);
                onClose();
              }}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
