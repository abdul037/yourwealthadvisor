import { useId, useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormError } from '@/components/FormError';
import { useTransactions } from '@/hooks/useTransactions';
import { ParsedTransaction } from '@/hooks/useTransactionParser';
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

// What a sentence can be understood as, and the income category it belongs to here.
const SAME_AS: Record<string, string> = { Dividend: 'Investment', 'Side Business': 'Freelance' };

const known = (type: EntryType, category: string) => {
  const wanted = (SAME_AS[category] ?? category).toLowerCase();
  return CATEGORIES[type].find(name => name.toLowerCase() === wanted) ?? 'Other';
};

interface TransactionFormProps {
  type: EntryType;
  /** Values to begin with, from a sentence that was understood */
  start?: ParsedTransaction;
  onSuccess?: () => void;
}

/** The plain way to log money in or out: amount, category, done. Needs no AI. */
export function TransactionForm({ type, start, onSuccess }: TransactionFormProps) {
  // Home and the + sheet can both show this form, so each needs its own field ids.
  const id = useId();
  const { addTransaction } = useTransactions({ limit: 1 });
  const { markIncomeAdded, markExpenseAdded } = useOnboardingProgress();
  const [amount, setAmount] = useState(start ? String(start.amount) : '');
  const [chosen, setCategory] = useState(start ? known(type, start.category) : '');
  // Money in and money out have their own categories.
  const category = CATEGORIES[type].includes(chosen) ? chosen : '';
  const [currency, setCurrency] = useState<string>(start?.currency ?? 'AED');
  const [date, setDate] = useState(start?.date || localToday());
  const [description, setDescription] = useState(start?.description ?? '');
  const [showDetails, setShowDetails] = useState(Boolean(start));
  const [error, setError] = useState<string | null>(null);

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
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor={`${id}-amount`}>Amount ({currency})</Label>
          <Input
            id={`${id}-amount`}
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
          <Label htmlFor={`${id}-category`}>Category</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id={`${id}-category`}>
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
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor={`${id}-date`}>Date</Label>
              <Input id={`${id}-date`} type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${id}-currency`}>Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger id={`${id}-currency`}>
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
          <div className="space-y-2">
            <Label htmlFor={`${id}-note`}>Note (optional)</Label>
            <Input
              id={`${id}-note`}
              placeholder="Coffee with Sara"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>
        </div>
      )}

      <FormError message={error} />

      <Button type="submit" className="w-full" disabled={addTransaction.isPending}>
        {addTransaction.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {type === 'expense' ? 'Add expense' : 'Add income'}
      </Button>

      <button
        type="button"
        onClick={() => setShowDetails(v => !v)}
        aria-expanded={showDetails}
        className="tap-height -my-1 flex h-9 w-full items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        {showDetails ? 'Fewer details' : 'Date, currency or note'}
        <ChevronDown className={cn('h-4 w-4 transition-transform', showDetails && 'rotate-180')} />
      </button>
    </form>
  );
}
