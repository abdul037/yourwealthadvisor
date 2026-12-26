import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUserProfile } from './useUserProfile';
import { toast } from '@/hooks/use-toast';
import { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';
import { incomeInMonth, monthlyAmountInAED } from '@/lib/finance';

export type IncomeSource = Tables<'income_sources'>;
export type IncomeSourceInsert = TablesInsert<'income_sources'>;
export type IncomeSourceUpdate = TablesUpdate<'income_sources'>;

/** The person's first earner, created as "Me" when there is none yet: every income source needs one. */
async function findOrCreateEarner(userId: string): Promise<string> {
  const { data: existing, error } = await supabase
    .from('partners')
    .select('id')
    .eq('user_id', userId)
    .eq('is_active', true)
    .order('created_at', { ascending: true })
    .limit(1);
  if (error) throw error;
  if (existing?.[0]) return existing[0].id;

  const { data: created, error: createError } = await supabase
    .from('partners')
    .insert({ name: 'Me', role: 'Primary', user_id: userId })
    .select('id')
    .single();
  if (createError) throw createError;
  return created.id;
}

export function useIncomes() {
  const { user } = useUserProfile();
  const queryClient = useQueryClient();

  const { data: incomes = [], isLoading, error, isLoadingError, refetch } = useQuery({
    queryKey: ['incomes', user?.id],
    queryFn: async () => {
      console.log('[useIncomes] Fetching incomes for user:', user?.id);
      const { data, error } = await supabase
        .from('income_sources')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error('[useIncomes] Fetch error:', error);
        throw error;
      }
      console.log('[useIncomes] Fetched:', data?.length, 'income sources');
      return data as IncomeSource[];
    },
    enabled: !!user?.id,
  });

  const addIncome = useMutation({
    mutationFn: async (income: Omit<IncomeSourceInsert, 'user_id' | 'partner_id'> & { partner_id?: string }) => {
      if (!user?.id) throw new Error('User not authenticated');
      
      const partner_id = income.partner_id || await findOrCreateEarner(user.id);
      const { data, error } = await supabase
        .from('income_sources')
        .insert({ ...income, partner_id, user_id: user.id })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      queryClient.invalidateQueries({ queryKey: ['partners'] });
      toast({ title: 'Income added', description: 'Your income source has been added successfully.' });
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const updateIncome = useMutation({
    mutationFn: async ({ id, ...updates }: IncomeSourceUpdate & { id: string }) => {
      const { data, error } = await supabase
        .from('income_sources')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      toast({ title: 'Income updated', description: 'Your income source has been updated.' });
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const deleteIncome = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('income_sources')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      toast({ title: 'Income deleted', description: 'Your income source has been removed.' });
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // This month's income in AED. One-time income counts only in the month it was added.
  const totalMonthlyIncome = incomes.reduce(
    (sum, income) => sum + incomeInMonth({ ...income, date: income.created_at }), 0);

  // Only what repeats, for planning ahead.
  const recurringMonthlyIncome = incomes.reduce((sum, income) => sum + monthlyAmountInAED(income), 0);

  return {
    incomes,
    isLoading,
    error,
    isLoadingError,
    refetch,
    addIncome,
    updateIncome,
    deleteIncome,
    totalMonthlyIncome,
    recurringMonthlyIncome,
  };
}
