import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Loader2, Search, Users } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import type { AppRole } from '@/hooks/useUserRole';
import { supabase } from '@/integrations/supabase/client';
import { getCurrentUser } from '@/lib/session';

interface Person {
  id: string;
  name: string;
  joined: string;
  role: AppRole;
  plan: string;
  isMe: boolean;
}

/** From most to least: someone with several roles counts as the first one. */
const ROLES: { value: AppRole; label: string; means: string }[] = [
  { value: 'admin', label: 'Admin', means: 'They will see everyone who uses the app, and can change roles and which pages are shown.' },
  { value: 'moderator', label: 'Moderator', means: 'They will see which pages are shown, but cannot change them.' },
  { value: 'user', label: 'User', means: 'They will only see their own money, like everyone else.' },
];

const loadPeople = async (): Promise<Person[]> => {
  const [me, profiles, roles, plans] = await Promise.all([
    getCurrentUser(),
    supabase.from('profiles').select('id, full_name, created_at').order('created_at', { ascending: false }),
    supabase.from('user_roles').select('user_id, role'),
    supabase.from('user_subscriptions').select('user_id, subscription_tiers(display_name)'),
  ]);
  const problem = profiles.error ?? roles.error ?? plans.error;
  if (problem) throw problem;

  return profiles.data.map(profile => {
    const theirs = roles.data.filter(row => row.user_id === profile.id).map(row => row.role);
    const plan = plans.data.find(row => row.user_id === profile.id)?.subscription_tiers as { display_name?: string } | null | undefined;
    return {
      id: profile.id,
      name: profile.full_name?.trim() || `No name (${profile.id.slice(0, 8)})`,
      joined: profile.created_at,
      role: ROLES.find(({ value }) => theirs.includes(value))?.value ?? 'user',
      plan: plan?.display_name ?? 'Free',
      isMe: profile.id === me?.id,
    };
  });
};

export function UserList() {
  const { data: people = [], isLoading, isError, refetch } = useQuery({ queryKey: ['admin-people'], queryFn: loadPeople });
  const [search, setSearch] = useState('');
  const [change, setChange] = useState<{ person: Person; role: AppRole } | null>(null);
  const [saving, setSaving] = useState(false);

  const found = people.filter(person => person.name.toLowerCase().includes(search.trim().toLowerCase()) || person.id.startsWith(search.trim()));
  const newRole = ROLES.find(({ value }) => value === change?.role);

  const saveRole = async () => {
    if (!change) return;
    const { person, role } = change;
    setSaving(true);
    // The new role first: if the second step fails, nobody is left with less than before.
    const added = role === 'user' ? { error: null } : await supabase
      .from('user_roles')
      .upsert({ user_id: person.id, role }, { onConflict: 'user_id,role' });
    const removed = added.error ? added : await supabase
      .from('user_roles')
      .delete()
      .eq('user_id', person.id)
      .in('role', ROLES.map(({ value }) => value).filter(value => value !== role && value !== 'user'));
    setSaving(false);
    await refetch();
    if (removed.error) {
      toast({ title: 'The role was not changed', description: 'Try again in a moment.', variant: 'destructive' });
      return;
    }
    setChange(null);
    toast({ title: `${person.name} is now ${role === 'admin' ? 'an' : 'a'} ${role}` });
  };

  if (isLoading) return <Skeleton className="h-64 rounded-2xl" />;
  if (isError) {
    return <EmptyState icon={Users} title="The list didn't load" description="Check your internet connection." actionLabel="Try again" onAction={() => refetch()} />;
  }

  return (
    <section aria-label="People who use the app" className="wealth-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{people.length === 1 ? '1 person' : `${people.length} people`}</h2>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Search by name" placeholder="Search by name" value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
      </div>

      <ul className="-mb-2 mt-2 divide-y divide-border/60">
        {found.map(person => (
          <li key={person.id} className="flex min-h-14 items-center gap-3 py-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
              {person.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-medium">
                {person.name}
                {person.isMe && <span className="font-normal text-muted-foreground"> (you)</span>}
              </p>
              <p className="text-xs text-muted-foreground">{person.plan} plan · since {format(new Date(person.joined), 'd MMM yyyy')}</p>
            </div>
            {person.isMe ? (
              // Taking away your own role would lock you out of this page.
              <p className="shrink-0 pr-3 text-sm text-muted-foreground">{ROLES.find(({ value }) => value === person.role)?.label}</p>
            ) : (
              <Select value={person.role} onValueChange={role => setChange({ person, role: role as AppRole })}>
                <SelectTrigger aria-label={`Role of ${person.name}`} className="w-32 shrink-0"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </li>
        ))}
        {found.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Nobody with that name.</li>}
      </ul>

      <AlertDialog open={change !== null} onOpenChange={open => { if (!open && !saving) setChange(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Make {change?.person.name} {change?.role === 'admin' ? 'an' : 'a'} {change?.role}?</AlertDialogTitle>
            <AlertDialogDescription>{newRole?.means}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <Button onClick={saveRole} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Change role
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
