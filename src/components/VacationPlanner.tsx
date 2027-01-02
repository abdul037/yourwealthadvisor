import { useState } from 'react';
import { differenceInCalendarDays, differenceInMonths, format, isSameMonth, isSameYear, parseISO } from 'date-fns';
import { Camera, Car, Hotel, MapPin, Plane, Plus, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDeleteButton } from '@/components/ConfirmDeleteButton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/EmptyState';
import { FormError } from '@/components/FormError';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RowMenu } from '@/components/RowMenu';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import type { useVacationPlans, Vacation, VacationExpense } from '@/hooks/useVacationPlans';

const COSTS: Record<VacationExpense['category'], { label: string; icon: typeof Plane }> = {
  flights: { label: 'Flights', icon: Plane },
  accommodation: { label: 'Hotel', icon: Hotel },
  food: { label: 'Food', icon: Utensils },
  activities: { label: 'Activities', icon: Camera },
  transport: { label: 'Transport', icon: Car },
  other: { label: 'Other', icon: MapPin },
};

interface VacationPlannerProps {
  plans: ReturnType<typeof useVacationPlans>;
  adding: boolean;
  onAddingChange: (adding: boolean) => void;
}

/** "12-20 Mar 2027", "28 Mar - 4 Apr 2027" or one day */
const tripDates = (trip: Vacation) => {
  const start = parseISO(trip.startDate);
  if (!trip.endDate || trip.endDate === trip.startDate) return format(start, 'd MMM yyyy');
  const end = parseISO(trip.endDate);
  const from = isSameMonth(start, end) ? format(start, 'd') : format(start, isSameYear(start, end) ? 'd MMM' : 'd MMM yyyy');
  return `${from} – ${format(end, 'd MMM yyyy')}`;
};

const daysUntil = (trip: Vacation) => differenceInCalendarDays(parseISO(trip.startDate), new Date());

const countdown = (trip: Vacation) => {
  const days = daysUntil(trip);
  if (days > 60) return `in ${Math.round(days / 30.4)} months`;
  if (days > 1) return `in ${days} days`;
  if (days === 1) return 'tomorrow';
  if (days === 0) return 'today';
  return differenceInCalendarDays(parseISO(trip.endDate || trip.startDate), new Date()) >= 0 ? 'now' : 'over';
};

/** Trips to save for: what is in the pot, what is still needed and what it will cost. */
export function VacationPlanner({ plans, adding, onAddingChange }: VacationPlannerProps) {
  const { vacations, changeVacations, isSaving } = plans;
  const changeTrip = (id: string, change: (trip: Vacation) => Vacation) =>
    changeVacations(trips => trips.map(trip => (trip.id === id ? change(trip) : trip)));

  return (
    <>
      {vacations.length === 0 ? (
        <EmptyState
          icon={Plane}
          title="Plan your next trip"
          description="Set a budget and a date, and see how much to put aside each month to get there."
          actionLabel="Add a trip"
          onAction={() => onAddingChange(true)}
        />
      ) : (
        <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
          {[...vacations].sort((a, b) => a.startDate.localeCompare(b.startDate)).map(trip => (
            <TripCard
              key={trip.id}
              trip={trip}
              saving={isSaving}
              onChange={change => changeTrip(trip.id, change)}
              onDelete={async () => { await changeVacations(trips => trips.filter(other => other.id !== trip.id)); }}
            />
          ))}
        </div>
      )}
      {adding && (
        <TripDialog
          saving={isSaving}
          onClose={() => onAddingChange(false)}
          onAdd={trip => changeVacations(trips => [...trips, trip])}
        />
      )}
    </>
  );
}

interface TripCardProps {
  trip: Vacation;
  saving: boolean;
  onChange: (change: (trip: Vacation) => Vacation) => Promise<boolean>;
  onDelete: () => Promise<void>;
}

