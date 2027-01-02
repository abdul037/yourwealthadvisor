import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  /** Left out on phones, where the page itself should start as high as possible. */
  description?: string;
  /** Sit beside the title, so a main action never takes a row of its own. */
  actions?: React.ReactNode;
  /** For a page inside another one: the way back */
  back?: { to: string; label: string };
  className?: string;
}

export function PageHeader({ title, description, actions, back, className }: PageHeaderProps) {
  return (
    <div className={cn('mb-4 flex min-h-10 items-center justify-between gap-3 sm:mb-8', className)}>
      {back && (
        <Link
          to={back.to}
          aria-label={back.label}
          className="tap-area -ml-2 -mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className={cn('text-2xl font-bold tracking-tight sm:text-3xl', back && 'line-clamp-2 break-words')}>{title}</h1>
        {description && (
          <p className="mt-1 hidden text-muted-foreground sm:block">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
