import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Plus, Users } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { EmptyState } from '@/components/EmptyState';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { PageHeader } from '@/components/PageHeader';
import { SplitGroupDialog } from '@/components/SplitGroupDialog';
import { SummaryCard } from '@/components/SummaryCard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useSplitGroups } from '@/hooks/useSplitGroups';
import { convertToAED } from '@/lib/currencyUtils';
import { balancesOf, isEven, moneyIn, type SplitGroup } from '@/lib/split';

/** "Sara, Omar and 2 more" */
const peopleIn = (group: SplitGroup, userId?: string) => {
  const others = group.members.filter(member => member.user_id !== userId).map(member => member.name);
  if (others.length === 0) return 'Only you so far';
  if (others.length <= 2) return others.join(' and ');
  return `${others.slice(0, 2).join(', ')} and ${others.length - 2} more`;
};

export default function SplitExpenses() {
  const { groups, isLoading, isError, refetch, addGroup, userId } = useSplitGroups();
  const { formatAmount } = useFormattedCurrency();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);

  const rows = groups.map(group => ({
    group,
    balance: balancesOf(group).find(({ member }) => member.user_id === userId)?.balance ?? 0,
  }));
  const inAED = rows.filter(row => !isEven(row.balance)).map(row => convertToAED(row.balance, row.group.currency));
  const toGet = inAED.filter(amount => amount > 0).reduce((sum, amount) => sum + amount, 0);
  const toPay = -inAED.filter(amount => amount < 0).reduce((sum, amount) => sum + amount, 0);
  const net = toGet - toPay;

  return (
    <AppLayout>
      <div className="container mx-auto max-w-full px-4 pt-4 pb-6 sm:px-6 sm:py-8">
        <PageHeader
          title="Split Expenses"
          description="Share the cost of a trip, a dinner or a flat, and see who owes whom"
          actions={groups.length > 0 && (
            <Button size="sm" onClick={() => setAdding(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              New group
            </Button>
          )}
        />

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : isError ? (
          <EmptyState icon={Users} title="Your groups didn't load" description="Check your internet connection." actionLabel="Try again" onAction={() => refetch()} />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Split a bill with friends"
            description="Make a group for a trip or a dinner. Add who paid what, and see who owes whom."
            actionLabel="New group"
            onAction={() => setAdding(true)}
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-2">
            <SummaryCard
              label={isEven(net) ? 'Between you and your friends' : net > 0 ? 'You get back' : 'You owe'}
              value={isEven(net) ? 'All even' : formatAmount(Math.abs(net))}
              tone={isEven(net) ? undefined : net > 0 ? 'positive' : 'negative'}
              note={groups.length === 1 ? 'In 1 group' : `In ${groups.length} groups`}
              stats={toGet > 0 && toPay > 0 ? [
                { label: 'You get back', value: formatAmount(toGet), tone: 'positive' },
                { label: 'You owe', value: formatAmount(toPay), tone: 'negative' },
              ] : []}
            />
            <section aria-label="Your groups" className="wealth-card">
              <h2 className="text-base font-semibold">Your groups</h2>
              <ul className="-mb-2 mt-1 divide-y divide-border/60">
                {rows.map(({ group, balance }) => (
                  <li key={group.id}>
                    <Link to={`/split/${group.id}`} className="flex min-h-14 items-center gap-3 py-2.5 transition-opacity hover:opacity-80">
                      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <Users className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 break-words text-sm font-medium">{group.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{peopleIn(group, userId)}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        {isEven(balance) ? (
                          <span className="text-xs text-muted-foreground">{group.expenses.length > 0 ? 'Even' : 'No costs yet'}</span>
                        ) : (
                          <>
                            <span className="block text-sm font-semibold tabular-nums">{moneyIn(group.currency, Math.abs(balance))}</span>
                            <span className={balance > 0 ? 'block text-xs text-wealth-positive' : 'block text-xs text-wealth-negative'}>
                              {balance > 0 ? 'you get back' : 'you owe'}
                            </span>
                          </>
                        )}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>

      {adding && (
        <SplitGroupDialog
          onClose={() => setAdding(false)}
          onSave={async values => { navigate(`/split/${await addGroup.mutateAsync(values)}`); }}
        />
      )}
    </AppLayout>
  );
}
