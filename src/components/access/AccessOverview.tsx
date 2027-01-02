import { Check, ChevronRight, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useAppModules } from '@/hooks/useAppModules';
import { useSubscription } from '@/hooks/useSubscription';
import { isHiddenSection } from '@/lib/navigation';

type Module = ReturnType<ReturnType<typeof useAppModules>['getModulesWithAccess']>[number];

/** What the person's plan includes, and what a bigger one would add. */
export function AccessOverview() {
  const { getModulesWithAccess, loading } = useAppModules();
  const { currentTier } = useSubscription();
  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  const live = getModulesWithAccess().filter(m => m.is_live && (!m.route || !isHiddenSection(m.route)));
  const included = live.filter(m => m.hasAccess);
  const locked = live.filter(m => !m.hasAccess);
  const plan = currentTier?.display_name || 'Free';

  const row = (module: Module, open: boolean) => {
    const Icon = open ? Check : Lock;
    const content = (
      <>
        <Icon className={open ? 'h-4 w-4 shrink-0 text-wealth-positive' : 'h-4 w-4 shrink-0 text-muted-foreground'} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{module.display_name}</span>
          {module.description && <span className="line-clamp-2 block text-xs text-muted-foreground">{module.description}</span>}
        </span>
      </>
    );
    return (
      <li key={module.id}>
        {open && module.route ? (
          <Link to={module.route} className="flex min-h-12 items-center gap-3 py-2 transition-opacity hover:opacity-80">
            {content}
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        ) : (
          <div className="flex min-h-12 items-center gap-3 py-2">{content}</div>
        )}
      </li>
    );
  };

  return (
    <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
      <section aria-label="Included in your plan" className="wealth-card">
        <h2 className="text-base font-semibold">In your {plan} plan</h2>
        {included.length > 0 ? (
          <ul className="-mb-2 mt-1 divide-y divide-border/60">{included.map(module => row(module, true))}</ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">Everything you see in the app is included.</p>
        )}
      </section>
      {locked.length > 0 && (
        <section aria-label="In a bigger plan" className="wealth-card">
          <h2 className="text-base font-semibold">In a bigger plan</h2>
          <ul className="-mb-2 mt-1 divide-y divide-border/60">{locked.map(module => row(module, false))}</ul>
        </section>
      )}
    </div>
  );
}
