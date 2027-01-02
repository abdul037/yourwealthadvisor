import { useState } from 'react';
import { Expense, EXPENSE_CATEGORIES } from '@/lib/expenseData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormError } from '@/components/FormError';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { localToday } from '@/lib/finance';

interface ExpenseDialogProps {
  /** The expense to change; without it the dialog adds one. */
  expense?: Expense;
  onClose: () => void;
  onSave: (expense: Omit<Expense, 'id'>) => Promise<void>;
}

export function ExpenseDialog({ expense, onClose, onSave }: ExpenseDialogProps) {
  const [category, setCategory] = useState(expense?.category ?? '');
  const [description, setDescription] = useState(expense?.description ?? '');
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [date, setDate] = useState(expense?.date ?? localToday());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { markExpenseAdded } = useOnboardingProgress();

  // A category from an import or an older version stays in the list, so that saving doesn't change it.
  const names = EXPENSE_CATEGORIES.map(cat => cat.name);
  const categories = category && !names.includes(category) ? [category, ...names] : names;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!(value > 0)) return setError('Enter an amount above zero.');
    if (!date) return setError('Choose a date.');
    if (!category) return setError('Choose a category.');
    setError(null);
    setSaving(true);
    
    try {
      await onSave({
        category,
        description,
        amount: value,
        currency: expense?.currency ?? 'AED',
        date,
      });
    } catch {
      // The page already shows an error message; keep the form open with what was typed.
      return;
    } finally {
      setSaving(false);
    }
    
    if (!expense) markExpenseAdded();
    onClose();
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{expense ? 'Change expense' : 'Add expense'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="expense-amount">Amount ({expense?.currency ?? 'AED'})</Label>
              <Input
                id="expense-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0"
                value={amount}
                onChange={e => setAmount(e.target.value)}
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
                {categories.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Input aria-label="Description"
              placeholder="Lunch, petrol, a gift"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : expense ? 'Save changes' : 'Add expense'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
