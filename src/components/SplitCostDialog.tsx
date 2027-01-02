import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceBar } from '@/components/ChoiceBar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormError } from '@/components/FormError';
import { InOwnWords } from '@/components/InOwnWords';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSplitExpenseParser } from '@/hooks/useSplitExpenseParser';
import { costDate, type NewCost } from '@/hooks/useSplitGroups';
import { localToday } from '@/lib/finance';
import { equalParts, moneyIn, payersOf, percentParts, type SplitCost, type SplitMember, type SplitWay } from '@/lib/split';
import { cn } from '@/lib/utils';

const WAYS: { value: SplitWay; label: string }[] = [
  { value: 'equal', label: 'Equally' },
  { value: 'custom', label: 'Amounts' },
  { value: 'percentage', label: 'Percent' },
];

const SEVERAL = 'several';

type Typed = Record<string, string>;

const typedFrom = (rows: { member_id: string; amount: number | null }[]): Typed =>
  Object.fromEntries(rows.map(row => [row.member_id, row.amount ? String(row.amount) : '']));

const sumOf = (typed: Typed) => Object.values(typed).reduce((sum, value) => sum + (Number(value) || 0), 0);

interface SplitCostDialogProps {
  members: SplitMember[];
  me?: SplitMember;
  currency: string;
  /** The cost to change; without it the dialog adds one. */
  cost?: SplitCost;
  onClose: () => void;
  /** Throws when it was not saved; what was typed then stays. */
  onSave: (cost: NewCost) => Promise<void>;
}

