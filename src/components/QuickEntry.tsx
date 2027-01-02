import { useState } from 'react';
import { AssetForm } from '@/components/AssetDialog';
import { ChoiceBar } from '@/components/ChoiceBar';
import { IncomeDialog } from '@/components/IncomeDialog';
import { InOwnWords } from '@/components/InOwnWords';
import { TransactionForm } from '@/components/TransactionForm';
import { ParsedAsset, useAssetParser } from '@/hooks/useAssetParser';
import { useIncomes } from '@/hooks/useIncomes';
import { usePartners } from '@/hooks/usePartners';
import { ParsedTransaction, useTransactionParser } from '@/hooks/useTransactionParser';
import { incomeColumns } from '@/lib/incomeData';

export type EntryKind = 'expense' | 'income' | 'asset';

const KINDS: { value: EntryKind; label: string; example: string }[] = [
  { value: 'expense', label: 'Money out', example: 'Spent 120 on groceries' },
  { value: 'income', label: 'Money in', example: 'Got a bonus of 5000' },
  { value: 'asset', label: 'Asset', example: 'My gold is worth 15000' },
];

// Words for things people own. "Gold 2oz 15000" reads like spending, but is more likely something they have.
const OWNED = /\b(gold|stocks?|shares?|crypto|bitcoin|btc|eth|ethereum|etf|bonds?|property|real estate|land|portfolio|provident fund|mutual fund|fixed deposit)\b/i;

interface QuickEntryProps {
  startWith?: EntryKind;
  onSuccess?: () => void;
}

/** The quickest way to add something: what it is, then one short form. */
export function QuickEntry({ startWith = 'expense', onSuccess }: QuickEntryProps) {
  const [kind, setKind] = useState(startWith);
  const [regular, setRegular] = useState(false);
  // What a sentence was understood as. A new number starts the form again with those values.
  const [filled, setFilled] = useState<{ round: number; text?: string; transaction?: ParsedTransaction; asset?: ParsedAsset }>({ round: 0 });
  const transactionParser = useTransactionParser();
  const assetParser = useAssetParser();
  const { addIncome } = useIncomes();
  const { partners } = usePartners();
  const parser = kind === 'asset' ? assetParser : transactionParser;

  const fillIn = async (text: string, as: EntryKind) => {
    if (as === 'asset') {
      const asset = await assetParser.parse(text);
      if (asset) setFilled(last => ({ round: last.round + 1, asset }));
      return Boolean(asset);
    }
    const transaction = await transactionParser.parse(text);
    if (!transaction) return false;
    setKind(transaction.type === 'income' ? 'income' : 'expense');
    setFilled(last => ({ round: last.round + 1, text, transaction }));
    return true;
  };

  const change = (next: EntryKind) => {
    setKind(next);
    setFilled(last => (last.transaction || last.asset ? { round: last.round + 1 } : last));
  };

  const mayBeOwned = kind === 'expense' && filled.text && OWNED.test(filled.text);

  return (
    <div className="space-y-4">
      <ChoiceBar label="What to add" options={KINDS} value={kind} onChange={change} />

      {mayBeOwned && (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 py-1 pl-3 text-sm">
          <span>Is this something you own?</span>
          <button
            type="button"
            className="tap-height px-3 font-medium text-primary"
            onClick={() => { const text = filled.text!; change('asset'); fillIn(text, 'asset'); }}
          >
            Add it as an asset
          </button>
        </div>
      )}

      {kind === 'asset' ? (
        <AssetForm key={`asset-${filled.round}`} start={filled.asset} onDone={() => onSuccess?.()} />
      ) : (
        <TransactionForm key={`money-${filled.round}`} type={kind} start={filled.transaction} onSuccess={onSuccess} />
      )}

      {kind === 'income' && (
        <p className="text-center text-sm text-muted-foreground">
          Comes in every month?{' '}
          <button type="button" onClick={() => setRegular(true)} className="tap-area font-medium text-primary underline-offset-4 hover:underline">
            Add it as regular income
          </button>
        </p>
      )}

      <InOwnWords
        key={kind === 'asset' ? 'asset' : 'money'}
        example={KINDS.find(k => k.value === kind)!.example}
        isLoading={parser.isLoading}
        error={parser.error}
        onSubmit={text => fillIn(text, kind)}
      />

      {regular && (
        <IncomeDialog
          partners={partners}
          onClose={() => setRegular(false)}
          onSave={async income => {
            await addIncome.mutateAsync(incomeColumns(income));
            onSuccess?.();
          }}
        />
      )}
    </div>
  );
}
