import { useState } from 'react';
import { CalendarClock, Check, Pause, Play } from 'lucide-react';
import { addDays } from 'date-fns';
import { BillDialog, FREQUENCIES } from '@/components/BillDialog';
import { BillsCalendar } from '@/components/BillsCalendar';
import { Button } from '@/components/ui/button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { RowMenu } from '@/components/RowMenu';
import { SummaryCard } from '@/components/SummaryCard';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { dueLabel, nameOf, RecurringTransaction, useRecurringTransactionsDB } from '@/hooks/useRecurringTransactionsDB';
import { localDate, localToday } from '@/lib/finance';

interface BillsProps {
  data: ReturnType<typeof useRecurringTransactionsDB>;
  adding: boolean;
  onAddingChange: (adding: boolean) => void;
}

/** What has to be paid again and again: how much it comes to, what is next, and a calendar. */
export function Bills({ data, adding, onAddingChange }: BillsProps) {
  const { formatAmount } = useFormattedCurrency();
  const [editing, setEditing] = useState<RecurringTransaction | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { transactions, loading, activeTransactions, upcomingExpenses, upcomingIncome } = data;

  const today = localToday();
  const inAWeek = localDate(addDays(new Date(), 7));
  const late = activeTransactions.filter(t => t.type === 'expense' && t.next_due_date < today);
  const soon = activeTransactions.filter(t => t.type === 'expense' && t.next_due_date >= today && t.next_due_date <= inAWeek);
  const paused = transactions.filter(t => !t.is_active);

  const markPaid = async (bill: RecurringTransaction) => {
    setBusy(bill.id);
    await data.generateTransaction(bill.id);
    setBusy(null);
  };

  const row = (bill: RecurringTransaction) => {
    const isDue = bill.is_active && bill.next_due_date <= today;
    const isLate = bill.is_active && bill.next_due_date < today;
    // Most bills are monthly, and the card above says so: only name another rhythm.
    const repeats = bill.frequency === 'monthly' ? null : FREQUENCIES.find(f => f.value === bill.frequency)?.short;
    return (
      <li key={bill.id} className="py-2">
        <div className="flex items-center gap-3">
          <CategoryIcon category={bill.category} />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 break-words text-sm font-medium">{nameOf(bill)}</p>
            <p className="text-xs text-muted-foreground">
              {bill.is_active
                ? <span className={isLate ? 'font-medium text-wealth-negative' : isDue ? 'font-medium text-foreground' : undefined}>{dueLabel(bill.next_due_date)}</span>
                : 'Paused'}
              {repeats && ` · ${repeats}`}
            </p>
            {bill.notes && <p className="line-clamp-2 break-words text-xs text-muted-foreground">{bill.notes}</p>}
          </div>
          <p className="shrink-0 text-sm font-semibold tabular-nums">
            {bill.type === 'income' && '+'}{formatAmount(bill.amount, bill.currency)}
          </p>
          <RowMenu
            name={nameOf(bill)}
            actions={[
              ...(bill.is_active && !isDue
                ? [{ label: bill.type === 'income' ? 'Already received' : 'Already paid', icon: Check, onSelect: () => markPaid(bill) }]
                : []),
              bill.is_active
                ? { label: 'Pause', icon: Pause, onSelect: () => data.updateTransaction(bill.id, { is_active: false }, 'Bill paused') }
                : { label: 'Start again', icon: Play, onSelect: () => data.updateTransaction(bill.id, { is_active: true }, 'Bill is back on') },
            ]}
            onEdit={() => setEditing(bill)}
            onDelete={() => data.deleteTransaction(bill.id)}
            deleteNote="You won't get reminders for it any more. What you already paid stays in your expenses."
          />
        </div>
        {isDue && (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy === bill.id}
            onClick={() => markPaid(bill)}
            aria-label={`${bill.type === 'income' ? 'Mark as received' : 'Mark as paid'}: ${nameOf(bill)}`}
            className="ml-12 mt-2 gap-1.5"
          >
            <Check className="h-4 w-4" />
            {bill.type === 'income' ? 'Mark as received' : 'Mark as paid'}
          </Button>
        )}
      </li>
    );
  };

  if (loading) return <DashboardSkeleton variant="full" />;

  return (
    <>
      {transactions.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Never miss a bill"
          description="Add your rent, subscriptions or phone bill once. You get a reminder before each one is due."
          actionLabel="Add your first bill"
          onAction={() => onAddingChange(true)}
        />
      ) : (
        <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-4 sm:space-y-6">
            <SummaryCard
              label="Bills each month"
              value={formatAmount(upcomingExpenses)}
              stats={[
                late.length > 0
                  ? { label: 'Late', value: String(late.length), tone: 'negative' as const }
                  : { label: 'Due in 7 days', value: String(soon.length) },
                { label: 'Each year', value: formatAmount(upcomingExpenses * 12) },
                ...(upcomingIncome > 0 ? [{ label: 'Regular income', value: formatAmount(upcomingIncome), tone: 'positive' as const }] : []),
              ]}
            />
            {activeTransactions.length > 0 && (
              <section aria-label="Your bills" className="wealth-card">
                <h2 className="mb-1 text-base font-semibold">Next up</h2>
                <ul className="-mb-2 divide-y divide-border/60">{activeTransactions.map(row)}</ul>
              </section>
            )}
            {paused.length > 0 && (
              <section aria-label="Paused bills" className="wealth-card">
                <h2 className="mb-1 text-base font-semibold">Paused</h2>
                <ul className="-mb-2 divide-y divide-border/60">{paused.map(row)}</ul>
              </section>
            )}
          </div>
          {activeTransactions.length > 0 && <BillsCalendar bills={activeTransactions} />}
        </div>
      )}

      {adding && (
        <BillDialog onClose={() => onAddingChange(false)} onSave={async bill => Boolean(await data.addTransaction(bill))} />
      )}
      {editing && (
        <BillDialog bill={editing} onClose={() => setEditing(null)} onSave={bill => data.updateTransaction(editing.id, bill)} />
      )}
    </>
  );
}
