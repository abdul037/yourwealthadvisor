import { useQueryClient } from '@tanstack/react-query';
import { addDays, addMonths, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { localDate, localToday, monthlyAmountInAED } from '@/lib/finance';
import { getCurrentUser } from '@/lib/session';

export interface RecurringTransaction {
  id: string;
  user_id: string;
  type: 'income' | 'expense';
  category: string;
  subcategory: string | null;
  amount: number;
  currency: string;
  description: string | null;
  frequency: 'daily' | 'weekly' | 'bi-weekly' | 'monthly' | 'quarterly' | 'annual';
  start_date: string;
  next_due_date: string;
  end_date: string | null;
  auto_generate: boolean;
  reminder_days_before: number;
  last_generated_date: string | null;
  partner_id: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CreateRecurringTransaction {
  type: 'income' | 'expense';
  category: string;
  subcategory?: string;
  amount: number;
  currency?: string;
  description?: string;
  frequency: 'daily' | 'weekly' | 'bi-weekly' | 'monthly' | 'quarterly' | 'annual';
  start_date?: string;
  next_due_date: string;
  end_date?: string;
  auto_generate?: boolean;
  reminder_days_before?: number;
  partner_id?: string;
  notes?: string;
}

export function useRecurringTransactionsDB() {
  const queryClient = useQueryClient();
  const [transactions, setTransactions] = useState<RecurringTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchTransactions = useCallback(async () => {
    try {
      const user = await getCurrentUser();
      if (!user) {
        setTransactions([]);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('recurring_transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('next_due_date', { ascending: true });

      if (error) throw error;

      setTransactions((data || []) as RecurringTransaction[]);
    } catch (error) {
      console.error('Error fetching recurring transactions:', error);
      toast({
        title: "Your bills didn't load",
        description: "Check your connection and open the page again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const addTransaction = async (transaction: CreateRecurringTransaction) => {
    try {
      const user = await getCurrentUser();
      if (!user) {
        toast({
          title: "Error",
          description: "Sign in to add a bill.",
          variant: "destructive",
        });
        return null;
      }

      const { data, error } = await supabase
        .from('recurring_transactions')
        .insert({
          user_id: user.id,
          type: transaction.type,
          category: transaction.category,
          subcategory: transaction.subcategory || null,
          amount: transaction.amount,
          currency: transaction.currency || 'AED',
          description: transaction.description || null,
          frequency: transaction.frequency,
          start_date: transaction.start_date || localToday(),
          next_due_date: transaction.next_due_date,
          end_date: transaction.end_date || null,
          // Nothing logs bills by itself: the person marks them as paid.
          auto_generate: transaction.auto_generate ?? false,
          reminder_days_before: transaction.reminder_days_before ?? 3,
          partner_id: transaction.partner_id || null,
          notes: transaction.notes || null,
          is_active: true,
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Bill added",
        description: `You get a reminder before it's due on ${shortDate(transaction.next_due_date)}.`,
      });

      await fetchTransactions();
      return data;
    } catch (error) {
      console.error('Error adding recurring transaction:', error);
      toast({
        title: "Not saved",
        description: "Check your connection and try again.",
        variant: "destructive",
      });
      return null;
    }
  };

  /** false means it was not saved and the person has been told. */
  const updateTransaction = async (
    id: string,
    updates: Partial<CreateRecurringTransaction & { is_active?: boolean }>,
    done = 'Bill changed',
  ): Promise<boolean> => {
    try {
      const { error } = await supabase
        .from('recurring_transactions')
        .update(updates)
        .eq('id', id);

      if (error) throw error;

      toast({ title: done });

      await fetchTransactions();
      return true;
    } catch (error) {
      console.error('Error updating transaction:', error);
      toast({
        title: "Not saved",
        description: "Check your connection and try again.",
        variant: "destructive",
      });
      return false;
    }
  };

  const deleteTransaction = async (id: string) => {
    try {
      const { error } = await supabase
        .from('recurring_transactions')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({ title: "Bill deleted" });

      await fetchTransactions();
    } catch (error) {
      console.error('Error deleting transaction:', error);
      toast({
        title: "Not deleted",
        description: "Check your connection and try again.",
        variant: "destructive",
      });
      throw error; // keeps the question open to try again
    }
  };

  const generateTransaction = async (recurringId: string) => {
    try {
      const user = await getCurrentUser();
      if (!user) return;

      const recurring = transactions.find(t => t.id === recurringId);
      if (!recurring) return;

      // Create the actual transaction
      const { error: txError } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          type: recurring.type,
          category: recurring.category,
          subcategory: recurring.subcategory,
          amount: recurring.amount,
          currency: recurring.currency,
          description: recurring.description,
          transaction_date: recurring.next_due_date,
          is_recurring: true,
          recurring_frequency: recurring.frequency,
          partner_id: recurring.partner_id,
          notes: `Auto-generated from recurring: ${recurring.description || recurring.category}`,
        });

      if (txError) throw txError;

      // Calculate next due date
      const nextDate = calculateNextDueDate(recurring.next_due_date, recurring.frequency);
      
      // Move on to the next one
      const { error: nextError } = await supabase
        .from('recurring_transactions')
        .update({
          next_due_date: nextDate,
          last_generated_date: recurring.next_due_date,
        })
        .eq('id', recurringId);

      if (nextError) throw nextError;

      toast({
        title: `${recurring.description || recurring.category} logged`,
        description: `Next one: ${shortDate(nextDate)}.`,
      });

      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      await fetchTransactions();
    } catch (error) {
      console.error('Error generating transaction:', error);
      toast({
        title: "Not saved",
        description: "Check your connection and try again.",
        variant: "destructive",
      });
    }
  };

  // What active items come to per month, in AED
  const activeTransactions = transactions.filter(t => t.is_active);
  const upcomingExpenses = activeTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + monthlyAmountInAED(t), 0);
  const upcomingIncome = activeTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + monthlyAmountInAED(t), 0);
  
  // yyyy-MM-dd dates compare correctly as text. A bill due today is not overdue yet.
  const today = localToday();
  const inAWeek = localDate(addDays(new Date(), 7));
  const dueThisWeek = activeTransactions.filter(t => t.next_due_date >= today && t.next_due_date <= inAWeek);
  const overdueTransactions = activeTransactions.filter(t => t.next_due_date < today);

  return {
    transactions,
    loading,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    generateTransaction,
    refetch: fetchTransactions,
    activeTransactions,
    upcomingExpenses,
    upcomingIncome,
    dueThisWeek,
    overdueTransactions,
  };
}

const shortDate = (day: string) => format(parseISO(day), 'd MMM');

/** The date `steps` payments after this one. Month steps stay in their month: 31 January is followed by 28 February. */
function stepDate(date: Date, frequency: string, steps: number): Date {
  switch (frequency) {
    case 'daily': return addDays(date, steps);
    case 'weekly': return addDays(date, 7 * steps);
    case 'bi-weekly': return addDays(date, 14 * steps);
    case 'quarterly': return addMonths(date, 3 * steps);
    case 'annual': return addMonths(date, 12 * steps);
    default: return addMonths(date, steps);
  }
}

const calculateNextDueDate = (currentDate: string, frequency: string) =>
  localDate(stepDate(parseISO(currentDate), frequency, 1));

/** Every day from `from` to `to` on which this falls due, as yyyy-MM-dd. */
export function dueDatesBetween(item: RecurringTransaction, from: string, to: string): string[] {
  const last = item.end_date && item.end_date < to ? item.end_date : to;
  const first = parseISO(item.next_due_date);
  const days: string[] = [];
  for (let step = 0; step < 4000; step++) {
    const day = localDate(stepDate(first, item.frequency, step));
    if (day > last) break;
    if (day >= from) days.push(day);
  }
  return days;
}

/** What a bill is called on screen. */
export const nameOf = (bill: RecurringTransaction) => bill.description || bill.category;

/** When it is due, the way people say it: "Due tomorrow", "Was due 31 Dec" */
export const dueLabel = (day: string) => {
  const days = differenceInCalendarDays(parseISO(day), new Date());
  const date = format(parseISO(day), 'd MMM');
  if (days < -1) return `Was due ${date}`;
  if (days === -1) return 'Was due yesterday';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return days < 7 ? `Due ${format(parseISO(day), 'EEEE')}` : `Due ${date}`;
};
