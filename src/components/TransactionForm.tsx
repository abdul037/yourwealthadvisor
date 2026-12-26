import { useId, useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormError } from '@/components/FormError';
import { useTransactions } from '@/hooks/useTransactions';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { EXPENSE_CATEGORIES } from '@/lib/expenseData';
import { ENTRY_CURRENCIES } from '@/lib/currencyUtils';
import { localToday } from '@/lib/finance';
import { cn } from '@/lib/utils';

type EntryType = 'expense' | 'income';

const CATEGORIES: Record<EntryType, string[]> = {
  // The same names as the Expenses page, so an entry counts towards its budget.
  expense: EXPENSE_CATEGORIES.map(c => c.name),
  income: ['Salary', 'Bonus', 'Freelance', 'Rental', 'Investment', 'Other'],
};

interface TransactionFormProps {
  onSuccess?: () => void;
}

/** The plain way to log money in or out: amount, category, done. Needs no AI. */
export function TransactionForm({ onSuccess }: TransactionFormProps) {
  // Home and the + sheet can both show this form, so each needs its own field ids.
  const id = useId();
  const { addTransaction } = useTransactions({ limit: 1 });
  const { markIncomeAdded, markExpenseAdded } = useOnboardingProgress();
  const [type, setType] = useState<EntryType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [currency, setCurrency] = useState<string>('AED');
  const [date, setDate] = useState(localToday);
  const [description, setDescription] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changeType = (next: EntryType) => {
    if (next === type) return;
    setType(next);
    setCategory('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!(value > 0)) return setError('Enter an amount above zero.');
    if (!category) return setError('Choose a category.');
    if (!date) return setError('Choose a date.');
    setError(null);

    try {
      await addTransaction.mutateAsync({
        type,
        amount: value,
        currency,
        category,
        description: description.trim() || null,
        transaction_date: date,
      });
    } catch {
      // The hook already shows an error message; keep what was typed.
      return;
    }

    if (type === 'income') markIncomeAdded();
    else markExpenseAdded();

    setAmount('');
    setCategory('');
    setDescription('');
    setDate(localToday());
    onSuccess?.();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <div role="group" aria-label="Type" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {(['expense', 'income'] as const).map(value => (
          <button
            key={value}
            type="button"
            aria-pressed={type === value}
            onClick={() => changeType(value)}
            className={cn(
              'h-10 rounded-md text-sm font-medium transition-colors',
              type === value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {value === 'expense' ? 'Money out' : 'Money in'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-amount`}>Amount ({currency})</Label>
          <Input
            id={`${id}-amount`}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            className="h-11 font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-category`}>Category</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id={`${id}-category`} className="h-11">
              <SelectValue placeholder="Choose" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES[type].map(name => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {showDetails && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-date`}>Date</Label>
              <Input id={`${id}-date`} type="date" value={date} onChange={e => setDate(e.target.value)} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-currency`}>Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger id={`${id}-currency`} className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ENTRY_CURRENCIES.map(code => (
                    <SelectItem key={code} value={code}>{code}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-note`}>Note (optional)</Label>
            <Input
              id={`${id}-note`}
              placeholder="e.g. Coffee with Sara"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="h-11"
            />
          </div>
        </div>
      )}

      <FormError message={error} />

      <Button type="submit" className="h-11 w-full" disabled={addTransaction.isPending}>
        {addTransaction.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {type === 'expense' ? 'Add expense' : 'Add income'}
      </Button>

      <button
        type="button"
        onClick={() => setShowDetails(v => !v)}
        aria-expanded={showDetails}
        className="flex h-10 w-full items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        {showDetails ? 'Fewer details' : 'Date, currency or note'}
        <ChevronDown className={cn('h-4 w-4 transition-transform', showDetails && 'rotate-180')} />
      </button>
    </form>
  );
}
