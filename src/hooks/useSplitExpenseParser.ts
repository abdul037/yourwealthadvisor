import { useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { getFunctionErrorMessage } from '@/lib/functionError';
import { localToday } from '@/lib/finance';

export interface ParsedSplitExpense {
  description: string;
  amount: number;
  /** The name of one of the members */
  paid_by: string | null;
  /** yyyy-MM-dd, when the text says when it happened. */
  date?: string | null;
}

const FAILED = "I couldn't read that.";

/** Turns a sentence like "Sara paid 300 for dinner" into a shared cost. */
export function useSplitExpenseParser(memberNames: string[], currency: string, currentUserName?: string) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parse = useCallback(async (text: string): Promise<ParsedSplitExpense | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const { data, error: problem } = await supabase.functions.invoke('parse-split-expense', {
        body: { text, memberNames, currency, currentUserName, today: localToday() },
      });
      if (problem) throw new Error(await getFunctionErrorMessage(problem, FAILED));
      if (!data?.data) throw new Error(data?.error ?? FAILED);
      return data.data as ParsedSplitExpense;
    } catch (err) {
      setError(err instanceof Error ? err.message : FAILED);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [memberNames, currency, currentUserName]);

  return { parse, isLoading, error };
}
