import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useUserProfile } from '@/hooks/useUserProfile';
import { localDate, localDay } from '@/lib/finance';
import type { SplitCost, SplitGroup, SplitPayment, SplitWay } from '@/lib/split';

const KEY = ['split-groups'];

/** Everything a group needs in one answer. The member's email is left out: nobody may read it. */
const COLUMNS = `
  id, user_id, name, currency, invite_code, created_at,
  members:expense_group_members(id, user_id, name, is_creator, joined_at),
  expenses:expense_group_expenses(
    id, description, amount, split_type, paid_by_member_id, expense_date, created_at,
    payers:expense_payers(member_id, amount),
    splits:expense_splits(member_id, amount, percentage)
  ),
  payments:expense_settlements(id, from_member_id, to_member_id, amount, transaction_id, settlement_date, settled_at)
`;

/** yyyy-MM-dd */
export const costDate = (cost: Pick<SplitCost, 'expense_date' | 'created_at'>) => localDate(localDay(cost.expense_date ?? cost.created_at));
export const paymentDate = (payment: Pick<SplitPayment, 'settlement_date' | 'settled_at'>) => localDate(localDay(payment.settlement_date ?? payment.settled_at));

export interface NewCost {
  description: string;
  amount: number;
  date: string;
  way: SplitWay;
  payers: { member_id: string; amount: number }[];
  shares: { member_id: string; amount: number; percentage?: number }[];
}

export interface NewPayment {
  from: string;
  to: string;
  amount: number;
  date: string;
}

const check = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};

const failed = (error: Error) =>
  toast({ title: "That didn't work", description: error.message, variant: 'destructive' });

/** All groups of this person, newest first. */
export function useSplitGroups() {
  const queryClient = useQueryClient();
  const { user, profile } = useUserProfile();

  const query = useQuery({
    queryKey: [...KEY, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('expense_groups')
        .select(COLUMNS)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as unknown as SplitGroup[]).map(group => ({
        ...group,
        members: [...group.members].sort((a, b) => a.joined_at.localeCompare(b.joined_at)),
        expenses: [...group.expenses].sort((a, b) =>
          costDate(b).localeCompare(costDate(a)) || b.created_at.localeCompare(a.created_at)),
        payments: [...group.payments].sort((a, b) =>
          paymentDate(b).localeCompare(paymentDate(a)) || b.settled_at.localeCompare(a.settled_at)),
      }));
    },
  });

  const addGroup = useMutation({
    /** Returns the id of the new group. */
    mutationFn: async ({ name, currency, people }: { name: string; currency: string; people: string[] }) => {
      if (!user) throw new Error('Please sign in again.');
      const { data, error } = await supabase
        .from('expense_groups')
        .insert({ name, currency, user_id: user.id })
        .select('id')
        .single();
      if (error) throw error;

      // One by one in time, so that the list keeps the order in which they were typed.
      const now = Date.now();
      const me = profile?.full_name || user.email?.split('@')[0] || 'Me';
      const { error: memberError } = await supabase.from('expense_group_members').insert(
        [me, ...people].map((memberName, i) => ({
          group_id: data.id,
          user_id: i === 0 ? user.id : null,
          name: memberName,
          is_creator: i === 0,
          joined_at: new Date(now + i).toISOString(),
        })),
      );
      if (memberError) {
        // A group without people can't be used: don't leave it behind.
        await supabase.from('expense_groups').delete().eq('id', data.id);
        throw memberError;
      }
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
    onError: failed,
  });

  return { groups: query.data ?? [], isLoading: query.isPending, isError: query.isError, refetch: query.refetch, addGroup, userId: user?.id };
}

