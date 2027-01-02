import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { useIncomes } from '@/hooks/useIncomes';
import { useTransactions, Transaction } from '@/hooks/useTransactions';
import { useAssets, Asset } from '@/hooks/useAssets';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { EmptyState } from '@/components/EmptyState';
import { EditTransactionDialog } from '@/components/EditTransactionDialog';
import { AssetDialog } from '@/components/AssetDialog';
import { 
  TrendingUp, Wallet, PiggyBank, BarChart3, Plus,
  Banknote, Bitcoin, Building2, Car, Shield, Landmark, Coins
} from 'lucide-react';
import { format } from 'date-fns';
import { convertToAED } from '@/lib/currencyUtils';
import { RowMenu } from '@/components/RowMenu';
import { SummaryCard } from '@/components/SummaryCard';
import { localDay } from '@/lib/finance';
import { assetName } from '@/lib/portfolioData';

// Category icons mapping
const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'Cash': Banknote,
  'Stocks': TrendingUp,
  'Bonds': Landmark,
  'Crypto': Bitcoin,
  'Gold': Coins,
  'DigiGold': Coins,
  'Land Asset': Building2,
  'Car': Car,
  'Insurance': Shield,
  'PF': PiggyBank,
  'TokenRE': Building2,
};

const Investments = () => {
  const { incomes, isLoading: incomesLoading } = useIncomes();
  const { transactions, isLoading: transactionsLoading, updateTransaction, deleteTransaction } = useTransactions();
  const { assets, isLoading: assetsLoading, totalNetWorth, deleteAsset } = useAssets();
  const { formatAmount } = useFormattedCurrency();
  
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [adding, setAdding] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  
  const isLoading = incomesLoading || transactionsLoading || assetsLoading;
  
  // Filter investment-related income sources
  const investmentIncomes = incomes.filter(
    i => i.source_type?.toLowerCase() === 'investment' || 
         i.source_type?.toLowerCase() === 'dividend'
  );
  
  // Filter investment-related transactions
  const investmentTransactions = transactions.filter(
    t => t.category?.toLowerCase() === 'investment' ||
         t.category?.toLowerCase() === 'investments' ||
         t.description?.toLowerCase().includes('invest') ||
         t.description?.toLowerCase().includes('dividend') ||
         t.description?.toLowerCase().includes('stock') ||
         t.description?.toLowerCase().includes('etf') ||
         t.description?.toLowerCase().includes('mutual fund')
  );
  
  // Calculate totals with currency conversion
  const totalInvestmentIncome = investmentIncomes.reduce((sum, i) => {
    return sum + convertToAED(i.amount, i.currency || 'AED');
  }, 0);
  const totalInvestmentExpenses = investmentTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + convertToAED(t.amount, t.currency || 'AED'), 0);
  const totalDividends = investmentTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + convertToAED(t.amount, t.currency || 'AED'), 0);
  
  const hasInvestments = assets.length > 0 || investmentIncomes.length > 0 || investmentTransactions.length > 0;

  const valueOf = (asset: Asset) => convertToAED(asset.amount, asset.currency);
  const byValue = [...assets].sort((a, b) => valueOf(b) - valueOf(a));

  const handleSaveTransaction = async (id: string, updates: Partial<Transaction>) => {
    await updateTransaction.mutateAsync({ id, ...updates });
  };

  const received = totalInvestmentIncome + totalDividends;
  const entryRow = (
    key: string, title: string, detail: string, amount: string, actions: React.ReactNode, Icon?: React.ElementType,
  ) => (
    <li key={key} className="flex items-center gap-3 py-2.5">
      {Icon && (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden="true">
          <Icon className="h-4 w-4" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-medium">{title}</p>
        {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
      </div>
      <p className="shrink-0 text-sm font-semibold tabular-nums">{amount}</p>
      {actions}
    </li>
  );
  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 sm:px-6 pt-4 pb-6 sm:py-8 max-w-full overflow-x-hidden">
        <PageHeader
          title="Investments"
          description="Property, gold, stocks and anything else of value"
          actions={!isLoading && hasInvestments && (
            <Button size="sm" onClick={() => setAdding(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add asset
            </Button>
          )}
        />

        {isLoading ? (
          <DashboardSkeleton variant="full" />
        ) : !hasInvestments ? (
          <EmptyState
            icon={BarChart3}
            title="Nothing here yet"
            description="Add what you own, like an apartment, gold or shares, and see what it is worth together."
            actionLabel="Add asset"
            onAction={() => setAdding(true)}
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-3">
            <div className="min-w-0 space-y-4 sm:space-y-6">
              <SummaryCard
                label="Worth today"
                value={formatAmount(totalNetWorth)}
                note={`${assets.length} ${assets.length === 1 ? 'asset' : 'assets'}`}
                stats={received > 0 || totalInvestmentExpenses > 0 ? [
                  { label: 'Income from it', value: formatAmount(received), tone: received > 0 ? 'positive' : undefined },
                  { label: 'Paid in', value: formatAmount(totalInvestmentExpenses) },
                ] : []}
              />
              {investmentIncomes.length > 0 && (
                <section aria-label="Regular income from investments" className="wealth-card">
                  <h2 className="text-base font-semibold">Regular income</h2>
                  <ul className="-mb-2 divide-y divide-border/60">
                    {investmentIncomes.map(income => entryRow(
                      income.id, income.source_name, income.frequency || '',
                      `+${formatAmount(income.amount, income.currency || 'AED')}`, null,
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <div className="min-w-0 space-y-4 sm:space-y-6 lg:col-span-2">
              <section aria-label="Your assets" className="wealth-card">
                <h2 className="text-base font-semibold">Your assets</h2>
                <ul className="-mb-2 divide-y divide-border/60">
                  {byValue.map(asset => entryRow(
                    asset.id,
                    asset.name,
                    [
                      assetName(asset.category),
                      asset.currency !== 'AED' && `about ${formatAmount(convertToAED(asset.amount, asset.currency))}`,
                      asset.appreciation_rate && `${asset.appreciation_rate > 0 ? '+' : ''}${asset.appreciation_rate}% a year`,
                      asset.purchase_date && `bought ${format(localDay(asset.purchase_date), 'MMM yyyy')}`,
                    ].filter(Boolean).join(' · '),
                    formatAmount(asset.amount, asset.currency),
                    <RowMenu name={asset.name} onEdit={() => setEditingAsset(asset)} onDelete={() => deleteAsset.mutateAsync(asset.id)} />,
                    CATEGORY_ICONS[asset.category] || Wallet,
                  ))}
                </ul>
              </section>

              {investmentTransactions.length > 0 && (
                <section aria-label="Money in and out" className="wealth-card">
                  <h2 className="text-base font-semibold">Money in and out</h2>
                  <ul className="-mb-2 divide-y divide-border/60">
                    {[...investmentTransactions]
                      .sort((a, b) => localDay(b.transaction_date).getTime() - localDay(a.transaction_date).getTime())
                      .map(transaction => entryRow(
                        transaction.id,
                        transaction.description || transaction.category,
                        format(localDay(transaction.transaction_date), 'd MMM yyyy'),
                        `${transaction.type === 'income' ? '+' : '-'}${formatAmount(transaction.amount, transaction.currency || 'AED')}`,
                        <RowMenu
                          name={transaction.description || transaction.category}
                          onEdit={() => setEditingTransaction(transaction)}
                          onDelete={() => deleteTransaction.mutateAsync(transaction.id)}
                        />,
                      ))}
                  </ul>
                </section>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Edit Transaction Dialog */}
      <EditTransactionDialog
        open={!!editingTransaction}
        onOpenChange={(open) => !open && setEditingTransaction(null)}
        transaction={editingTransaction}
        onSave={handleSaveTransaction}
      />

      {adding && <AssetDialog onClose={() => setAdding(false)} />}
      {editingAsset && <AssetDialog asset={editingAsset} onClose={() => setEditingAsset(null)} />}
    </div>
  );
};

export default Investments;
