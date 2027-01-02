import { useMemo, useSyncExternalStore } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { getCurrentUser } from '@/lib/session';

export type Profile = Tables<'profiles'>;

interface ProfileState {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  /** True until we know who is signed in and have tried to load their profile. */
  loading: boolean;
}

// One copy for the whole app. A page uses this hook in dozens of places; when each
// kept its own copy, each also loaded the profile itself, one after another.
let state: ProfileState = { user: null, session: null, profile: null, loading: true };
const listeners = new Set<() => void>();
let started = false;
let inFlight: { userId: string; promise: Promise<void> } | null = null;

const setState = (changes: Partial<ProfileState>) => {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
};

const loadProfile = async (userId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  let profile = data;
  if (error) {
    console.error('Error fetching profile:', error);
  } else if (!profile) {
    // Profile row missing (trigger race or first OAuth login) — create it now.
    const authUser = await getCurrentUser();
    const { data: created } = await supabase
      .from('profiles')
      .upsert({
        id: userId,
        full_name: authUser?.user_metadata?.full_name ?? null,
        avatar_url: authUser?.user_metadata?.avatar_url ?? null,
      })
      .select()
      .single();
    profile = created;
  }

  // Someone else signed in, or the person signed out, while this was loading.
  if (state.user?.id !== userId) return;
  setState(profile ? { profile, loading: false } : { loading: false });
};

const fetchProfile = (userId: string): Promise<void> => {
  if (inFlight?.userId === userId) return inFlight.promise;
  const promise = loadProfile(userId).finally(() => {
    if (inFlight?.promise === promise) inFlight = null;
  });
  inFlight = { userId, promise };
  return promise;
};

const applySession = (session: Session | null) => {
  const user = session?.user ?? null;
  if (!user) {
    setState({ user: null, session: null, profile: null, loading: false });
    return;
  }
  if (user.id === state.user?.id) {
    // Same person: a refreshed token, or the tab coming back into view.
    setState({ user, session });
    return;
  }
  setState({ user, session, profile: null, loading: true });
  // Deferred: calling Supabase inside its own auth callback can deadlock.
  setTimeout(() => void fetchProfile(user.id), 0);
};

const start = () => {
  if (started) return;
  started = true;
  supabase.auth.onAuthStateChange((_event, session) => applySession(session));
  supabase.auth.getSession().then(({ data: { session } }) => applySession(session));
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
};

const getState = () => state;

/** The profile as it is right now, for code that runs after an await. */
export const getCurrentProfile = () => state.profile;

const updateProfile = async (updates: Partial<Profile>) => {
  const { user } = state;
  if (!user) return { error: new Error('Not authenticated') };

  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', user.id)
    .select()
    .single();

  if (!error && data && state.user?.id === user.id) setState({ profile: data });

  return { data, error };
};

const completeOnboarding = () => updateProfile({ onboarding_completed: true });

const refetchProfile = async () => {
  // A load that is already running may have started before the caller's change.
  if (inFlight) await inFlight.promise;
  if (state.user) await fetchProfile(state.user.id);
};

const getDisplayName = ({ user, profile }: ProfileState): string | null => {
  // First name only
  const fullName: string | undefined = profile?.full_name || user?.user_metadata?.full_name;
  if (fullName) return fullName.split(' ')[0];
  return user?.email ? user.email.split('@')[0] : null;
};

export function useUserProfile() {
  const current = useSyncExternalStore(subscribe, getState);

  return useMemo(
    () => ({
      ...current,
      isAuthenticated: !!current.user,
      displayName: getDisplayName(current),
      updateProfile,
      completeOnboarding,
      refetchProfile,
    }),
    [current],
  );
}