export function SplitCostDialog({ members, me, currency, cost, onClose, onSave }: SplitCostDialogProps) {
  const payers = cost ? payersOf(cost) : [];
  const [description, setDescription] = useState(cost?.description ?? '');
  const [amount, setAmount] = useState(cost ? String(cost.amount) : '');
  const [date, setDate] = useState(cost ? costDate(cost) : localToday());
  const [payer, setPayer] = useState(payers.length > 1 ? SEVERAL : payers[0]?.member_id ?? me?.id ?? '');
  const [paid, setPaid] = useState<Typed>(typedFrom(payers));
  const [way, setWay] = useState<SplitWay>(cost?.split_type ?? 'equal');
  // Everyone takes part in a new cost. In an older one, those who did then.
  const [sharing, setSharing] = useState<string[]>(
    cost ? cost.splits.filter(row => Number(row.amount) > 0).map(row => row.member_id) : members.map(member => member.id),
  );
  const [amounts, setAmounts] = useState<Typed>(typedFrom(cost?.splits ?? []));
  const [percents, setPercents] = useState<Typed>(
    typedFrom((cost?.splits ?? []).map(row => ({ member_id: row.member_id, amount: row.percentage }))),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const parser = useSplitExpenseParser(members.map(member => member.name), currency, me?.name);

  const total = Number(amount) || 0;
  const nameOf = (member: SplitMember) => (member.id === me?.id ? 'You' : member.name);
  const isRight = (sum: number, goal: number) => Math.abs(sum - goal) < 0.005;

  /** What still has to be given to someone, or is too much. */
  const gap = (sum: number, goal: number, show: (value: number) => string) =>
    isRight(sum, goal) ? 'Adds up.' : sum < goal ? `${show(goal - sum)} still to go.` : `${show(sum - goal)} too much.`;

  const fillFromWords = async (text: string) => {
    const found = await parser.parse(text);
    if (!found) return false;
    setDescription(found.description);
    setAmount(String(found.amount));
    if (found.date) setDate(found.date);
    const who = members.find(member => member.name.toLowerCase() === found.paid_by?.toLowerCase());
    if (who) setPayer(who.id);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return setError('Say what it was for.');
    if (!(total > 0)) return setError('Enter an amount above zero.');
    if (!date) return setError('Choose a date.');
    if (!payer) return setError('Choose who paid.');
    if (payer === SEVERAL && !isRight(sumOf(paid), total)) return setError('What each person paid has to add up to the amount.');
    if (way === 'equal' && sharing.length === 0) return setError('Choose who shares it.');
    if (way === 'custom' && !isRight(sumOf(amounts), total)) return setError('The amounts have to add up to the total.');
    if (way === 'percentage' && !isRight(sumOf(percents), 100)) return setError('The percentages have to add up to 100.');

    const inOrder = (typed: Typed) => members.map(member => ({ member_id: member.id, amount: Number(typed[member.id]) || 0 }));
    const shares = () => {
      if (way === 'equal') {
        const ids = members.filter(member => sharing.includes(member.id)).map(member => member.id);
        const parts = equalParts(total, ids.length);
        return ids.map((member_id, i) => ({ member_id, amount: parts[i] }));
      }
      if (way === 'custom') return inOrder(amounts).filter(row => row.amount > 0);
      const rows = inOrder(percents).filter(row => row.amount > 0);
      const parts = percentParts(total, rows.map(row => row.amount));
      return rows.map((row, i) => ({ member_id: row.member_id, amount: parts[i], percentage: row.amount }));
    };

    setError(null);
    setSaving(true);
    try {
      await onSave({
        description: description.trim(),
        amount: total,
        date,
        way,
        payers: payer === SEVERAL ? inOrder(paid).filter(row => row.amount > 0) : [{ member_id: payer, amount: total }],
        shares: shares(),
      });
      onClose();
    } catch {
      setSaving(false); // the message is already on screen
    }
  };

  const perPerson = (what: string, unit: string, typed: Typed, onChange: (typed: Typed) => void) => (
    <ul className="space-y-2">
      {members.map(member => (
        <li key={member.id} className="flex items-center gap-3">
          <span className="min-w-0 flex-1 truncate text-sm">{nameOf(member)}</span>
          <Input
            aria-label={`${what}: ${nameOf(member)}`}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="0"
            value={typed[member.id] ?? ''}
            onChange={e => onChange({ ...typed, [member.id]: e.target.value })}
            className="w-28 text-right"
          />
          <span className="w-8 text-xs text-muted-foreground">{unit}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{cost ? `Change ${cost.description}` : 'Add cost'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="cost-what">What was it for?</Label>
            <Input id="cost-what" placeholder="Dinner, taxi, hotel" value={description} onChange={e => setDescription(e.target.value)} maxLength={100} />
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="cost-amount">Amount ({currency})</Label>
              <Input id="cost-amount" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={amount} onChange={e => setAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cost-date">Date</Label>
              <Input id="cost-date" type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Who paid?</Label>
            <Select value={payer} onValueChange={setPayer}>
              <SelectTrigger aria-label="Who paid?"><SelectValue placeholder="Choose" /></SelectTrigger>
              <SelectContent>
                {members.map(member => <SelectItem key={member.id} value={member.id}>{nameOf(member)}</SelectItem>)}
                {members.length > 1 && <SelectItem value={SEVERAL}>More than one person</SelectItem>}
              </SelectContent>
            </Select>
            {payer === SEVERAL && (
              <div className="space-y-2 pt-1">
                {perPerson('Paid by', currency, paid, setPaid)}
                <p className="text-xs text-muted-foreground">{gap(sumOf(paid), total, value => moneyIn(currency, value))}</p>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium">How is it shared?</p>
            <ChoiceBar<SplitWay> label="How is it shared?" options={WAYS} value={way} onChange={setWay} />
            {way === 'equal' && (
              <>
                <div className="flex flex-wrap gap-2">
                  {members.map(member => {
                    const isOn = sharing.includes(member.id);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        aria-pressed={isOn}
                        onClick={() => setSharing(isOn ? sharing.filter(id => id !== member.id) : [...sharing, member.id])}
                        className={cn(
                          'tap-area flex h-9 max-w-full items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isOn ? 'border-primary/40 bg-primary/10 font-medium text-foreground' : 'border-border text-muted-foreground',
                        )}
                      >
                        {isOn && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                        <span className="truncate">{nameOf(member)}</span>
                      </button>
                    );
                  })}
                </div>
                {total > 0 && sharing.length > 0 && (
                  <p className="text-xs text-muted-foreground">{moneyIn(currency, equalParts(total, sharing.length)[0])} each. Tap a name to leave someone out.</p>
                )}
              </>
            )}
            {way === 'custom' && (
              <>
                {perPerson('Share of', currency, amounts, setAmounts)}
                <p className="text-xs text-muted-foreground">{gap(sumOf(amounts), total, value => moneyIn(currency, value))}</p>
              </>
            )}
            {way === 'percentage' && (
              <>
                {perPerson('Percent for', '%', percents, setPercents)}
                <p className="text-xs text-muted-foreground">{gap(sumOf(percents), 100, value => `${Math.round(value * 100) / 100}%`)}</p>
              </>
            )}
          </div>

          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : cost ? 'Save changes' : 'Add cost'}
          </Button>
        </form>
        {!cost && (
          <InOwnWords example="Sara paid 300 for dinner" isLoading={parser.isLoading} error={parser.error} onSubmit={fillFromWords} />
        )}
      </DialogContent>
    </Dialog>
  );
}
