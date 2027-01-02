import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ChevronDown } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useAppModules, type AppModule } from '@/hooks/useAppModules';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { isHiddenSection } from '@/lib/navigation';
import { getCurrentUser } from '@/lib/session';
import { cn } from '@/lib/utils';

const PLANS = [
  { value: 'free', label: 'Everyone' },
  { value: 'plus', label: 'Plus' },
  { value: 'premium', label: 'Premium' },
];

/** What a line in the history says happened, for example "switched off". */
const inWords = (action: string, changes: Json | null) => {
  const change = changes as { is_live?: { to?: boolean }; required_tier?: { to?: string } } | null;
  if (change?.is_live && typeof change.is_live === 'object') return change.is_live.to ? 'switched on' : 'switched off';
  if (change?.required_tier && typeof change.required_tier === 'object') {
    return `now for ${(PLANS.find(({ value }) => value === change.required_tier?.to)?.label ?? 'another plan').toLowerCase()}`;
  }
  return action;
};

/** Which pages the app shows, and the plan each one needs. */
export function ModuleManager({ canChange }: { canChange: boolean }) {
  const { modules, updateModule, loading } = useAppModules();
  const [saving, setSaving] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const history = useQuery({
    queryKey: ['module-history'],
    enabled: showHistory,
    queryFn: async () => {
      const { data, error } = await supabase.from('module_audit_log').select('*').order('performed_at', { ascending: false }).limit(30);
      if (error) throw error;
      return data;
    },
  });

  const save = async (module: AppModule, change: { is_live: boolean } | { required_tier: string }, done: string) => {
    setSaving(module.id);
    const { success } = await updateModule(module.id, change);
    setSaving(null);
    if (!success) {
      toast({ title: 'That was not saved', description: 'Try again in a moment.', variant: 'destructive' });
      return;
    }
    toast({ title: `${module.display_name} ${done}` });

    const user = await getCurrentUser();
    const [field, to] = Object.entries(change)[0];
    const { error } = await supabase.from('module_audit_log').insert({
      module_id: module.id,
      module_name: module.name,
      action: 'updated',
      changes: { [field]: { from: module[field as 'is_live' | 'required_tier'], to } },
      performed_by: user?.id,
    });
    if (error) console.error('The change was saved, but not added to the history:', error);
    else if (showHistory) history.refetch();
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <div className="space-y-4 sm:space-y-6">
      <section aria-label="Pages of the app" className="wealth-card">
        <h2 className="text-base font-semibold">What people see</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {canChange ? 'Changes count for everyone, right away.' : 'Only an admin can change this.'}
        </p>
        <ul className="-mb-2 mt-2 divide-y divide-border/60">
          {modules.map(module => {
            const isLeftOut = module.route !== null && isHiddenSection(module.route);
            return (
              <li key={module.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className={cn('break-words text-sm font-medium', !module.is_live && 'text-muted-foreground')}>{module.display_name}</p>
                  <p className="text-xs text-muted-foreground">{isLeftOut ? 'Left out of the first release' : module.description}</p>
                </div>
                {!isLeftOut && (
                  <>
                    <Select
                      value={module.required_tier}
                      onValueChange={tier => save(module, { required_tier: tier }, `is now for ${(PLANS.find(({ value }) => value === tier)?.label ?? tier).toLowerCase()}`)}
                      disabled={!canChange || saving === module.id}
                    >
                      <SelectTrigger aria-label={`Who can use ${module.display_name}`} className="w-28 shrink-0"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PLANS.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Switch
                      aria-label={`Show ${module.display_name}`}
                      checked={module.is_live}
                      onCheckedChange={isOn => save(module, { is_live: isOn }, isOn ? 'is shown again' : 'is hidden now')}
                      disabled={!canChange || saving === module.id}
                      className="tap-area shrink-0"
                    />
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {canChange && (
        <section aria-label="History" className="wealth-card">
          <button type="button" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)} className="tap-height flex w-full items-center justify-between text-left">
            <span className="text-base font-semibold">History</span>
            <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', showHistory && 'rotate-180')} />
          </button>
          {showHistory && (
            history.isLoading ? <Skeleton className="mt-3 h-16 rounded-lg" />
              : history.isError ? <p className="mt-2 text-sm text-muted-foreground">The history didn't load.</p>
                : !history.data?.length ? <p className="mt-2 text-sm text-muted-foreground">Nothing was changed yet.</p>
                  : (
                    <ul className="-mb-2 mt-2 divide-y divide-border/60">
                      {history.data.map(entry => (
                        <li key={entry.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                          <span className="min-w-0 break-words">
                            <span className="font-medium">{modules.find(({ name }) => name === entry.module_name)?.display_name ?? entry.module_name}</span>{' '}
                            <span className="text-muted-foreground">{inWords(entry.action, entry.changes)}</span>
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">{format(new Date(entry.performed_at), 'd MMM yyyy')}</span>
                        </li>
                      ))}
                    </ul>
                  )
          )}
        </section>
      )}
    </div>
  );
}
