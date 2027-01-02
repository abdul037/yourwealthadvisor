import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { RowMenu } from '@/components/RowMenu';
import { SavingsGoal } from '@/hooks/useSavingsGoals';
import { localDay } from '@/lib/finance';

interface SavingsGoalCardProps {
  goal: SavingsGoal;
  onEdit: () => void;
  onDelete: (id: string) => void;
  onAddFunds: (id: string, amount: number) => void;
}

const DAY = 24 * 60 * 60 * 1000;

export function SavingsGoalCard({ goal, onEdit, onDelete, onAddFunds }: SavingsGoalCardProps) {
  const { formatAmount } = useFormattedCurrency();
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState('');

  const progress = goal.target_amount > 0 ? Math.min((goal.current_amount / goal.target_amount) * 100, 100) : 0;
  const remaining = Math.max(goal.target_amount - goal.current_amount, 0);
  const due = goal.target_date ? localDay(goal.target_date) : null;
  const daysLeft = due ? Math.ceil((due.getTime() - Date.now()) / DAY) : 0;
  const dueLabel = due?.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!(value > 0)) return;
    onAddFunds(goal.id, value);
    setAmount('');
    setAdding(false);
  };

  // What to do about it, in one sentence.
  let plan = `${formatAmount(remaining)} to go`;
  if (goal.is_achieved) {
    plan = goal.achieved_date
      ? `Reached in ${localDay(goal.achieved_date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`
      : 'Reached';
  } else if (due && daysLeft > 0) {
    plan = `${formatAmount(Math.ceil(remaining / Math.max(daysLeft / 30, 1)))} a month gets you there by ${dueLabel}`;
  } else if (due) {
    plan = `${formatAmount(remaining)} to go, planned for ${dueLabel}`;
  }

  return (
    <section aria-label={goal.name} className="wealth-card flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 break-words text-base font-semibold">
            {goal.is_achieved && <Check className="h-4 w-4 shrink-0 text-wealth-positive" aria-hidden="true" />}
            {goal.name}
          </h3>
          <p className="text-xs text-muted-foreground">
            {[goal.category, goal.priority === 'high' && !goal.is_achieved && 'High priority'].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="-mt-2">
          <RowMenu name={goal.name} onEdit={onEdit} onDelete={() => onDelete(goal.id)} />
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <p>
          <span className="font-semibold tabular-nums">{formatAmount(goal.current_amount)}</span>
          <span className="text-muted-foreground"> of {formatAmount(goal.target_amount)}</span>
        </p>
        <p className="font-semibold tabular-nums">{Math.floor(progress)}%</p>
      </div>
      <Progress value={progress} className="mt-2 h-2" aria-label={`${goal.name} progress`} />
      <p className="mt-2 text-xs text-muted-foreground">{plan}</p>

      {!goal.is_achieved && (
        <div className="mt-auto pt-4">
          <Button variant="secondary" size="sm" onClick={() => setAdding(true)} aria-label={`Add money to ${goal.name}`} className="w-full gap-1.5">
            <Plus className="h-4 w-4" />
            Add money
          </Button>
        </div>
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add money to {goal.name}</DialogTitle>
            <DialogDescription>{formatAmount(remaining)} to go.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`add-to-${goal.id}`}>Amount (AED)</Label>
              <Input
                id={`add-to-${goal.id}`}
                type="number"
                inputMode="decimal"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0"
                min="0"
                step="0.01"
                required
              />
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setAmount(String(remaining))}>
                All that's left
              </Button>
              <Button type="submit" className="flex-1">Add money</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
