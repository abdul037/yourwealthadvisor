import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ConfirmDeleteButton } from '@/components/ConfirmDeleteButton';
import { FormError } from '@/components/FormError';
import { Budget, Expense, EXPENSE_CATEGORIES, getCategoryColor } from '@/lib/expenseData';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { convertToAED } from '@/lib/currencyUtils';

interface BudgetCardProps {
  budgets: Budget[];
  expenses: Expense[];
  onAddBudget: (budget: Omit<Budget, 'id'>) => Promise<void>;
  onDeleteBudget: (id: string) => Promise<void>;
}

export function BudgetCard({ budgets, expenses, onAddBudget, onDeleteBudget }: BudgetCardProps) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('');
  const { formatAmount } = useFormattedCurrency();
  const [limit, setLimit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  
  // Calculate spending for current month per category
  const monthlySpending = expenses
    .filter(e => {
      const date = new Date(e.date);
      return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
    })
    .reduce((acc, e) => {
      acc[e.category] = (acc[e.category] || 0) + convertToAED(e.amount, e.currency);
      return acc;
    }, {} as Record<string, number>);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category) return setError('Choose a category.');
    if (!(Number(limit) > 0)) return setError('Enter a monthly limit above zero.');
    setError(null);
    setSaving(true);
    
    try {
      await onAddBudget({
        category,
        limit: Number(limit),
        currency: 'AED',
        period: 'monthly',
      });
    } catch {
      // The page already shows an error message; keep what was typed.
      return;
    } finally {
      setSaving(false);
    }
    
    setCategory('');
    setLimit('');
    setOpen(false);
  };
  
  const availableCategories = EXPENSE_CATEGORIES.filter(
    cat => !budgets.find(b => b.category === cat.name)
  );
  
  return (
    <div className="wealth-card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Monthly Budgets</h3>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline" className="gap-1">
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md bg-card border-border">
            <DialogHeader>
              <DialogTitle>Set Budget</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger aria-label="Category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCategories.map(cat => (
                      <SelectItem key={cat.name} value={cat.name}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Monthly Limit (AED)</Label>
                <Input aria-label="Monthly Limit (AED)"
                  type="number"
                  placeholder="0"
                  value={limit}
                  onChange={e => setLimit(e.target.value)}
                  className="font-mono"
                />
              </div>
              <FormError message={error} />
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? 'Saving...' : 'Set Budget'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      
      {budgets.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <p className="text-sm">No budgets set</p>
          <p className="text-xs mt-1">Add a budget to track your spending</p>
        </div>
      ) : (
        <div className="space-y-4">
          {budgets.map(budget => {
            const spent = monthlySpending[budget.category] || 0;
            const percentage = budget.limit > 0 ? Math.min((spent / budget.limit) * 100, 100) : spent > 0 ? 100 : 0;
            const isOverBudget = spent > budget.limit;
            const color = getCategoryColor(budget.category);
            
            return (
              <div key={budget.id}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <div 
                      className="w-2 h-2 shrink-0 rounded-full" 
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-sm font-medium">{budget.category}</span>
                  </div>
                  <ConfirmDeleteButton
                    itemName={`Your ${budget.category} budget`}
                    onConfirm={() => onDeleteBudget(budget.id)}
                  />
                </div>
                <div className="relative">
                  <Progress 
                    value={percentage} 
                    className="h-2"
                    aria-label={`${budget.category} budget used`}
                    style={{ 
                      '--progress-color': isOverBudget ? 'hsl(var(--destructive))' : color 
                    } as React.CSSProperties}
                  />
                </div>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
                  <span className={`font-mono ${isOverBudget ? 'text-destructive' : ''}`}>
                    {formatAmount(spent)} / {formatAmount(budget.limit)}
                  </span>
                  <span className="text-muted-foreground">
                    {isOverBudget
                      ? `Over by ${formatAmount(spent - budget.limit)}`
                      : `${formatAmount(budget.limit - spent)} remaining`
                    }
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
