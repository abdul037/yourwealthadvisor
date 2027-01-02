import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonths, eachDayOfInterval, endOfMonth, format, getDay, parseISO, startOfMonth } from 'date-fns';
import { Button } from '@/components/ui/button';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { dueDatesBetween, RecurringTransaction, nameOf } from '@/hooks/useRecurringTransactionsDB';
import { localDate, localToday, sumInAED } from '@/lib/finance';
import { cn } from '@/lib/utils';


/** One month, with a dot on every day something is due. Tapping a day shows what. */
export function BillsCalendar({ bills }: { bills: RecurringTransaction[] }) {
  const { formatAmount } = useFormattedCurrency();
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const [selected, setSelected] = useState<string | null>(null);

  const from = localDate(month);
  const to = localDate(endOfMonth(month));
  const byDay = new Map<string, RecurringTransaction[]>();
  bills.forEach(bill => dueDatesBetween(bill, from, to).forEach(day => byDay.set(day, [...(byDay.get(day) ?? []), bill])));

  const due = [...byDay.values()].flat().filter(bill => bill.type === 'expense');
  const onDay = selected ? byDay.get(selected) ?? [] : [];
  const change = (months: number) => { setMonth(addMonths(month, months)); setSelected(null); };

  return (
    <section aria-label="Bills calendar" className="wealth-card">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold" aria-live="polite">{format(month, 'MMMM yyyy')}</h2>
        <div className="-mr-2 flex">
          <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => change(-1)}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => change(1)}>
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-center">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
          <span key={day} className="pb-1 text-xs text-muted-foreground">{day}</span>
        ))}
        {eachDayOfInterval({ start: month, end: endOfMonth(month) }).map((date, index) => {
          const day = localDate(date);
          const items = byDay.get(day) ?? [];
          const isSelected = day === selected;
          return (
            <button
              key={day}
              type="button"
              style={index === 0 ? { gridColumnStart: ((getDay(date) + 6) % 7) + 1 } : undefined}
              onClick={() => setSelected(isSelected ? null : day)}
              aria-pressed={isSelected}
              aria-label={[format(date, 'd MMMM'), ...items.map(nameOf)].join(', ')}
              className="group flex h-11 flex-col items-center justify-center gap-0.5 focus:outline-none"
            >
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full text-sm tabular-nums transition-colors group-hover:bg-muted group-focus-visible:ring-2 group-focus-visible:ring-ring',
                  day === localToday() && 'font-bold text-primary',
                  items.length > 0 && 'font-semibold',
                  isSelected && 'bg-primary text-primary-foreground group-hover:bg-primary'
                )}
              >
                {format(date, 'd')}
              </span>
              <span className={cn('h-1.5 w-1.5 rounded-full', items.length > 0 && 'bg-primary')} />
            </button>
          );
        })}
      </div>

      <div className="mt-2 border-t border-border/60 pt-3 text-sm" aria-live="polite">
        {selected ? (
          <>
            <h3 className="text-xs font-medium text-muted-foreground">{format(parseISO(selected), 'EEEE, d MMMM')}</h3>
            {onDay.length === 0 && <p className="mt-1">Nothing due.</p>}
            {onDay.map(bill => (
              <p key={bill.id} className="mt-1 flex justify-between gap-3">
                <span className="min-w-0 break-words">{nameOf(bill)}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {bill.type === 'income' && '+'}{formatAmount(bill.amount, bill.currency)}
                </span>
              </p>
            ))}
          </>
        ) : due.length === 0 ? (
          <p className="text-muted-foreground">No bills this month.</p>
        ) : (
          <p className="flex justify-between gap-3">
            <span className="text-muted-foreground">{due.length === 1 ? '1 bill' : `${due.length} bills`} this month</span>
            <span className="font-semibold tabular-nums">{formatAmount(sumInAED(due))}</span>
          </p>
        )}
      </div>
    </section>
  );
}
