import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { Asset } from '@/lib/portfolioData';

interface WhatYouOwnProps {
  assets: Asset[];
  /** Cash and bank balances, as counted in the net worth */
  cash: number;
}

/**
 * Fixed order and colours, so a kind of asset looks the same whatever else is owned. The
 * colours are at the top of src/index.css and were checked for colour-blind readers in this
 * order: keep it, or check again.
 */
const KINDS = [
  { id: 'property', label: 'Property', categories: ['Land Asset', 'TokenRE'], path: '/investments' },
  { id: 'gold', label: 'Gold', categories: ['Gold', 'DigiGold'], path: '/investments' },
  { id: 'markets', label: 'Stocks & funds', categories: ['Stocks', 'Bonds', 'Crypto', 'PF'], path: '/investments' },
  { id: 'cash', label: 'Cash & bank', categories: [], path: '/accounts' },
  { id: 'other', label: 'Other', categories: [], path: '/investments' },
] as const;

const kindOf = (category: string) =>
  KINDS.find(kind => (kind.categories as readonly string[]).includes(category))?.id ?? 'other';

const percent = (share: number) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);

/** Everything owned, by kind: one bar, and a row for each kind. */
export function WhatYouOwn({ assets, cash }: WhatYouOwnProps) {
  const { formatAmount } = useFormattedCurrency();

  const totals: Record<string, number> = { cash };
  assets.filter(asset => !asset.isCash).forEach(asset => {
    const kind = kindOf(asset.category);
    totals[kind] = (totals[kind] || 0) + asset.aedValue;
  });
  const owned = Object.values(totals).reduce((sum, value) => sum + value, 0);
  const rows = KINDS.map(kind => ({ ...kind, value: totals[kind.id] || 0 })).filter(row => row.value > 0);
  if (owned <= 0) return null;

  return (
    <section aria-label="What you own" className="wealth-card">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">What you own</h2>
        <Link to="/investments" className="tap-area text-xs font-medium text-primary hover:underline underline-offset-4">
          Manage
        </Link>
      </div>

      {/* The rows below say the same in words, so the bar is only for the eye. */}
      <div className="mb-3 flex h-2.5 gap-0.5" aria-hidden="true">
        {rows.map(row => (
          <div
            key={row.id}
            title={`${row.label}: ${formatAmount(row.value)} (${percent(row.value / owned)})`}
            className="min-w-1 first:rounded-l-full last:rounded-r-full"
            style={{ flexGrow: row.value, flexBasis: 0, backgroundColor: `hsl(var(--own-${row.id}))` }}
          />
        ))}
      </div>

      <ul className="-mb-2 divide-y divide-border/60">
        {rows.map(row => (
          <li key={row.id}>
            <Link to={row.path} className="flex min-h-12 items-center gap-3 py-2 transition-opacity hover:opacity-80">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: `hsl(var(--own-${row.id}))` }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 break-words text-sm">{row.label}</span>
              <span className="text-right text-sm font-medium tabular-nums">{formatAmount(row.value)}</span>
              <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{percent(row.value / owned)}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
