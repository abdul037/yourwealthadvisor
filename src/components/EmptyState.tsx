import { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionPath?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  secondaryActionPath?: string;
  onSecondaryAction?: () => void;
  variant?: 'card' | 'inline';
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionPath,
  onAction,
  secondaryActionLabel,
  secondaryActionPath,
  onSecondaryAction,
  variant = 'card',
  className,
}: EmptyStateProps) {
  const action = (label: string, path: string | undefined, onClick: (() => void) | undefined, secondary: boolean) => {
    const look = secondary ? 'outline' : 'default';
    if (path) return <Button asChild variant={look}><Link to={path}>{label}</Link></Button>;
    return onClick ? <Button variant={look} onClick={onClick}>{label}</Button> : null;
  };

  const content = (
    <div className={cn('flex flex-col items-center px-4 py-8 text-center', className)}>
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="mb-1 text-lg font-semibold">{title}</h2>
      <p className="mb-5 max-w-sm text-sm text-muted-foreground">{description}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {actionLabel && action(actionLabel, actionPath, onAction, false)}
        {secondaryActionLabel && action(secondaryActionLabel, secondaryActionPath, onSecondaryAction, true)}
      </div>
    </div>
  );

  if (variant === 'inline') {
    return content;
  }

  return (
    <Card>
      <CardContent className="p-0">
        {content}
      </CardContent>
    </Card>
  );
}
