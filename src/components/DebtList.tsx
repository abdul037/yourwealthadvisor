import { useState } from 'react';
import { Plus, CreditCard, Car, Home, Wallet, GraduationCap, MoreHorizontal, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Debt, DEBT_TYPES, getDebtTypeInfo, calculatePayoffProjection, getMonthsToPayoff } from '@/lib/debtData';
import { Currency } from '@/lib/portfolioData';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { ConfirmDeleteButton } from '@/components/ConfirmDeleteButton';
import { FormError } from '@/components/FormError';
import { localToday } from '@/lib/finance';

interface DebtListProps {
  debts: Debt[];
  onAddDebt: (debt: Omit<Debt, 'id'>) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
  onSelectDebt: (debt: Debt) => void;
  externalDialogOpen?: boolean;
  onExternalDialogOpenChange?: (open: boolean) => void;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  credit_card: CreditCard,
  car_loan: Car,
  mortgage: Home,
  personal_loan: Wallet,
  student_loan: GraduationCap,
  other: MoreHorizontal,
};

export function DebtList({ debts, onAddDebt, onDeleteDebt, onSelectDebt, externalDialogOpen, onExternalDialogOpenChange }: DebtListProps) {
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
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { formatAmount } = useFormattedCurrency();
  const [formData, setFormData] = useState({
    name: '',
    type: 'credit_card' as Debt['type'],
    principal: '',
    currentBalance: '',
    interestRate: '',
    minimumPayment: '',
    monthlyPayment: '',
    lender: '',
    currency: 'AED' as Currency,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const balance = Number(formData.currentBalance);
    if (!(balance > 0)) return setError('Enter how much you still owe, above zero.');
    setError(null);
    setSaving(true);

    try {
      await onAddDebt({
        name: formData.name,
        type: formData.type,
        principal: Number(formData.principal) || balance,
        currentBalance: balance,
        interestRate: Number(formData.interestRate) || 0,
        minimumPayment: Number(formData.minimumPayment) || 0,
        monthlyPayment: Number(formData.monthlyPayment) || 0,
        startDate: localToday(),
        currency: formData.currency,
        lender: formData.lender,
      });
    } catch {
      // The page already shows an error message; keep what was typed.
      return;
    } finally {
      setSaving(false);
    }
    setFormData({
      name: '',
      type: 'credit_card',
      principal: '',
      currentBalance: '',
      interestRate: '',
      minimumPayment: '',
      monthlyPayment: '',
      lender: '',
      currency: 'AED',
    });
    setOpen(false);
  };

  // Sort by interest rate (highest first)
  const sortedDebts = [...debts].sort((a, b) => b.interestRate - a.interestRate);

  return (
    <div className="wealth-card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">Debt Accounts</h3>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2">
              <Plus className="w-4 h-4" />
              Add Debt
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add New Debt</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Debt Name</Label>
                  <Input aria-label="Debt Name" 
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    placeholder="e.g., Car Loan"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select 
                    value={formData.type} 
                    onValueChange={(v) => setFormData({...formData, type: v as Debt['type']})}
                  >
                    <SelectTrigger aria-label="Type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DEBT_TYPES.map(type => (
                        <SelectItem key={type.name} value={type.name}>{type.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Original Amount</Label>
                  <Input aria-label="Original Amount" 
                    type="number"
                    value={formData.principal}
                    onChange={(e) => setFormData({...formData, principal: e.target.value})}
                    placeholder="0"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Current Balance</Label>
                  <Input aria-label="Current Balance" 
                    type="number"
                    value={formData.currentBalance}
                    onChange={(e) => setFormData({...formData, currentBalance: e.target.value})}
                    placeholder="0"
                    required
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Interest Rate (%)</Label>
                  <Input aria-label="Interest Rate (%)" 
                    type="number"
                    step="0.01"
                    value={formData.interestRate}
                    onChange={(e) => setFormData({...formData, interestRate: e.target.value})}
                    placeholder="0.00"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Lender</Label>
                  <Input aria-label="Lender" 
                    value={formData.lender}
                    onChange={(e) => setFormData({...formData, lender: e.target.value})}
                    placeholder="e.g., Emirates NBD"
                    required
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Minimum Payment</Label>
                  <Input aria-label="Minimum Payment" 
                    type="number"
                    value={formData.minimumPayment}
                    onChange={(e) => setFormData({...formData, minimumPayment: e.target.value})}
                    placeholder="0"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Monthly Payment</Label>
                  <Input aria-label="Monthly Payment" 
                    type="number"
                    value={formData.monthlyPayment}
                    onChange={(e) => setFormData({...formData, monthlyPayment: e.target.value})}
                    placeholder="0"
                    required
                  />
                </div>
              </div>
              
              <FormError message={error} />
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? 'Adding...' : 'Add Debt'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      
      <div className="space-y-3 sm:max-h-[500px] sm:overflow-y-auto" tabIndex={0} role="group" aria-label="Your debts">
        {sortedDebts.map(debt => {
          const typeInfo = getDebtTypeInfo(debt.type);
          const Icon = ICON_MAP[debt.type] || MoreHorizontal;
          const paidPercent = ((debt.principal - debt.currentBalance) / debt.principal) * 100;
          const projection = calculatePayoffProjection(debt);
          const monthsLeft = getMonthsToPayoff(projection);
          const isExpanded = expandedId === debt.id;
          
          return (
            <div 
              key={debt.id}
              className="p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div 
                    className="w-10 h-10 shrink-0 rounded-lg flex items-center justify-center mt-1"
                    style={{ backgroundColor: `${typeInfo.color}20` }}
                  >
                    <Icon className="w-5 h-5" style={{ color: typeInfo.color }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="font-medium">{debt.name}</p>
                      {debt.interestRate > 20 && (
                        <span className="whitespace-nowrap px-1.5 py-0.5 text-xs rounded bg-destructive/10 text-destructive">
                          High APR
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{debt.lender}</p>
                  </div>
                </div>
                
                <div className="shrink-0 text-right">
                  <p className="text-sm font-mono font-bold text-destructive sm:text-base">
                    {formatAmount(debt.currentBalance, debt.currency)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {debt.interestRate}% APR
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {monthsLeft} months left
                  </p>
                </div>
              </div>

              <div className="mt-3">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground">Paid off</span>
                  <span className="font-mono">{paidPercent.toFixed(0)}%</span>
                </div>
                <Progress value={paidPercent} className="h-2" indicatorColor="bg-wealth-positive" aria-label={`${debt.name} paid off`} />
              </div>
              
              {/* Expandable details */}
              <button
                onClick={() => setExpandedId(isExpanded ? null : debt.id)}
                aria-expanded={isExpanded}
                className="tap-area w-full mt-3 pt-3 border-t border-border flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {isExpanded ? 'Hide Details' : 'Show Details'}
                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              
              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-border space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <p className="text-muted-foreground">Original</p>
                      <p className="font-mono">{formatAmount(debt.principal, debt.currency)}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Monthly</p>
                      <p className="font-mono">{formatAmount(debt.monthlyPayment, debt.currency)}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Minimum</p>
                      <p className="font-mono">{formatAmount(debt.minimumPayment, debt.currency)}</p>
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1"
                      onClick={() => onSelectDebt(debt)}
                    >
                      View Payoff Plan
                    </Button>
                    <ConfirmDeleteButton
                      itemName={`${debt.name}, ${formatAmount(debt.currentBalance, debt.currency)}`}
                      onConfirm={() => onDeleteDebt(debt.id)}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
