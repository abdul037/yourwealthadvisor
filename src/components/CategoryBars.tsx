import { useState } from 'react';
import { CategoryIcon } from '@/components/CategoryIcon';
import { useFormattedCurrency } from '@/components/FormattedCurrency';

interface CategoryBarsProps {
  title: string;
  /** Amounts in AED by name */
  totals: Record<string, number>;
  icons?: boolean;
}

const SHOWN = 5;

/** Which parts are the largest: a row each, longest bar first. */
export function CategoryBars({ title, totals, icons = true }: CategoryBarsProps) {
  const { formatAmount } = useFormattedCurrency();
  const [showAll, setShowAll] = useState(false);

  const rows = Object.entries(totals).filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, [, value]) => sum + value, 0);
  const largest = rows[0]?.[1] ?? 0;

  return (
    <section aria-label={title} className="wealth-card">
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {rows.length === 0 && <p className="py-4 text-sm text-muted-foreground">Nothing this month yet.</p>}
      <ul className="space-y-3">
        {rows.slice(0, showAll ? undefined : SHOWN).map(([name, value]) => (
          <li key={name} className="flex items-center gap-3">
            {icons && <CategoryIcon category={name} />}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium">{name}</span>
                <span className="shrink-0 tabular-nums">
                  {formatAmount(value)}
                  <span className="ml-2 inline-block w-8 text-right text-xs text-muted-foreground">
                    {Math.round((value / total) * 100)}%
                  </span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-muted" aria-hidden="true">
                <div className="h-full min-w-1.5 rounded-full bg-primary" style={{ width: `${(value / largest) * 100}%` }} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      {rows.length > SHOWN && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="tap-area mt-4 w-full text-center text-sm font-medium text-primary hover:underline underline-offset-4"
        >
          {showAll ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      )}
    </section>
  );
}
