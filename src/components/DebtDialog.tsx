import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormError } from '@/components/FormError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Debt, DEBT_TYPES } from '@/lib/debtData';

export type DebtValues = Pick<Debt, 'name' | 'type' | 'principal' | 'currentBalance' | 'interestRate' | 'monthlyPayment' | 'lender'>;

interface DebtDialogProps {
  /** The debt to change; without it the dialog adds one. */
  debt?: Debt;
  onClose: () => void;
  onSave: (debt: DebtValues) => Promise<void>;
}

const text = (value: number | undefined) => (value ? String(value) : '');

export function DebtDialog({ debt, onClose, onSave }: DebtDialogProps) {
  const [form, setForm] = useState({
    name: debt?.name ?? '',
    type: debt?.type ?? ('credit_card' as Debt['type']),
    balance: text(debt?.currentBalance),
    principal: text(debt?.principal),
    interest: text(debt?.interestRate),
    payment: text(debt?.monthlyPayment),
    lender: debt?.lender ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const currency = debt?.currency ?? 'AED';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const balance = Number(form.balance);
    if (!form.name.trim()) return setError('Give it a name.');
    if (form.balance === '' || !(debt ? balance >= 0 : balance > 0)) return setError('Enter how much you still owe, above zero.');
    if (!(Number(form.payment) > 0)) return setError('Enter what you pay each month, so we can tell when you are done.');
    if (Number(form.interest) < 0 || Number(form.interest) > 100) return setError('The interest should be between 0 and 100.');
    setError(null);
    setSaving(true);
    try {
      await onSave({
        name: form.name.trim(),
        type: form.type,
        currentBalance: balance,
        principal: Math.max(Number(form.principal) || 0, balance),
        interestRate: Number(form.interest) || 0,
        monthlyPayment: Number(form.payment),
        lender: form.lender.trim(),
      });
      onClose();
    } catch {
      // The page already shows an error message; keep the form open with what was typed.
      setSaving(false);
    }
  };

  const number = (id: string, label: string, field: 'balance' | 'principal' | 'interest' | 'payment') => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min="0"
        step="0.01"
        placeholder="0"
        value={form[field]}
        onChange={e => setForm({ ...form, [field]: e.target.value })}
      />
    </div>
  );

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{debt ? `Change ${debt.name}` : 'Add debt'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="debt-name">Name</Label>
              <Input id="debt-name" placeholder="Car loan" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Kind</Label>
              <Select value={form.type} onValueChange={value => setForm({ ...form, type: value as Debt['type'] })}>
                <SelectTrigger aria-label="Kind"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DEBT_TYPES.map(type => <SelectItem key={type.name} value={type.name}>{type.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            {number('debt-balance', `You still owe (${currency})`, 'balance')}
            {number('debt-payment', 'You pay a month', 'payment')}
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            {number('debt-interest', 'Interest a year (%)', 'interest')}
            {number('debt-principal', 'Borrowed (optional)', 'principal')}
          </div>
          <div className="space-y-2">
            <Label htmlFor="debt-lender">Bank or lender (optional)</Label>
            <Input id="debt-lender" placeholder="Emirates NBD" value={form.lender} onChange={e => setForm({ ...form, lender: e.target.value })} />
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : debt ? 'Save changes' : 'Add debt'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
