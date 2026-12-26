/**
 * The message an edge function sent with a failed response.
 *
 * For any non-2xx answer, supabase-js only says "Edge Function returned a non-2xx status
 * code"; the function's own `{ error: "..." }` body is on `error.context`.
 */
export const getFunctionErrorMessage = async (error: unknown, fallback: string): Promise<string> => {
  const context = (error as { context?: unknown } | null)?.context;
  if (!(context instanceof Response)) return fallback;
  try {
    const body = await context.clone().json();
    return typeof body?.error === 'string' && body.error ? body.error : fallback;
  } catch {
    return fallback;
  }
};
