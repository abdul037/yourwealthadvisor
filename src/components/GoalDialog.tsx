import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormError } from '@/components/FormError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { SavingsGoal } from '@/hooks/useSavingsGoals';

const KINDS = ['Emergency Fund', 'Vacation', 'Home', 'Car', 'Education', 'Retirement', 'Wedding', 'Investment', 'Other'];

export interface GoalValues {
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  category: string | null;
}

interface GoalDialogProps {
  /** The goal to change; without it the dialog adds one. */
  goal?: SavingsGoal;
  onClose: () => void;
  /** False when it was not saved; what was typed then stays. */
  onSave: (values: GoalValues) => Promise<boolean>;
}

export function GoalDialog({ goal, onClose, onSave }: GoalDialogProps) {
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? String(goal.target_amount) : '');
  const [saved, setSaved] = useState(goal?.current_amount ? String(goal.current_amount) : '');
  const [date, setDate] = useState(goal?.target_date ?? '');
  const [kind, setKind] = useState(goal?.category ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // What an older version saved stays in the list, so that saving doesn't change it.
  const kinds = kind && !KINDS.includes(kind) ? [kind, ...KINDS] : KINDS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Give your goal a name.');
    if (!(Number(target) > 0)) return setError('Enter how much you need.');
    if (Number(saved) < 0) return setError('What you saved can be zero or more.');
    setError(null);
    setSaving(true);
    const done = await onSave({
      name: name.trim(),
      target_amount: Number(target),
      current_amount: Number(saved),
      target_date: date || null,
      category: kind || null,
    });
    setSaving(false);
    if (done) onClose();
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{goal ? `Change ${goal.name}` : 'Add goal'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="goal-name">Name</Label>
            <Input id="goal-name" placeholder="New car, emergency fund" value={name} onChange={e => setName(e.target.value)} maxLength={100} />
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="goal-target">You need (AED)</Label>
              <Input id="goal-target" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={target} onChange={e => setTarget(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="goal-saved">Saved so far</Label>
              <Input id="goal-saved" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={saved} onChange={e => setSaved(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="goal-date">By when? (optional)</Label>
              <Input id="goal-date" type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Kind</Label>
              <Select value={kind} onValueChange={setKind}>
                <SelectTrigger aria-label="Kind"><SelectValue placeholder="Choose one" /></SelectTrigger>
                <SelectContent>
                  {kinds.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : goal ? 'Save changes' : 'Add goal'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
