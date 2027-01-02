import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Link2Off, Loader2, Users } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { FormError } from '@/components/FormError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUserProfile } from '@/hooks/useUserProfile';
import { supabase } from '@/integrations/supabase/client';

/** Opened from an invite link: say who you are in the group, and you're in. */
export default function JoinSplitGroup() {
  const { inviteCode = '' } = useParams<{ inviteCode: string }>();
  // Older links have the group's name in front: "dubai-trip-tharwanet-abc123".
  const code = inviteCode.split('-').pop() ?? '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, profile, isAuthenticated, loading } = useUserProfile();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState<string | null>(null);

  const invite = useQuery({
    queryKey: ['split-invite', code, user?.id],
    enabled: isAuthenticated,
    queryFn: async () => {
      const [group, places] = await Promise.all([
        supabase.rpc('get_group_by_invite_code', { p_invite_code: code }).maybeSingle(),
        supabase.rpc('get_open_places_by_invite_code', { p_invite_code: code }),
      ]);
      if (group.error) throw group.error;
      if (places.error) throw places.error;
      return group.data ? { name: group.data.name, places: places.data ?? [] } : null;
    },
  });

  const join = async (who: { p_member_id: string } | { p_name: string }) => {
    setError(null);
    setJoining('p_member_id' in who ? who.p_member_id : 'new');
    const { data, error: problem } = await supabase.rpc('join_expense_group', { p_invite_code: code, ...who });
    if (problem) {
      setError(problem.message);
      setJoining(null);
      invite.refetch();
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['split-groups'] });
    navigate(`/split/${data}`, { replace: true });
  };

  const myName = name ?? profile?.full_name ?? '';
  const handleNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!myName.trim()) return setError('Enter your name.');
    join({ p_name: myName.trim() });
  };

  const content = () => {
    if (loading || (isAuthenticated && invite.isPending)) {
      return <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" aria-label="Loading" />;
    }
    if (!isAuthenticated) {
      return (
        <EmptyState
          icon={Users}
          title="You're invited to split costs"
          description="Sign in or make a free account, and you come straight back here."
          actionLabel="Sign in to join"
          actionPath={`/auth?redirect=/split/join/${inviteCode}`}
        />
      );
    }
    if (!invite.data) {
      return invite.isError ? (
        <EmptyState icon={Link2Off} title="This didn't load" description="Check your internet connection." actionLabel="Try again" onAction={() => invite.refetch()} />
      ) : (
        <EmptyState icon={Link2Off} title="This link doesn't work" description="Ask the person who sent it for a new one." actionLabel="Go to my groups" actionPath="/split" />
      );
    }
    const { name: groupName, places } = invite.data;
    return (
      <section className="wealth-card">
        <h1 className="break-words text-xl font-bold tracking-tight">Join {groupName}</h1>
        {places.length > 0 && (
          <>
            <p className="mt-1 text-sm text-muted-foreground">Which one are you?</p>
            <ul className="mt-2 divide-y divide-border/60">
              {places.map(place => (
                <li key={place.id}>
                  <button
                    type="button"
                    onClick={() => join({ p_member_id: place.id })}
                    disabled={joining !== null}
                    className="flex min-h-14 w-full items-center gap-3 py-2 text-left transition-opacity hover:opacity-80 disabled:opacity-50"
                  >
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
                      {place.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 break-words text-sm font-medium">{place.name}</span>
                    {joining === place.id
                      ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                      : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <form onSubmit={handleNew} className={places.length > 0 ? 'mt-3 space-y-3 border-t border-border/60 pt-4' : 'mt-4 space-y-3'} noValidate>
          <div className="space-y-2">
            <Label htmlFor="join-name">{places.length > 0 ? 'Not in the list? Your name' : 'Your name'}</Label>
            <Input id="join-name" value={myName} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="name" />
          </div>
          <FormError message={error} />
          <Button type="submit" variant={places.length > 0 ? 'secondary' : 'default'} className="w-full" disabled={joining !== null}>
            {joining === 'new' ? 'Joining...' : places.length > 0 ? 'Join as someone new' : 'Join'}
          </Button>
        </form>
      </section>
    );
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-4">
        {content()}
        <p className="text-center text-sm text-muted-foreground">
          <Link to="/" className="tap-area hover:text-foreground hover:underline underline-offset-4">Tharwa Net</Link>
        </p>
      </div>
    </main>
  );
}
