import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { getFunctionErrorMessage } from '@/lib/functionError';

export interface ParsedAsset {
  name: string;
  category: string;
  amount: number;
  currency: string;
  liquidity_level: string;
  appreciation_rate?: number;
}

/** Turns a sentence like "my gold is worth 15000" into the fields of an asset. */
export function useAssetParser() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parse = async (text: string): Promise<ParsedAsset | null> => {
    setIsLoading(true);
    setError(null);
    try {
      const { data, error: functionError } = await supabase.functions.invoke('parse-asset', {
        body: { text: text.trim() },
      });
      if (functionError) throw new Error(await getFunctionErrorMessage(functionError, 'That was not clear enough.'));
      if (data?.error) throw new Error(data.error);
      if (!data?.asset) throw new Error('That was not clear enough.');
      return data.asset;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That was not clear enough.');
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  return { parse, isLoading, error };
}