/** What can be done in one group. Every function throws after showing its own message. */
export function useSplitGroupActions(group: SplitGroup) {
  const queryClient = useQueryClient();
  const { user } = useUserProfile();
  const me = group.members.find(member => member.user_id === user?.id);
  const nameOf = (id: string) => group.members.find(member => member.id === id)?.name ?? 'Someone';
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

  /** Runs one change, shows the outcome, and reloads what is on screen. */
  const run = async (done: string, work: () => Promise<void>) => {
    try {
      await work();
      toast({ title: done });
    } catch (error) {
      failed(error as Error);
      throw error;
    } finally {
      await refresh();
    }
  };

  const addPerson = (name: string) => run(`${name} added`, async () => {
    check(await supabase.from('expense_group_members').insert({ group_id: group.id, name }));
  });

  const removePerson = (id: string) => run(`${nameOf(id)} removed`, async () => {
    check(await supabase.from('expense_group_members').delete().eq('id', id));
  });

  const changeGroup = (values: { name: string; currency: string }) => run('Group changed', async () => {
    check(await supabase.from('expense_groups').update(values).eq('id', group.id));
  });

  const deleteGroup = () => run('Group deleted', async () => {
    check(await supabase.from('expense_groups').delete().eq('id', group.id));
  });

  const leaveGroup = () => run(`You left ${group.name}`, async () => {
    check(await supabase.rpc('leave_expense_group', { p_group_id: group.id }));
  });

  const writeShares = async (expenseId: string, { payers, shares }: NewCost) => {
    check(await supabase.from('expense_payers').insert(payers.map(row => ({ expense_id: expenseId, ...row }))));
    check(await supabase.from('expense_splits').insert(shares.map(row => ({ expense_id: expenseId, ...row }))));
  };

  const saveCost = (cost: NewCost, id?: string) => run(id ? 'Cost changed' : 'Cost added', async () => {
    const row = {
      description: cost.description,
      amount: cost.amount,
      split_type: cost.way,
      paid_by_member_id: cost.payers[0].member_id,
      expense_date: cost.date,
    };
    if (id) {
      check(await supabase.from('expense_group_expenses').update(row).eq('id', id));
      check(await supabase.from('expense_payers').delete().eq('expense_id', id));
      check(await supabase.from('expense_splits').delete().eq('expense_id', id));
      await writeShares(id, cost);
      return;
    }
    const { data, error } = await supabase
      .from('expense_group_expenses')
      .insert({ ...row, group_id: group.id })
      .select('id')
      .single();
    if (error) throw error;
    try {
      await writeShares(data.id, cost);
    } catch (problem) {
      // Without its shares a cost would count for nobody: take it out again.
      await supabase.from('expense_group_expenses').delete().eq('id', data.id);
      throw problem;
    }
  });

  const deleteCost = (id: string) => run('Cost deleted', async () => {
    check(await supabase.from('expense_group_expenses').delete().eq('id', id));
  });

  /**
   * Only what this person pays is their spending. Being paid back, or two others settling up,
   * is not. Returns the transaction that goes with the payment, if there should be one.
   */
  const matchMyExpense = async (payment: NewPayment, old?: SplitPayment): Promise<string | null> => {
    const current = old?.transaction_id ?? null;
    // The one who paid may have an expense of their own for it, which only they can change.
    if (!user || payment.from !== me?.id) return old?.from_member_id === payment.from ? current : null;
    const row = {
      amount: payment.amount,
      currency: group.currency,
      description: `Paid back ${nameOf(payment.to)} (${group.name})`,
      transaction_date: payment.date,
    };
    if (current) {
      check(await supabase.from('transactions').update(row).eq('id', current));
      return current;
    }
    const { data, error } = await supabase
      .from('transactions')
      .insert({ ...row, user_id: user.id, type: 'expense', category: 'Other' })
      .select('id')
      .single();
    if (error) throw error;
    return data.id;
  };

  const savePayment = (payment: NewPayment, old?: SplitPayment) => run(old ? 'Payment changed' : 'Payment saved', async () => {
    const expense = await matchMyExpense(payment, old);
    const row = {
      from_member_id: payment.from,
      to_member_id: payment.to,
      amount: payment.amount,
      settlement_date: payment.date,
      transaction_id: expense,
    };
    const { error } = old
      ? await supabase.from('expense_settlements').update(row).eq('id', old.id)
      : await supabase.from('expense_settlements').insert({ ...row, group_id: group.id });
    if (error) {
      if (expense && expense !== old?.transaction_id) await supabase.from('transactions').delete().eq('id', expense);
      throw error;
    }
    // It was this person's spending before the change, and no longer is.
    if (old?.transaction_id && !expense) check(await supabase.from('transactions').delete().eq('id', old.transaction_id));
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
  });

  const deletePayment = (payment: SplitPayment) => run('Payment deleted', async () => {
    check(await supabase.from('expense_settlements').delete().eq('id', payment.id));
    if (payment.transaction_id) check(await supabase.from('transactions').delete().eq('id', payment.transaction_id));
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
  });

  return {
    me, isOwner: group.user_id === user?.id,
    addPerson, removePerson, changeGroup, deleteGroup, leaveGroup, saveCost, deleteCost, savePayment, deletePayment,
  };
}
