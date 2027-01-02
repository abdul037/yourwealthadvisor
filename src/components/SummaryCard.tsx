import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { StatValue } from '@/components/StatValue';
import { cn } from '@/lib/utils';

export interface SummaryStat {
  label: string;
  /** Formatted already. "AED" is left out here: the card's main number says it. */
  value: string;
  to?: string;
  /** "action" is for words to tap, like "Set one" */
  tone?: 'positive' | 'negative' | 'action';
}

const TONES = { positive: 'text-wealth-positive', negative: 'text-wealth-negative', action: 'text-primary' };

const withoutCode = (value: string) => value.replace(/^([+-]?)[A-Z]{3}\s/, '$1');

/** Up to three figures side by side, all in the same size. They wrap only when one is too long. */
export function SummaryStats({ stats, className }: { stats: SummaryStat[]; className?: string }) {
  const longest = Math.max(...stats.map(stat => withoutCode(stat.value).length));
  return (
    <div
      className={cn('stat-grid', className)}
      style={{ '--stat-min': `${Math.max(4.5, longest * 0.47)}rem` } as CSSProperties}
    >
      {stats.map(({ label, value, to, tone }) => {
        const content = (
          <>
            <span className="block text-xs text-muted-foreground">{label}</span>
            <span
              className={cn('stat-value block font-semibold', tone && TONES[tone])}
              style={{ '--stat-length': longest } as CSSProperties}
            >
              {withoutCode(value)}
            </span>
          </>
        );
        return to ? (
          <Link
            key={label}
            to={to}
            className="stat-box tap-area rounded-lg transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {content}
          </Link>
        ) : (
          <div key={label} className="stat-box">{content}</div>
        );
      })}
    </div>
  );
}

interface SummaryCardProps {
  label: string;
  value: string;
  tone?: SummaryStat['tone'];
  /** A word about the number, right under it */
  note?: ReactNode;
  stats?: SummaryStat[];
  /** Between the number and the figures, such as a progress bar */
  children?: ReactNode;
  className?: string;
}

/** How every money page starts: one number that answers its question, then what is behind it. */
export function SummaryCard({ label, value, tone, note, stats = [], children, className }: SummaryCardProps) {
  return (
    <section aria-label={label} className={cn('wealth-card', className)}>
      <div className="stat-box">
        <p className="text-sm text-muted-foreground">{label}</p>
        <StatValue as="h2" className={cn('mt-1 font-bold tracking-tight [--stat-max:2.5rem]', tone && TONES[tone])}>
          {value}
        </StatValue>
        {note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}
      </div>
      {children && <div className="mt-3">{children}</div>}
      {stats.length > 0 && <SummaryStats stats={stats} className="mt-4 border-t border-border/60 pt-4" />}
    </section>
  );
}
