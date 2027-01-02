import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormError } from '@/components/FormError';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { ENTRY_CURRENCIES } from '@/lib/currencyUtils';
import { IncomeSource, INCOME_TYPES, NewIncome } from '@/lib/incomeData';

/** Every rhythm an income can have been saved with. */
export const HOW_OFTEN: Record<string, string> = {
  weekly: 'Every week',
  'bi-weekly': 'Every two weeks',
  monthly: 'Every month',
  quarterly: 'Every three months',
  annual: 'Once a year',
  annually: 'Once a year',
  'one-time': 'One time',
};
// Saved by older versions: only offered when that is what the income has.
const RARE = ['annually'];

interface IncomeDialogProps {
  /** The income to change; without it the dialog adds one. */
  income?: NewIncome;
  onClose: () => void;
  partners: { id: string; name: string }[];
  onSave: (income: NewIncome) => Promise<void>;
}

export function IncomeDialog({ income, onClose, partners, onSave }: IncomeDialogProps) {
  const { markIncomeAdded } = useOnboardingProgress();
  const [formData, setFormData] = useState({
    partnerId: income?.partnerId ?? '',
    type: income?.type ?? ('salary' as IncomeSource['type']),
    description: income?.description ?? '',
    amount: income ? String(income.amount) : '',
    currency: income?.currency ?? 'AED',
    frequency: income?.frequency ?? 'monthly',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const severalEarners = partners.length > 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(formData.amount);
    if (!formData.description.trim()) return setError('Give it a name, like "Main salary".');
    if (!(amount > 0)) return setError('Enter an amount above zero.');
    setError(null);
    setSaving(true);

    try {
      await onSave({
        type: formData.type,
        description: formData.description.trim(),
        amount,
        currency: formData.currency,
        frequency: formData.frequency,
        partnerId: severalEarners ? formData.partnerId || partners[0].id : undefined,
      });
    } catch {
      // The page already shows an error message; keep the form open with what was typed.
      return;
    } finally {
      setSaving(false);
    }

    if (!income) markIncomeAdded();
    onClose();
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{income ? 'Change income' : 'Add income'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className={severalEarners ? 'grid grid-cols-2 gap-4' : undefined}>
            {severalEarners && (
              <div className="space-y-2">
                <Label>Whose income?</Label>
                <Select
                  value={formData.partnerId || partners[0].id}
                  onValueChange={(v) => setFormData({...formData, partnerId: v})}
                >
                  <SelectTrigger aria-label="Whose income?">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {partners.map(partner => (
                      <SelectItem key={partner.id} value={partner.id}>{partner.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>Type</Label>
              <Select 
                value={formData.type} 
                onValueChange={(v) => setFormData({...formData, type: v as IncomeSource['type']})}
              >
                <SelectTrigger aria-label="Type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INCOME_TYPES.map(type => (
                    <SelectItem key={type.name} value={type.name}>{type.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="income-name">Name</Label>
            <Input 
              id="income-name"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              placeholder="Main salary"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="income-amount">Amount</Label>
              <Input 
                id="income-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({...formData, amount: e.target.value})}
                placeholder="0"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Currency</Label>
              <Select 
                value={formData.currency} 
                onValueChange={(v) => setFormData({...formData, currency: v})}
              >
                <SelectTrigger aria-label="Currency">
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
            <Label>How often</Label>
            <Select 
              value={formData.frequency} 
              onValueChange={(v) => setFormData({...formData, frequency: v})}
            >
              <SelectTrigger aria-label="How often">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(HOW_OFTEN)
                  .filter(([value]) => !RARE.includes(value) || value === formData.frequency)
                  .map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : income ? 'Save changes' : 'Add income'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
