import { QueryClient } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export const queryClient = new QueryClient();

/**
 * Who is signed in, read from this device.
 *
 * Use this instead of `supabase.auth.getUser()`, which asks the server every time
 * and makes the calls wait for each other: Home used to ask eleven times in a row
 * before it could load anything. The database still checks every request itself.
 */
export const getCurrentUser = async (): Promise<User | null> => {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user ?? null;
};

// Copies of the database's answers, kept by the service worker (vite.config.ts).
const OFFLINE_COPIES = 'supabase-cache';

const deleteOfflineCopies = async () => {
  if (!('caches' in window)) return;
  await caches.delete(OFFLINE_COPIES).catch(() => undefined);
};

/** Removes one person's figures from this device: from memory and from the offline copies. */
export const clearPrivateData = async () => {
  queryClient.clear();
  await deleteOfflineCopies();
  // Answers that were still on their way can be stored just after the line above.
  // If the app is closed before this runs, the next start clears them.
  [2_000, 10_000].forEach((delay) => window.setTimeout(() => void deleteOfflineCopies(), delay));
};

/**
 * Asks the server, in the background, whether this sign-in still counts. If the person
 * signed out everywhere from another device, or deleted their account, it ends here too.
 * Passing the token keeps this from holding up the page's own requests.
 */
const checkStillSignedIn = async (accessToken: string) => {
  const { error } = await supabase.auth.getUser(accessToken);
  if (error?.status === 403) await signOut();
};

let watching = false;

/**
 * Clears the device whenever the signed-in person changes: they sign out here or in
 * another tab, their sign-in expires, their account is deleted, or someone else signs in.
 */
export const clearPrivateDataOnSignOut = () => {
  if (watching) return;
  watching = true;
  let current: string | null | undefined;
  supabase.auth.onAuthStateChange((event, session) => {
    // The app was opened, or came back into view. Deferred: calling Supabase inside its
    // own callback can deadlock.
    if (session && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
      window.setTimeout(() => void checkStillSignedIn(session.access_token), 0);
    }

    const next = session?.user?.id ?? null;
    const isFirstCheck = current === undefined;
    if (next === current) return;
    current = next;
    // Opening the app while still signed in is the one case where nothing changed hands.
    if (isFirstCheck && next) return;
    void clearPrivateData();
  });
};

/** Signs out on this device, also when the server cannot be reached. */
export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  if (!error) return;

  // Offline, Supabase keeps the person signed in. Remove the sign-in from this device
  // and start the app again, so that nothing of theirs is left in memory either.
  Object.keys(localStorage)
    .filter((key) => /^sb-.+-auth-token/.test(key))
    .forEach((key) => localStorage.removeItem(key));
  await clearPrivateData();
  window.location.replace('/auth');
};
