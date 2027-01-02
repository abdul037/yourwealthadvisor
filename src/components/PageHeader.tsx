import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  /** Left out on phones, where the page itself should start as high as possible. */
  description?: string;
  /** Sit beside the title, so a main action never takes a row of its own. */
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <div className={cn('mb-4 flex min-h-10 items-center justify-between gap-3 sm:mb-8', className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description && (
          <p className="mt-1 hidden text-muted-foreground sm:block">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
