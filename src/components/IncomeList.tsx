import { useState } from 'react';
import { Plus, Briefcase, Gift, Laptop, TrendingUp, Home, MoreHorizontal, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { IncomeSource, INCOME_TYPES } from '@/lib/incomeData';
import { ENTRY_CURRENCIES } from '@/lib/currencyUtils';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmDeleteButton } from '@/components/ConfirmDeleteButton';
import { FormError } from '@/components/FormError';

export interface NewIncome {
  type: IncomeSource['type'];
  description: string;
  amount: number;
  currency: string;
  frequency: string;
  /** Only when there are several earners to choose from */
  partnerId?: string;
}

interface IncomeListProps {
  incomeSources: IncomeSource[];
  partners: { id: string; name: string }[];
  onAddIncome: (income: NewIncome) => Promise<void>;
  onDeleteIncome: (id: string) => Promise<void>;
  externalDialogOpen?: boolean;
  onExternalDialogOpenChange?: (open: boolean) => void;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  salary: Briefcase,
  bonus: Gift,
  freelance: Laptop,
  investment: TrendingUp,
  rental: Home,
  other: MoreHorizontal,
};

export function IncomeList({ incomeSources, partners, onAddIncome, onDeleteIncome, externalDialogOpen, onExternalDialogOpenChange }: IncomeListProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const { markIncomeAdded } = useOnboardingProgress();
  
  // Use external control if provided, otherwise use internal state
  const open = externalDialogOpen !== undefined ? externalDialogOpen : internalOpen;
  const setOpen = (value: boolean) => {
    if (onExternalDialogOpenChange) {
      onExternalDialogOpenChange(value);
    } else {
      setInternalOpen(value);
    }
  };
  const { formatAmount } = useFormattedCurrency();
  const [formData, setFormData] = useState({
    partnerId: '',
    type: 'salary' as IncomeSource['type'],
    description: '',
    amount: '',
    currency: 'AED',
    frequency: 'monthly',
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
      await onAddIncome({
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

    // Track onboarding progress
    markIncomeAdded();

    setFormData({
      partnerId: '',
      type: 'salary',
      description: '',
      amount: '',
      currency: 'AED',
      frequency: 'monthly',
    });
    setOpen(false);
  };

  // Sort by date, newest first
  const sortedIncome = [...incomeSources].sort((a, b) => 
    new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  const recentIncome = sortedIncome.slice(0, 10);

  return (
    <div className="wealth-card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">Recent Income</h3>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2">
              <Plus className="w-4 h-4" />
              Add Income
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Income</DialogTitle>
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
                  placeholder="e.g., Monthly Salary"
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
                <Label>Frequency</Label>
                <Select 
                  value={formData.frequency} 
                  onValueChange={(v) => setFormData({...formData, frequency: v})}
                >
                  <SelectTrigger aria-label="Frequency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Every month</SelectItem>
                    <SelectItem value="quarterly">Every three months</SelectItem>
                    <SelectItem value="annual">Once a year</SelectItem>
                    <SelectItem value="one-time">One time only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <FormError message={error} />
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? 'Adding...' : 'Add Income'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      
      <div className="space-y-3 sm:max-h-[400px] sm:overflow-y-auto">
        {recentIncome.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No income sources yet"
            description="Add your salary, freelance income, or other earnings to start tracking"
            actionLabel="Add Income"
            onAction={() => setOpen(true)}
            variant="inline"
          />
        ) : (
          recentIncome.map(income => {
            const Icon = ICON_MAP[income.type] || MoreHorizontal;
            const typeInfo = INCOME_TYPES.find(t => t.name === income.type);
            
            return (
              <div 
                key={income.id}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <div className="flex min-w-0 flex-1 basis-48 items-center gap-3">
                  <div 
                    className="w-10 h-10 shrink-0 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: `${typeInfo?.color}20` }}
                  >
                    <Icon className="w-5 h-5" style={{ color: typeInfo?.color }} />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{income.description}</p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      {income.earner && (
                        <>
                          <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary">{income.earner}</span>
                          <span>•</span>
                        </>
                      )}
                      <span>{new Date(income.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      <span>•</span>
                      <span className="capitalize">{income.frequency}</span>
                    </div>
                  </div>
                </div>
                <div className="ml-auto flex items-center gap-1">
                  <span className="text-sm font-mono font-medium text-wealth-positive sm:text-base">
                    +{formatAmount(income.amount, income.currency)}
                  </span>
                  <ConfirmDeleteButton
                    itemName={`${income.description}, ${formatAmount(income.amount, income.currency)}`}
                    onConfirm={() => onDeleteIncome(income.id)}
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
