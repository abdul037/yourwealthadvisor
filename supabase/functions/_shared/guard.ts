// Shared request checks for edge functions.
//
// Most functions here run with `verify_jwt = false` (see supabase/config.toml), so the
// gateway lets every request through and each function must check the caller itself.
// Use one of:
//   requireUser(req)       - a signed-in user (the public anon key is NOT enough)
//   requireJobCaller(req)  - a scheduler or an admin, for jobs that touch every user
// and readJson(req, max) to refuse oversized bodies before they reach a paid AI API.

import { createClient, type SupabaseClient, type User } from 'https://esm.sh/@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

export const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

let adminClient: SupabaseClient | null = null;

/** Service-role client. Never return its results to a caller without checking ownership. */
export const getAdminClient = (): SupabaseClient => {
  if (!adminClient) {
    adminClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
  return adminClient;
};

const bearerToken = (req: Request): string | null => {
  const match = (req.headers.get('Authorization') ?? '').match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
};

/** Compares two secrets without leaking how many leading characters match. */
const sameSecret = (a: string, b: string): boolean => {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
};

export type UserCheck = { user: User; error?: undefined } | { user?: undefined; error: Response };

/**
 * Passes only a real signed-in user's session token. The anon key and service key
 * are not user sessions, so getUser() rejects them.
 */
export async function requireUser(req: Request): Promise<UserCheck> {
  const token = bearerToken(req);
  if (!token) return { error: jsonResponse({ error: 'Please sign in to use this feature.' }, 401) };

  const { data, error } = await getAdminClient().auth.getUser(token);
  if (error || !data?.user) {
    return { error: jsonResponse({ error: 'Your session has expired. Please sign in again.' }, 401) };
  }
  return { user: data.user };
}

export type JobCheck =
  | { ok: true; caller: 'cron-secret' | 'service-role' | 'admin'; userId?: string }
  | { ok: false; error: Response };

/**
 * For jobs that act on every user (reminders, digests). Accepts, in order:
 *   1. header `x-cron-secret` equal to the CRON_SECRET function secret (if one is set),
 *      or to the `job_secret` the database generated for its own schedule
 *   2. `Authorization: Bearer <service role key>` (what a Supabase scheduled job sends)
 *   3. a signed-in user who has the `admin` role
 */
export async function requireJobCaller(req: Request): Promise<JobCheck> {
  const cronSecret = Deno.env.get('CRON_SECRET');
  const sentSecret = req.headers.get('x-cron-secret');
  if (cronSecret && sentSecret && sameSecret(cronSecret, sentSecret)) {
    return { ok: true, caller: 'cron-secret' };
  }
  if (sentSecret && sentSecret.length <= 200) {
    const { data: matches } = await getAdminClient().rpc('is_job_secret', { p_secret: sentSecret });
    if (matches === true) return { ok: true, caller: 'cron-secret' };
  }

  const token = bearerToken(req);
  if (!token) return { ok: false, error: jsonResponse({ error: 'Not allowed' }, 401) };

  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (serviceKey && sameSecret(token, serviceKey)) return { ok: true, caller: 'service-role' };

  const admin = getAdminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return { ok: false, error: jsonResponse({ error: 'Not allowed' }, 401) };

  const { data: role } = await admin
    .from('user_roles')
    .select('role')
    .eq('user_id', data.user.id)
    .eq('role', 'admin')
    .maybeSingle();
  if (!role) return { ok: false, error: jsonResponse({ error: 'Only an admin can run this.' }, 403) };

  return { ok: true, caller: 'admin', userId: data.user.id };
}

/**
 * Reads a JSON body, refusing anything over `maxBytes`. Returns a Response on failure,
 * so callers can `if (body instanceof Response) return body;`.
 */
export async function readJson<T = Record<string, unknown>>(
  req: Request,
  maxBytes: number,
): Promise<T | Response> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > maxBytes) return jsonResponse({ error: 'Request is too large.' }, 413);

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > maxBytes) {
    return jsonResponse({ error: 'Request is too large.' }, 413);
  }
  if (!raw) return {} as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return jsonResponse({ error: 'Request body must be JSON.' }, 400);
  }
}
