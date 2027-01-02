import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowRight, Link2, Plus, Receipt, UserPlus, Users } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { RowMenu } from '@/components/RowMenu';
import { SplitCostDialog } from '@/components/SplitCostDialog';
import { SplitGroupDialog } from '@/components/SplitGroupDialog';
import { SplitPaymentDialog } from '@/components/SplitPaymentDialog';
import { SummaryCard } from '@/components/SummaryCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { costDate, paymentDate, useSplitGroupActions, useSplitGroups, type NewPayment } from '@/hooks/useSplitGroups';
import { localDay } from '@/lib/finance';
import { getShareOrigin } from '@/lib/native';
import {
  balancesOf, isEven, isInUse, moneyIn, payersOf, whoPaysWhom,
  type SplitCost, type SplitGroup, type SplitMember, type SplitPayment,
} from '@/lib/split';

const SHOWN_AT_FIRST = 20;

const dayOf = (date: string) => {
  const day = localDay(date);
  return format(day, day.getFullYear() === new Date().getFullYear() ? 'd MMM' : 'd MMM yyyy');
};

/** "Sara", "Sara and you", "Sara and 2 more" */
const inWords = (names: string[]) =>
  names.length <= 2 ? names.join(' and ') : `${names[0]} and ${names.length - 1} more`;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export default function SplitGroupDetail() {
  const { groupId } = useParams<{ groupId: string }>();
  const { groups, isLoading, isError, refetch } = useSplitGroups();
  const group = groups.find(({ id }) => id === groupId);

  return (
    <AppLayout>
      <div className="container mx-auto max-w-full px-4 pt-4 pb-6 sm:px-6 sm:py-8">
        {group ? (
          <Group key={group.id} group={group} />
        ) : isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-1/2 rounded-lg" />
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
          </div>
        ) : (
          <>
            <PageHeader title="Split Expenses" back={{ to: '/split', label: 'Back to all groups' }} />
            {isError ? (
              <EmptyState icon={Users} title="This group didn't load" description="Check your internet connection." actionLabel="Try again" onAction={() => refetch()} />
            ) : (
              <EmptyState
                icon={Users}
                title="This group isn't here"
                description="It may have been deleted, or you are no longer in it."
                actionLabel="See your groups"
                actionPath="/split"
              />
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

type Open =
  | { kind: 'cost'; cost?: SplitCost }
  | { kind: 'payment'; start: Partial<NewPayment>; old?: SplitPayment }
  | { kind: 'group' };

function Group({ group }: { group: SplitGroup }) {
  const navigate = useNavigate();
  const {
    me, isOwner, addPerson, removePerson, changeGroup, deleteGroup, leaveGroup, saveCost, deleteCost, savePayment, deletePayment,
  } = useSplitGroupActions(group);
  const [open, setOpen] = useState<Open | null>(null);
  const [showAll, setShowAll] = useState(false);

  const { members, expenses, payments, currency } = group;
  const money = (amount: number) => moneyIn(currency, amount);
  const balances = balancesOf(group);
  const debts = whoPaysWhom(balances);
  const mine = balances.find(({ member }) => member.id === me?.id);
  const spent = expenses.reduce((sum, cost) => sum + Number(cost.amount), 0);
  const even = !mine || isEven(mine.balance);

  /** "you" or the name, for inside a sentence */
  const who = (id: string) => (id === me?.id ? 'you' : members.find(member => member.id === id)?.name ?? 'someone');
  const close = () => setOpen(null);

  const leave = async (work: () => Promise<void>) => {
    await work();
    navigate('/split', { replace: true });
  };

  const handleLeave = async () => {
    if (!even) {
      toast({ title: 'Settle up first', description: 'You can leave when you are even with the others.', variant: 'destructive' });
      return;
    }
    await leave(leaveGroup);
  };

  return (
    <>
      <PageHeader
        title={group.name}
        back={{ to: '/split', label: 'Back to all groups' }}
        actions={
          <>
            {expenses.length > 0 && (
              <Button size="sm" onClick={() => setOpen({ kind: 'cost' })} className="gap-1.5">
                <Plus className="h-4 w-4" />
                Add cost
              </Button>
            )}
            {isOwner ? (
              <RowMenu
                name={group.name}
                onEdit={() => setOpen({ kind: 'group' })}
                onDelete={() => leave(deleteGroup)}
                deleteNote="All its costs and payments will be gone, for everyone in it. You can't undo this."
              />
            ) : (
              <RowMenu name={group.name} deleteLabel="Leave" onDelete={handleLeave} deleteNote="You will no longer see this group. What you shared stays in it for the others." />
            )}
          </>
        }
      />

      {/* On a phone: what is owed, the costs, then the people. Wider, the people go under what is owed. */}
      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-4 sm:space-y-6">
          {expenses.length === 0 && payments.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={members.length > 1 ? 'Add the first cost' : 'Who is in it?'}
              description={members.length > 1
                ? 'Say what it was for and who paid. You see right away who owes whom.'
                : 'Add the people you share with, then add what was paid.'}
              actionLabel={members.length > 1 ? 'Add cost' : undefined}
              onAction={members.length > 1 ? () => setOpen({ kind: 'cost' }) : undefined}
            />
          ) : (
            <SummaryCard
              label={even ? 'Between you and the others' : mine.balance > 0 ? 'You get back' : 'You owe'}
              value={even ? 'All even' : money(Math.abs(mine.balance))}
              tone={even ? undefined : mine.balance > 0 ? 'positive' : 'negative'}
              stats={[
                { label: 'Spent together', value: money(spent) },
                ...(mine ? [
                  { label: 'You paid', value: money(mine.paid) },
                  { label: 'Your share', value: money(mine.share) },
                ] : []),
              ]}
            />
          )}

          {debts.length > 0 && (
            <section aria-label="Who pays whom" className="wealth-card">
              <h2 className="text-base font-semibold">Who pays whom</h2>
              <ul className="-mb-2 mt-1 divide-y divide-border/60">
                {debts.map(({ from, to, amount }) => (
                  <li key={`${from.id}-${to.id}`} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-1.5 text-sm font-medium">
                        <span className="break-words">{capital(who(from.id))}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="to" />
                        <span className="break-words">{who(to.id)}</span>
                      </p>
                      <p className="text-sm tabular-nums text-muted-foreground">{money(amount)}</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="tap-area shrink-0"
                      onClick={() => setOpen({ kind: 'payment', start: { from: from.id, to: to.id, amount } })}
                      aria-label={`Paid back: ${who(from.id)} to ${who(to.id)}`}
                    >
                      Paid back
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {(expenses.length > 0 || payments.length > 0) && (
          <div className="min-w-0 space-y-4 sm:space-y-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            {expenses.length > 0 && (
              <section aria-label="Costs" className="wealth-card">
                <h2 className="text-base font-semibold">Costs</h2>
                <ul className="-mb-2 mt-1 divide-y divide-border/60">
                  {(showAll ? expenses : expenses.slice(0, SHOWN_AT_FIRST)).map(cost => {
                    const share = cost.splits.find(row => row.member_id === me?.id)?.amount ?? 0;
                    return (
                      <li key={cost.id} className="flex items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 break-words text-sm font-medium">{cost.description}</p>
                          <p className="text-xs text-muted-foreground">
                            {capital(inWords(payersOf(cost).map(row => who(row.member_id))))} paid · {dayOf(costDate(cost))}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-semibold tabular-nums">{money(Number(cost.amount))}</p>
                          {me && <p className="text-xs tabular-nums text-muted-foreground">{share > 0 ? `yours ${money(Number(share)).split('\u00a0')[1]}` : 'not yours'}</p>}
                        </div>
                        {isOwner && (
                          <RowMenu
                            name={cost.description}
                            onEdit={() => setOpen({ kind: 'cost', cost })}
                            onDelete={() => deleteCost(cost.id)}
                            deleteNote="Who owes whom is worked out again without it. You can't undo this."
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
                {!showAll && expenses.length > SHOWN_AT_FIRST && (
                  <button type="button" onClick={() => setShowAll(true)} className="tap-height mt-2 h-10 w-full text-center text-sm font-medium text-primary hover:underline underline-offset-4">
                    Show all {expenses.length}
                  </button>
                )}
              </section>
            )}

            {payments.length > 0 && (
              <section aria-label="Paid back" className="wealth-card">
                <h2 className="text-base font-semibold">Paid back</h2>
                <ul className="-mb-2 mt-1 divide-y divide-border/60">
                  {payments.map(payment => {
                    const name = `${who(payment.from_member_id)} to ${who(payment.to_member_id)}`;
                    return (
                      <li key={payment.id} className="flex items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-medium">{capital(name)}</p>
                          <p className="text-xs text-muted-foreground">{dayOf(paymentDate(payment))}</p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold tabular-nums">{money(Number(payment.amount))}</p>
                        {isOwner && (
                          <RowMenu
                            name={`the payment from ${name}`}
                            onEdit={() => setOpen({
                              kind: 'payment',
                              old: payment,
                              start: {
                                from: payment.from_member_id,
                                to: payment.to_member_id,
                                amount: Number(payment.amount),
                                date: paymentDate(payment),
                              },
                            })}
                            onDelete={() => deletePayment(payment)}
                            deleteNote={payment.transaction_id
                              ? "The debt comes back, and the expense that was added for it goes too. You can't undo this."
                              : "The debt comes back. You can't undo this."}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        )}

        <People
          group={group}
          me={me}
          isOwner={isOwner}
          onAdd={addPerson}
          onRemove={removePerson}
        />
      </div>

      {open?.kind === 'cost' && (
        <SplitCostDialog members={members} me={me} currency={currency} cost={open.cost} onClose={close} onSave={cost => saveCost(cost, open.cost?.id)} />
      )}
      {open?.kind === 'payment' && (
        <SplitPaymentDialog members={members} me={me} currency={currency} start={open.start} isEdit={!!open.old} onClose={close} onSave={payment => savePayment(payment, open.old)} />
      )}
      {open?.kind === 'group' && (
        <SplitGroupDialog group={group} onClose={close} onSave={({ name, currency: code }) => changeGroup({ name, currency: code })} />
      )}
    </>
  );
}

interface PeopleProps {
  group: SplitGroup;
  me?: SplitMember;
  isOwner: boolean;
  onAdd: (name: string) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}

function People({ group, me, isOwner, onAdd, onRemove }: PeopleProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    if (group.members.some(member => member.name.toLowerCase() === clean.toLowerCase())) {
      return setError(`${clean} is already in the group. Add a last name.`);
    }
    setError(null);
    setAdding(true);
    try {
      await onAdd(clean);
      setName('');
    } catch {
      // The message is already on screen; the name stays to try again.
    } finally {
      setAdding(false);
    }
  };

  const handleInvite = async () => {
    const url = `${getShareOrigin()}/split/join/${group.invite_code}`;
    // Phones have a share sheet with WhatsApp and the like; elsewhere the link is copied.
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: group.name, text: `Join "${group.name}" on Tharwa Net, so we can split the costs.`, url });
        return;
      } catch (problem) {
        if ((problem as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Invite link copied', description: 'Send it to the people in this group.' });
    } catch {
      toast({ title: 'Copy this link', description: url });
    }
  };

  return (
    <section aria-label="People" className="wealth-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">People</h2>
        <button type="button" onClick={handleInvite} className="tap-area flex items-center gap-1.5 text-xs font-medium text-primary hover:underline underline-offset-4">
          <Link2 className="h-3.5 w-3.5" />
          Send invite link
        </button>
      </div>
      <ul className="mt-1 divide-y divide-border/60">
        {balancesOf(group).map(({ member, balance }) => (
          <li key={member.id} className="flex min-h-14 items-center gap-3 py-2">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
              {member.name.charAt(0).toUpperCase()}
            </span>
            <p className="min-w-0 flex-1 break-words text-sm font-medium">
              {member.name}
              {member.id === me?.id && <span className="font-normal text-muted-foreground"> (you)</span>}
            </p>
            <p className="shrink-0 text-right text-xs text-muted-foreground">
              {isEven(balance) ? 'Even' : (
                <>
                  {balance > 0 ? 'Gets back ' : 'Owes '}
                  <span className={balance > 0 ? 'font-medium tabular-nums text-wealth-positive' : 'font-medium tabular-nums text-wealth-negative'}>
                    {moneyIn(group.currency, Math.abs(balance))}
                  </span>
                </>
              )}
            </p>
            {isOwner && member.id !== me?.id && !isInUse(group, member.id) && (
              <RowMenu name={member.name} deleteLabel="Remove" onDelete={() => onRemove(member.id)} deleteNote="They are not in any cost yet, so nothing else changes." />
            )}
          </li>
        ))}
      </ul>
      {isOwner && (
        <form onSubmit={handleAdd} className="mt-2 space-y-2">
          <div className="flex gap-2">
            <Input aria-label="Name of a person to add" placeholder="Add someone by name" value={name} onChange={e => setName(e.target.value)} maxLength={60} autoCapitalize="words" autoComplete="off" className="min-w-0 flex-1" />
            <Button type="submit" variant="secondary" size="icon" disabled={!name.trim() || adding} aria-label="Add person" className="shrink-0">
              <UserPlus className="h-4 w-4" />
            </Button>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>
      )}
    </section>
  );
}
