import { Children, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface StatValueProps {
  children: ReactNode;
  className?: string;
  as?: 'p' | 'h2';
}

/**
 * The main number in a tile. It stays on one line and is as large as the tile
 * (the nearest .stat-box) has room for, so long amounts never run out of it.
 */
export function StatValue({ children, className, as: Tag = 'p' }: StatValueProps) {
  const length = Children.toArray(children).join('').length || 1;
  return (
    <Tag className={cn('stat-value', className)} style={{ '--stat-length': length } as CSSProperties}>
      {children}
    </Tag>
  );
}
