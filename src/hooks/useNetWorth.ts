import { useMemo } from 'react';
import { useAssets } from './useAssets';
import { useDebts } from './useDebts';
import { useTransactions } from './useTransactions';
import { useLinkedAccounts } from './useLinkedAccounts';
import { calculateNetWorth } from '@/lib/finance';

/** The person's net worth. Every screen that shows it should use this hook. */
export function useNetWorth() {
  const { assets, isLoading: assetsLoading, isLoadingError: assetsFailed } = useAssets();
  const { debts, isLoading: debtsLoading, isLoadingError: debtsFailed } = useDebts();
  const { transactions, isLoading: transactionsLoading, isLoadingError: transactionsFailed } = useTransactions();
  const { accounts, isLoading: accountsLoading, isLoadingError: accountsFailed } = useLinkedAccounts();

  const summary = useMemo(
    () => calculateNetWorth({ assets, accounts, debts, transactions }),
    [assets, accounts, debts, transactions],
  );

  return {
    ...summary,
    isLoading: assetsLoading || debtsLoading || transactionsLoading || accountsLoading,
    /** True when part of the data could not be loaded, so the figures would be wrong. */
    isLoadingError: assetsFailed || debtsFailed || transactionsFailed || accountsFailed,
  };
}
