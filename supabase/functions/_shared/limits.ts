// Daily limits per person on the features that cost money.
//
// The numbers live in the `usage_limits` table, so they can be changed without a deploy.
// Call takeFromAllowance() right before the paid call, once the request is known to be
// valid. If the count cannot be checked it throws, so a paid call never goes uncounted.

import { getAdminClient } from './guard.ts';

export type Allowance = 'ai_entry' | 'ai_chat' | 'ai_insights' | 'invite_email' | 'reply_email';

/** Counts one use. False when this person has reached today's limit. */
export async function takeFromAllowance(userId: string, kind: Allowance): Promise<boolean> {
  const { data, error } = await getAdminClient()
    .rpc('take_from_daily_allowance', { p_user_id: userId, p_kind: kind });
  if (error || typeof data !== 'boolean') {
    throw new Error(`Could not check the daily limit for ${kind}: ${error?.message ?? 'no answer'}`);
  }
  return data;
}

/** Gives the use back after a call that failed before it cost anything. */
export async function returnToAllowance(userId: string, kind: Allowance): Promise<void> {
  const { error } = await getAdminClient()
    .rpc('return_to_daily_allowance', { p_user_id: userId, p_kind: kind });
  if (error) console.error(`Could not give back one ${kind}:`, error.message);
}
