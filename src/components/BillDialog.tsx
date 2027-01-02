import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormError } from '@/components/FormError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CreateRecurringTransaction, RecurringTransaction } from '@/hooks/useRecurringTransactionsDB';
import { EXPENSE_CATEGORIES } from '@/lib/expenseData';
import { localToday } from '@/lib/finance';

// The same names as the Expenses page, so a bill counts towards its budget.
const CATEGORIES = [...EXPENSE_CATEGORIES.map(c => c.name).filter(name => name !== 'Other'), 'Insurance', 'Other'];

export const FREQUENCIES: { value: RecurringTransaction['frequency']; label: string; short: string }[] = [
  { value: 'daily', label: 'Every day', short: 'Daily' },
  { value: 'weekly', label: 'Every week', short: 'Weekly' },
  { value: 'bi-weekly', label: 'Every 2 weeks', short: 'Every 2 weeks' },
  { value: 'monthly', label: 'Every month', short: 'Monthly' },
  { value: 'quarterly', label: 'Every 3 months', short: 'Every 3 months' },
  { value: 'annual', label: 'Every year', short: 'Yearly' },
];

const REMINDERS = [
  { value: '1', label: '1 day before' },
  { value: '3', label: '3 days before' },
  { value: '7', label: '1 week before' },
];

interface BillDialogProps {
  /** The bill to change; without it the dialog adds one. */
  bill?: RecurringTransaction;
  onClose: () => void;
  /** Resolves to false when it was not saved. */
  onSave: (bill: CreateRecurringTransaction) => Promise<boolean>;
}

export function BillDialog({ bill, onClose, onSave }: BillDialogProps) {
  const [name, setName] = useState(bill?.description ?? '');
  const [amount, setAmount] = useState(bill ? String(bill.amount) : '');
  const [category, setCategory] = useState(bill?.category ?? '');
  const [frequency, setFrequency] = useState<RecurringTransaction['frequency']>(bill?.frequency ?? 'monthly');
  const [due, setDue] = useState(bill?.next_due_date ?? localToday());
  const [reminder, setReminder] = useState(String(bill?.reminder_days_before ?? 3));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // What an older version saved stays in the lists, so that saving doesn't change it.
  const categories = category && !CATEGORIES.includes(category) ? [category, ...CATEGORIES] : CATEGORIES;
  const reminders = REMINDERS.some(r => r.value === reminder)
    ? REMINDERS
    : [{ value: reminder, label: `${reminder} days before` }, ...REMINDERS];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(Number(amount) > 0)) return setError('Enter an amount above zero.');
    if (!due) return setError('Choose when it is due next.');
    if (!category) return setError('Choose a category.');
    setError(null);
    setSaving(true);
    const saved = await onSave({
      type: bill?.type ?? 'expense',
      category,
      description: name.trim(),
      amount: Number(amount),
      frequency,
      next_due_date: due,
      reminder_days_before: Number(reminder),
    });
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{bill ? `Change ${bill.description || bill.category}` : 'Add bill'}</DialogTitle>
          <DialogDescription>
            {bill ? 'This changes the bills still to come.' : 'Anything you pay again and again, like rent or a subscription.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="bill-name">Name</Label>
            <Input id="bill-name" value={name} onChange={e => setName(e.target.value)} placeholder="Rent, Netflix, DEWA" maxLength={100} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="bill-amount">Amount ({bill?.currency ?? 'AED'})</Label>
              <Input
                id="bill-amount"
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
              <Label htmlFor="bill-due">Next due</Label>
              <Input id="bill-due" type="date" value={due} onChange={e => setDue(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger aria-label="Category"><SelectValue placeholder="Select category" /></SelectTrigger>
              <SelectContent>
                {categories.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Repeats</Label>
              <Select value={frequency} onValueChange={value => setFrequency(value as RecurringTransaction['frequency'])}>
                <SelectTrigger aria-label="Repeats"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FREQUENCIES.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Remind me</Label>
              <Select value={reminder} onValueChange={setReminder}>
                <SelectTrigger aria-label="Remind me"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {reminders.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : bill ? 'Save changes' : 'Add bill'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
