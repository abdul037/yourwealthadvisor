import { useState } from 'react';
import { Plus, Filter, CreditCard } from 'lucide-react';
import { Expense, EXPENSE_CATEGORIES, getCategoryColor } from '@/lib/expenseData';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmDeleteButton } from '@/components/ConfirmDeleteButton';
import { FormError } from '@/components/FormError';
import { localToday } from '@/lib/finance';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { UtensilsCrossed, Car, Zap, Gamepad2, ShoppingBag, Heart, GraduationCap, MoreHorizontal } from 'lucide-react';

interface ExpenseListProps {
  expenses: Expense[];
  onAddExpense: (expense: Omit<Expense, 'id'>) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
  externalDialogOpen?: boolean;
  onExternalDialogOpenChange?: (open: boolean) => void;
}

const ICONS: Record<string, React.ReactNode> = {
  'Food & Dining': <UtensilsCrossed className="w-4 h-4" />,
  'Transport': <Car className="w-4 h-4" />,
  'Utilities': <Zap className="w-4 h-4" />,
  'Entertainment': <Gamepad2 className="w-4 h-4" />,
  'Shopping': <ShoppingBag className="w-4 h-4" />,
  'Healthcare': <Heart className="w-4 h-4" />,
  'Education': <GraduationCap className="w-4 h-4" />,
  'Subscriptions': <CreditCard className="w-4 h-4" />,
  'Other': <MoreHorizontal className="w-4 h-4" />,
};

export function ExpenseList({ expenses, onAddExpense, onDeleteExpense, externalDialogOpen, onExternalDialogOpenChange }: ExpenseListProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  
  // Use external control if provided, otherwise use internal state
  const open = externalDialogOpen !== undefined ? externalDialogOpen : internalOpen;
  const setOpen = (value: boolean) => {
    if (onExternalDialogOpenChange) {
      onExternalDialogOpenChange(value);
    } else {
      setInternalOpen(value);
    }
  };
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(localToday());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const { markExpenseAdded } = useOnboardingProgress();
  const { formatAmount } = useFormattedCurrency();
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!(value > 0)) return setError('Enter an amount above zero.');
    if (!date) return setError('Choose a date.');
    if (!category) return setError('Choose a category.');
    setError(null);
    setSaving(true);
    
    try {
      await onAddExpense({
        category,
        description,
        amount: value,
        currency: 'AED',
        date,
      });
    } catch {
      // The page already shows an error message; keep the form open with what was typed.
      return;
    } finally {
      setSaving(false);
    }
    
    // Track onboarding progress
    markExpenseAdded();
    
    setCategory('');
    setDescription('');
    setAmount('');
    setDate(localToday());
    setOpen(false);
  };
  
  const filteredExpenses = filterCategory === 'all' 
    ? expenses 
    : expenses.filter(e => e.category === filterCategory);
  
  const sortedExpenses = [...filteredExpenses].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  
  return (
    <div className="wealth-card">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="text-lg font-semibold">All Expenses</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger aria-label="Filter by category" className="w-[11rem] h-9">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {EXPENSE_CATEGORIES.map(cat => (
                <SelectItem key={cat.name} value={cat.name}>{cat.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1">
                <Plus className="w-4 h-4" />
                Add Expense
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md bg-card border-border">
              <DialogHeader>
                <DialogTitle>Add Expense</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="expense-amount">Amount (AED)</Label>
                    <Input
                      id="expense-amount"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      placeholder="0"
                      value={amount}
                      onChange={e => setAmount(e.target.value)}
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Date</Label>
                    <Input aria-label="Date"
                      type="date"
                      value={date}
                      onChange={e => setDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger aria-label="Category">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {EXPENSE_CATEGORIES.map(cat => (
                        <SelectItem key={cat.name} value={cat.name}>{cat.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Input aria-label="Description"
                    placeholder="What was this expense for?"
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                  />
                </div>
                <FormError message={error} />
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? 'Adding...' : 'Add Expense'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      
      <div className="-mx-3 space-y-2 max-h-[400px] overflow-y-auto sm:mx-0">
        {sortedExpenses.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No expenses yet"
            description="Start tracking your spending by adding your first expense"
            actionLabel="Add Expense"
            onAction={() => setOpen(true)}
            variant="inline"
          />
        ) : (
          sortedExpenses.map(expense => {
            const color = getCategoryColor(expense.category);
            return (
              <div 
                key={expense.id}
                className="flex items-center gap-2 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors sm:gap-3"
              >
                <div 
                  className="hidden w-10 h-10 rounded-lg items-center justify-center shrink-0 min-[360px]:flex"
                  style={{ backgroundColor: `${color}20`, color }}
                >
                  {ICONS[expense.category]}
                </div>
                
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium line-clamp-2 break-words">{expense.description || expense.category}</p>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {format(new Date(expense.date), 'MMM d, yyyy')}
                    {expense.description && ` • ${expense.category}`}
                  </p>
                </div>
                
                <div className="-mr-2 flex shrink-0 items-center sm:mr-0 sm:gap-1">
                  <p className="text-sm font-mono font-medium text-destructive">
                    -{formatAmount(expense.amount, expense.currency)}
                  </p>
                  <ConfirmDeleteButton
                    itemName={`${expense.description || expense.category}, ${formatAmount(expense.amount, expense.currency)}`}
                    onConfirm={() => onDeleteExpense(expense.id)}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
