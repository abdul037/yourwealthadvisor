import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormError } from '@/components/FormError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { NewPayment } from '@/hooks/useSplitGroups';
import { localToday } from '@/lib/finance';
import type { SplitMember } from '@/lib/split';

interface SplitPaymentDialogProps {
  members: SplitMember[];
  me?: SplitMember;
  currency: string;
  /** What to start with: a payment to change, or a debt to pay off */
  start: Partial<NewPayment>;
  isEdit?: boolean;
  onClose: () => void;
  /** Throws when it was not saved; what was typed then stays. */
  onSave: (payment: NewPayment) => Promise<void>;
}

export function SplitPaymentDialog({ members, me, currency, start, isEdit, onClose, onSave }: SplitPaymentDialogProps) {
  const [from, setFrom] = useState(start.from ?? '');
  const [to, setTo] = useState(start.to ?? '');
  const [amount, setAmount] = useState(start.amount ? String(start.amount) : '');
  const [date, setDate] = useState(start.date ?? localToday());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!from || !to) return setError('Choose who paid and who got the money.');
    if (from === to) return setError('Choose two different people.');
    if (!(Number(amount) > 0)) return setError('Enter an amount above zero.');
    if (!date) return setError('Choose a date.');
    setError(null);
    setSaving(true);
    try {
      await onSave({ from, to, amount: Number(amount), date });
      onClose();
    } catch {
      setSaving(false); // the message is already on screen
    }
  };

  const person = (label: string, value: string, onChange: (id: string) => void) => (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label}><SelectValue placeholder="Choose" /></SelectTrigger>
        <SelectContent>
          {members.map(member => (
            <SelectItem key={member.id} value={member.id}>{member.id === me?.id ? 'You' : member.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Change payment' : 'Paid back'}</DialogTitle>
          <DialogDescription>
            {from && from === me?.id ? 'This is also added to your expenses.' : 'Money that went from one person to another.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 items-end gap-4">
            {person('Who paid?', from, setFrom)}
            {person('Who got it?', to, setTo)}
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="payment-amount">Amount ({currency})</Label>
              <Input id="payment-amount" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={amount} onChange={e => setAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-date">Date</Label>
              <Input id="payment-date" type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Save payment'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