function TripCard({ trip, saving, onChange, onDelete }: TripCardProps) {
  const { formatAmount } = useFormattedCurrency();
  const [open, setOpen] = useState<'money' | 'cost' | 'edit' | null>(null);

  const saved = trip.savedAmount || 0;
  const missing = Math.max(trip.targetBudget - saved, 0);
  const progress = trip.targetBudget > 0 ? Math.min((saved / trip.targetBudget) * 100, 100) : 0;
  const costs = trip.expenses.reduce((sum, cost) => sum + cost.estimatedCost, 0);
  const left = trip.targetBudget - costs;
  const months = differenceInMonths(parseISO(trip.startDate), new Date());

  let plan = `${formatAmount(missing)} to go`;
  if (missing === 0) plan = 'You have the whole budget ready.';
  else if (months >= 1) plan = `${formatAmount(Math.ceil(missing / months))} a month gets you there in time`;

  return (
    <section aria-label={`Trip: ${trip.destination}`} className="wealth-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="break-words text-base font-semibold">{trip.destination}</h2>
          <p className="text-xs text-muted-foreground">{tripDates(trip)} · {countdown(trip)}</p>
        </div>
        <div className="-mt-2">
          <RowMenu
            name={trip.destination}
            onEdit={() => setOpen('edit')}
            onDelete={onDelete}
            deleteNote="The trip and its costs are deleted. You can't undo this."
          />
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <p>
          <span className="font-semibold tabular-nums">{formatAmount(saved)}</span>
          <span className="text-muted-foreground"> saved of {formatAmount(trip.targetBudget)}</span>
        </p>
        <p className="font-semibold tabular-nums">{Math.floor(progress)}%</p>
      </div>
      <Progress value={progress} className="mt-2 h-2" aria-label={`Saved for ${trip.destination}`} />
      <p className="mt-2 text-xs text-muted-foreground">{plan}</p>

      {trip.expenses.length > 0 && (
        <div className="mt-4 border-t border-border/60 pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <h3 className="font-semibold">What it will cost</h3>
            <p className="font-semibold tabular-nums">{formatAmount(costs)}</p>
          </div>
          <p className={left < 0 ? 'text-xs font-medium text-wealth-negative' : 'text-xs text-muted-foreground'}>
            {left < 0 ? `${formatAmount(-left)} over your budget` : `${formatAmount(left)} of the budget is still free`}
          </p>
          <ul className="mt-1 divide-y divide-border/60">
            {trip.expenses.map(cost => {
              const { label, icon: Icon } = COSTS[cost.category] ?? COSTS.other;
              return (
                <li key={cost.id} className="flex items-center gap-3 py-2">
                  <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 break-words text-sm font-medium">{cost.description || label}</p>
                    {cost.description && <p className="text-xs text-muted-foreground">{label}</p>}
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">{formatAmount(cost.estimatedCost)}</p>
                  <div className="-mr-2">
                    <ConfirmDeleteButton
                      itemName={`${cost.description || label}, ${formatAmount(cost.estimatedCost)}`}
                      onConfirm={async () => {
                        await onChange(t => ({ ...t, expenses: t.expenses.filter(other => other.id !== cost.id) }));
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-4 flex gap-2">
        {missing > 0 && (
          <Button variant="secondary" size="sm" className="flex-1 gap-1.5" onClick={() => setOpen('money')} aria-label={`Add money to ${trip.destination}`}>
            <Plus className="h-4 w-4" />Add money
          </Button>
        )}
        <Button variant="secondary" size="sm" className="flex-1 gap-1.5" onClick={() => setOpen('cost')} aria-label={`Add a cost to ${trip.destination}`}>
          <Plus className="h-4 w-4" />Add a cost
        </Button>
      </div>

      {open === 'money' && (
        <AddMoneyDialog
          title={`Add money to ${trip.destination}`}
          missing={missing}
          saving={saving}
          onClose={() => setOpen(null)}
          onAdd={amount => onChange(t => ({ ...t, savedAmount: (t.savedAmount || 0) + amount }))}
        />
      )}
      {open === 'cost' && (
        <AddCostDialog
          destination={trip.destination}
          saving={saving}
          onClose={() => setOpen(null)}
          onAdd={cost => onChange(t => ({ ...t, expenses: [...t.expenses, cost] }))}
        />
      )}
      {open === 'edit' && (
        <TripDialog trip={trip} saving={saving} onClose={() => setOpen(null)} onAdd={changed => onChange(() => changed)} />
      )}
    </section>
  );
}

interface DialogProps<T> {
  saving: boolean;
  onClose: () => void;
  /** Resolves to false when it was not saved; the person has been told why. */
  onAdd: (value: T) => Promise<boolean>;
}

const closeWhenDone = (onClose: () => void) => (open: boolean) => { if (!open) onClose(); };

function AddMoneyDialog({ title, missing, saving, onClose, onAdd }: DialogProps<number> & { title: string; missing: number }) {
  const { formatAmount } = useFormattedCurrency();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(Number(amount) > 0)) return setError('Enter an amount above zero.');
    if (await onAdd(Number(amount))) onClose();
  };

  return (
    <Dialog open onOpenChange={closeWhenDone(onClose)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{formatAmount(missing)} to go.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="trip-money">Amount (AED)</Label>
            <Input id="trip-money" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={amount} onChange={e => setAmount(e.target.value)} />
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>{saving ? 'Saving...' : 'Add money'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AddCostDialog({ destination, saving, onClose, onAdd }: DialogProps<VacationExpense> & { destination: string }) {
  const [category, setCategory] = useState<VacationExpense['category']>('flights');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(Number(amount) > 0)) return setError('Enter an amount above zero.');
    const cost = { id: crypto.randomUUID(), category, description: description.trim(), estimatedCost: Number(amount) };
    if (await onAdd(cost)) onClose();
  };

  return (
    <Dialog open onOpenChange={closeWhenDone(onClose)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a cost</DialogTitle>
          <DialogDescription>Something to pay for in {destination}.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cost-amount">Amount (AED)</Label>
              <Input id="cost-amount" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={amount} onChange={e => setAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>For</Label>
              <Select value={category} onValueChange={value => setCategory(value as VacationExpense['category'])}>
                <SelectTrigger aria-label="For"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(COSTS).map(([value, { label }]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cost-name">Description</Label>
            <Input id="cost-name" placeholder="Emirates, return for two" value={description} onChange={e => setDescription(e.target.value)} />
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>{saving ? 'Saving...' : 'Add cost'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Adds a trip, or changes the one it gets. */
function TripDialog({ trip, saving, onClose, onAdd }: DialogProps<Vacation> & { trip?: Vacation }) {
  const [destination, setDestination] = useState(trip?.destination ?? '');
  const [budget, setBudget] = useState(trip ? String(trip.targetBudget) : '');
  const [saved, setSaved] = useState(trip?.savedAmount ? String(trip.savedAmount) : '');
  const [startDate, setStartDate] = useState(trip?.startDate ?? '');
  const [endDate, setEndDate] = useState(trip?.endDate ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) return setError('Enter where you are going.');
    if (!(Number(budget) > 0)) return setError('Enter a budget above zero.');
    if (!startDate) return setError('Choose the day you leave.');
    if (endDate && endDate < startDate) return setError('The last day is before the first.');
    setError(null);
    const added = await onAdd({
      ...(trip ?? { id: crypto.randomUUID(), monthlySavings: 0, expenses: [] }),
      destination: destination.trim(),
      startDate,
      endDate,
      targetBudget: Number(budget),
      savedAmount: Math.max(Number(saved) || 0, 0),
    });
    if (added) onClose();
  };

  return (
    <Dialog open onOpenChange={closeWhenDone(onClose)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{trip ? `Change ${trip.destination}` : 'Add trip'}</DialogTitle>
          {!trip && <DialogDescription>You can add flights, hotels and other costs after this.</DialogDescription>}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="trip-place">Where to?</Label>
            <Input id="trip-place" placeholder="Maldives" value={destination} onChange={e => setDestination(e.target.value)} maxLength={80} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="trip-start">First day</Label>
              <Input id="trip-start" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="trip-end">Last day</Label>
              <Input id="trip-end" type="date" value={endDate} min={startDate || undefined} onChange={e => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="trip-budget">Budget (AED)</Label>
              <Input id="trip-budget" type="number" inputMode="decimal" min="0" placeholder="0" value={budget} onChange={e => setBudget(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="trip-saved">Saved so far</Label>
              <Input id="trip-saved" type="number" inputMode="decimal" min="0" placeholder="0" value={saved} onChange={e => setSaved(e.target.value)} />
            </div>
          </div>
          <FormError message={error} />
          <Button type="submit" className="w-full" disabled={saving}>{saving ? 'Saving...' : trip ? 'Save changes' : 'Add trip'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
