import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format, parseISO } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Slider } from '@/components/ui/slider';
import { SummaryStats } from '@/components/SummaryCard';
import { useFormattedCurrency } from '@/components/FormattedCurrency';
import { calculatePayoffProjection, calculateTotalInterest, Debt, isPaidOff } from '@/lib/debtData';

interface PayoffCalculatorProps {
  debt: Debt;
  onClose: () => void;
}

const tick = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 };
const shortAmount = (value: number) => (value >= 1000 ? `${Number((value / 1000).toFixed(1))}k` : `${Math.round(value)}`);

/** "2 years 3 months" */
const duration = (months: number) => {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years > 0 && `${years} ${years === 1 ? 'year' : 'years'}`, rest > 0 && `${rest} ${rest === 1 ? 'month' : 'months'}`]
    .filter(Boolean).join(' ') || 'the same time';
};

/** What paying a bit more each month does to one debt. */
export function PayoffCalculator({ debt, onClose }: PayoffCalculatorProps) {
  const { formatAmount } = useFormattedCurrency();
  const [extra, setExtra] = useState(0);

  // Far enough to clear a small debt in a few months, in round steps.
  const most = Math.min(5000, Math.max(500, Math.ceil(debt.currentBalance / 3 / 500) * 500));
  const asNow = calculatePayoffProjection(debt, 0);
  const faster = calculatePayoffProjection(debt, extra);
  const plan = extra > 0 ? faster : asNow;
  const done = isPaidOff(plan);
  const interest = calculateTotalInterest(plan);
  const doneBy = done ? format(parseISO(plan[plan.length - 1].date), 'MMM yyyy') : 'Never';

  // One point for today and then one for each month, thinned out for long loans.
  const length = Math.max(asNow.length, faster.length);
  const step = Math.max(1, Math.ceil(length / 60));
  const points = Array.from({ length: Math.floor(length / step) + 1 }, (_, i) => i * step).map(month => ({
    month,
    asNow: month === 0 ? debt.currentBalance : asNow[month - 1]?.balance ?? 0,
    faster: month === 0 ? debt.currentBalance : faster[month - 1]?.balance ?? 0,
  }));
  const monthName = (month: number) => (month === 0 ? 'Today' : format(parseISO((asNow[month - 1] ?? faster[month - 1]).date), 'MMM yyyy'));

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pay off {debt.name} faster</DialogTitle>
        </DialogHeader>
        <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted-foreground" id="extra-label">Extra each month</p>
        <p className="text-lg font-semibold tabular-nums">{formatAmount(extra)}</p>
      </div>
      <Slider
        aria-labelledby="extra-label"
        value={[extra]}
        min={0}
        max={most}
        step={most <= 1000 ? 50 : 100}
        onValueChange={([value]) => setExtra(value)}
        className="my-3 cursor-pointer"
      />

      <p className="text-sm" aria-live="polite">
        {!done
          ? `${formatAmount(debt.monthlyPayment + extra)} a month doesn't cover the interest, so this debt is not getting smaller.`
          : extra === 0
            ? 'Move the slider to see what paying a bit more does.'
            : !isPaidOff(asNow)
              ? 'With this extra, the debt does go away.'
              : <>You're done <strong>{duration(asNow.length - faster.length)} sooner</strong> and keep{' '}
                  <strong>{formatAmount(Math.round(calculateTotalInterest(asNow) - interest))}</strong> you'd have paid in interest.</>}
      </p>

      {done && (
        <SummaryStats
          className="mt-4 border-t border-border/60 pt-4"
          stats={[
            { label: 'Debt free', value: doneBy },
            { label: 'Interest still to pay', value: formatAmount(Math.round(interest)) },
          ]}
        />
      )}

      {done && (
        <>
          <div className="mt-4 h-44" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 4, right: 4, left: -12, bottom: 0 }} accessibilityLayer={false}>
                <CartesianGrid stroke="hsl(var(--border) / 0.6)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={tick}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={48}
                  tickFormatter={monthName}
                />
                <YAxis tick={tick} axisLine={false} tickLine={false} width={48} tickCount={4} tickFormatter={shortAmount} />
                <Tooltip
                  content={({ active, payload }) => active && payload?.length ? (
                    <div className="rounded-lg border border-border bg-card px-3 py-2 text-sm shadow-lg">
                      <p className="text-xs text-muted-foreground">{monthName(payload[0].payload.month)}</p>
                      {extra > 0 && <p>With extra: <span className="font-semibold tabular-nums">{formatAmount(Math.round(payload[0].payload.faster))}</span></p>}
                      <p>As now: <span className="font-semibold tabular-nums">{formatAmount(Math.round(payload[0].payload.asNow))}</span></p>
                    </div>
                  ) : null}
                />
                <Area dataKey={extra > 0 ? 'faster' : 'asNow'} stroke="hsl(var(--primary))" strokeWidth={2} fill="hsl(var(--primary) / 0.15)" isAnimationActive={false} />
                {extra > 0 && (
                  <Area dataKey="asNow" stroke="hsl(var(--muted-foreground))" strokeWidth={2} strokeDasharray="4 4" fill="none" isAnimationActive={false} />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {extra > 0 && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-primary" />With the extra</span>
              <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-muted-foreground" />As now</span>
            </div>
          )}
        </>
      )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
