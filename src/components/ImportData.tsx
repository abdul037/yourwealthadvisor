import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, Upload } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/FormError';
import { ChoiceBar } from '@/components/ChoiceBar';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { toast } from '@/hooks/use-toast';
import { findOrCreateEarner } from '@/hooks/useIncomes';
import { useUserProfile } from '@/hooks/useUserProfile';
import { supabase } from '@/integrations/supabase/client';
import { assetName } from '@/lib/portfolioData';
import { DEBT_TYPES } from '@/lib/debtData';
import { INCOME_TYPES } from '@/lib/incomeData';
import { exampleFile, IMPORT_KINDS, ImportKind, ImportRow, liquidityOf, readImportFile } from '@/lib/importFile';

const KINDS = Object.keys(IMPORT_KINDS) as ImportKind[];
const SHOWN = 20;

/** Saves everything in one go: either all rows are in, or none. */
async function saveRows(kind: ImportKind, rows: ImportRow[], userId: string) {
  switch (kind) {
    case 'expenses':
      return supabase.from('transactions').insert(rows.map(row => ({
        user_id: userId,
        type: 'expense',
        category: row.category,
        description: row.name || null,
        amount: row.amount,
        currency: row.currency,
        transaction_date: row.date!,
      })));
    case 'income': {
      const partner_id = await findOrCreateEarner(userId);
      return supabase.from('income_sources').insert(rows.map(row => ({
        user_id: userId,
        partner_id,
        source_name: row.name,
        source_type: row.category,
        amount: row.amount,
        currency: row.currency,
        frequency: row.frequency,
      })));
    }
    case 'assets':
      return supabase.from('assets').insert(rows.map(row => ({
        user_id: userId,
        name: row.name,
        category: row.category,
        amount: row.amount,
        currency: row.currency,
        liquidity_level: liquidityOf(row.category),
      })));
    case 'debts':
      return supabase.from('debts').insert(rows.map(row => ({
        user_id: userId,
        name: row.name,
        type: row.category,
        principal: row.amount,
        current_balance: row.amount,
        currency: row.currency,
        interest_rate: row.interestRate,
        minimum_payment: row.monthlyPayment,
      })));
  }
}

const QUERY_KEYS: Record<ImportKind, string[]> = {
  expenses: ['transactions'],
  income: ['incomes', 'partners'],
  assets: ['assets'],
  debts: ['debts'],
};

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Adds many entries at once from a file made in Excel, Google Sheets or a bank. */
export function ImportData() {
  const { user } = useUserProfile();
  const queryClient = useQueryClient();
  const { formatAmount } = useFormattedCurrency();
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<ImportKind>('expenses');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { one, many, columns } = IMPORT_KINDS[kind];
  const ready = rows.filter(row => !row.problem);
  const problems = rows.filter(row => row.problem);

  const clear = () => { setRows([]); setError(null); };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so that the same file can be chosen again after a correction
    if (!file) return;
    clear();
    if (/\.(xlsx?|numbers|pdf)$/i.test(file.name)) {
      return setError('This is not a CSV file. Open it and save it as CSV first.');
    }
    const result = readImportFile(await file.text(), kind);
    setRows(result.rows);
    setError(result.error ?? null);
  };

  const downloadExample = () => {
    const url = URL.createObjectURL(new Blob([exampleFile(kind)], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${kind}-example.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const { error: failed } = await saveRows(kind, ready, user.id);
      if (failed) throw failed;
      QUERY_KEYS[kind].forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
      toast({ title: `${ready.length} ${ready.length === 1 ? one : many} added`, description: `You find them on the ${kind === 'assets' ? 'Investments' : kind === 'debts' ? 'Debt' : capital(kind)} page.` });
      clear();
    } catch (failed) {
      console.error('Import failed:', failed);
      setError('Nothing was added. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const categoryName = (row: ImportRow) => {
    if (kind === 'assets') return assetName(row.category);
    if (kind === 'expenses') return row.category;
    return (kind === 'income' ? INCOME_TYPES : DEBT_TYPES).find(type => type.name === row.category)?.label;
  };

  return (
    <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
      <section aria-label="Import a file" className="wealth-card">
        <h2 className="text-base font-semibold">Add many entries at once</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Use a CSV file. Excel, Google Sheets and most banks can save one.
        </p>

        <p className="mb-2 mt-4 text-sm font-medium">What is in your file?</p>
        <ChoiceBar
          label="What is in your file?"
          options={KINDS.map(value => ({ value, label: capital(value) }))}
          value={kind}
          onChange={value => { setKind(value); clear(); }}
        />
        <p className="mt-3 text-xs text-muted-foreground">
          First line of the file: <span className="text-foreground">{columns.join(', ')}</span>
        </p>

        <input ref={input} type="file" accept=".csv,text/csv" onChange={handleFile} className="hidden" aria-label={`File with ${many}`} />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => input.current?.click()} className="flex-1 gap-2">
            <Upload className="h-4 w-4" />
            Choose file
          </Button>
          <Button variant="outline" onClick={downloadExample} className="flex-1 gap-2">
            <Download className="h-4 w-4" />
            Example file
          </Button>
        </div>
        {error && <div className="mt-4"><FormError message={error} /></div>}
      </section>

      {rows.length > 0 && (
        <section aria-label="What is in the file" className="wealth-card">
          <h2 className="text-base font-semibold">
            {ready.length} {ready.length === 1 ? one : many} ready to add
          </h2>
          {problems.length > 0 && (
            <div className="mt-2 rounded-lg bg-muted/60 p-3 text-sm">
              <p className="font-medium">
                {problems.length === 1 ? "1 line can't be added:" : `${problems.length} lines can't be added:`}
              </p>
              <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                {problems.slice(0, 5).map(row => <li key={row.line}>Line {row.line}: {row.problem}</li>)}
                {problems.length > 5 && <li>and {problems.length - 5} more</li>}
              </ul>
            </div>
          )}
          <ul className="mt-2 divide-y divide-border/60">
            {ready.slice(0, SHOWN).map(row => (
              <li key={row.line} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 break-all text-sm font-medium">{row.name || row.category}</p>
                  <p className="text-xs text-muted-foreground">
                    {[row.date && format(parseISO(row.date), 'd MMM yyyy'), categoryName(row)].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums">{formatAmount(row.amount, row.currency)}</p>
              </li>
            ))}
          </ul>
          {ready.length > SHOWN && <p className="pt-2 text-xs text-muted-foreground">and {ready.length - SHOWN} more</p>}
          <div className="mt-4 flex gap-2">
            <Button variant="outline" onClick={clear} disabled={saving}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || ready.length === 0} className="flex-1">
              {saving ? 'Adding...' : `Add ${ready.length} ${ready.length === 1 ? one : many}`}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
