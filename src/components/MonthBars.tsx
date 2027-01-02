import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFormattedCurrency } from '@/components/FormattedCurrency';

interface MonthBarsProps {
  title: string;
  /** Oldest first, the month we are in last. Totals in AED. */
  months: { label: string; total: number }[];
}

const tick = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 };
const shortAmount = (value: number) => (value >= 1000 ? `${Number((value / 1000).toFixed(1))}k` : `${value}`);

/** Totals of the last months. Left out until there are two months to compare. */
export function MonthBars({ title, months: allMonths }: MonthBarsProps) {
  const { formatAmount } = useFormattedCurrency();
  // Nothing to show for the months before the first entry.
  const months = allMonths.slice(Math.max(0, allMonths.findIndex(month => month.total > 0)));
  if (months.filter(month => month.total > 0).length < 2) return null;

  return (
    <section aria-label={title} className="wealth-card">
      <h2 className="mb-4 text-base font-semibold">{title}</h2>
      <ul className="sr-only">
        {months.map(month => <li key={month.label}>{month.label}: {formatAmount(month.total)}</li>)}
      </ul>
      <div className="h-44 sm:h-56" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={months} margin={{ top: 4, right: 0, left: -12, bottom: 0 }} accessibilityLayer={false}>
            <CartesianGrid stroke="hsl(var(--border) / 0.6)" vertical={false} />
            <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} />
            <YAxis tick={tick} axisLine={false} tickLine={false} width={48} tickCount={4} tickFormatter={shortAmount} />
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted) / 0.4)' }}
              content={({ active, payload, label }) => active && payload?.length ? (
                <div className="rounded-lg border border-border bg-card px-3 py-2 text-sm shadow-lg">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="font-semibold tabular-nums">{formatAmount(Number(payload[0].value))}</p>
                </div>
              ) : null}
            />
            <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={40}>
              {months.map((month, i) => (
                <Cell key={month.label} fill={`hsl(var(--primary) / ${i === months.length - 1 ? 1 : 0.45})`} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
