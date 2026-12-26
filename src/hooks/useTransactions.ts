import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUserProfile } from './useUserProfile';
import { toast } from '@/hooks/use-toast';
import { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';

export type Transaction = Tables<'transactions'>;
export type TransactionInsert = TablesInsert<'transactions'>;
export type TransactionUpdate = TablesUpdate<'transactions'>;

interface UseTransactionsOptions {
  type?: 'income' | 'expense';
  /** Only the latest few. Leave out for anything that adds up amounts. */
  limit?: number;
}

/** The database returns at most this many rows per request. */
const PAGE_SIZE = 1000;

/** Newest first. Without a limit, keeps asking until every transaction is loaded. */
export async function fetchTransactions({ type, limit }: UseTransactionsOptions = {}): Promise<Transaction[]> {
  const rows: Transaction[] = [];
  for (;;) {
    const size = limit ? Math.min(PAGE_SIZE, limit - rows.length) : PAGE_SIZE;
    let query = supabase
      .from('transactions')
      .select('*')
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(rows.length, rows.length + size - 1);

    if (type) query = query.eq('type', type);

    const { data, error } = await query;
    if (error) throw error;

    rows.push(...(data as Transaction[]));
    if (data.length < size || (limit && rows.length >= limit)) return rows;
  }
}

export function useTransactions(options: UseTransactionsOptions = {}) {
  const { user } = useUserProfile();
  const queryClient = useQueryClient();
  const { type, limit } = options;

  const { data: transactions = [], isLoading, error, isLoadingError, refetch } = useQuery({
    queryKey: ['transactions', user?.id, type, limit],
    queryFn: () => fetchTransactions({ type, limit }),
    enabled: !!user?.id,
  });

  const addTransaction = useMutation({
    mutationFn: async (transaction: Omit<TransactionInsert, 'user_id'>) => {
      if (!user?.id) throw new Error('User not authenticated');
      
      const { data, error } = await supabase
        .from('transactions')
        .insert({ ...transaction, user_id: user.id })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      toast({ title: 'Transaction added', description: 'Your transaction has been recorded.' });
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const updateTransaction = useMutation({
    mutationFn: async ({ id, ...updates }: TransactionUpdate & { id: string }) => {
      const { data, error } = await supabase
        .from('transactions')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      toast({ title: 'Transaction updated', description: 'Your transaction has been updated.' });
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const deleteTransaction = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      toast({ title: 'Transaction deleted', description: 'Your transaction has been removed.' });
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  return {
    transactions,
    isLoading,
    error,
    isLoadingError,
    refetch,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  };
}

// Convenience hooks for specific transaction types
export function useExpenses(limit?: number) {
  return useTransactions({ type: 'expense', limit });
}

export function useIncomeTransactions(limit?: number) {
  return useTransactions({ type: 'income', limit });
}
