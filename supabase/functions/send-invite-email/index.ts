import { corsHeaders, getAdminClient, jsonResponse, readJson, requireUser } from '../_shared/guard.ts';
import { emailIsSetUp, escapeHtml, sendEmail, siteUrl } from '../_shared/email.ts';
import { returnToAllowance, takeFromAllowance } from '../_shared/limits.ts';

// Emails a split-group invite to someone the group's creator added by email.
// The address comes from the member record, never from the request, so this cannot be
// used to email strangers.

const buildInviteEmail = ({ senderName, recipientName, groupName, inviteUrl }: {
  senderName: string;
  recipientName: string;
  groupName: string;
  inviteUrl: string;
}): string => `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="text-align: center; margin-bottom: 30px;">
      <h1 style="color: #1a1a1a; margin: 0;">Tharwa Net</h1>
      <p style="color: #666; margin: 5px 0;">Split Expenses Made Easy</p>
    </div>

    <div style="background: #f8f9fa; border-radius: 12px; padding: 24px; margin-bottom: 24px;">
      <h2 style="color: #1a1a1a; margin: 0 0 16px 0;">You're Invited!</h2>
      <p style="color: #444; font-size: 16px; line-height: 1.6; margin: 0;">
        Hi${recipientName ? ` ${escapeHtml(recipientName)}` : ''},
      </p>
      <p style="color: #444; font-size: 16px; line-height: 1.6; margin: 16px 0;">
        <strong>${escapeHtml(senderName)}</strong> has invited you to join the expense group
        "<strong>${escapeHtml(groupName)}</strong>" on Tharwa Net.
      </p>
      <p style="color: #444; font-size: 16px; line-height: 1.6; margin: 16px 0 24px 0;">
        Click the button below to join and start tracking shared expenses together.
      </p>
      <a href="${escapeHtml(inviteUrl)}"
         style="display: inline-block; background: #0066ff; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
        Join Group
      </a>
    </div>

    <p style="color: #888; font-size: 14px; text-align: center;">
      If the button doesn't work, copy and paste this link:<br>
      <a href="${escapeHtml(inviteUrl)}" style="color: #0066ff;">${escapeHtml(inviteUrl)}</a>
    </p>

    <div style="border-top: 1px solid #eee; margin-top: 24px; padding-top: 16px; text-align: center;">
      <p style="color: #888; font-size: 12px; margin: 0;">
        © ${new Date().getFullYear()} Tharwa Net. All rights reserved.
      </p>
    </div>
  </div>
`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  try {
    const body = await readJson<{ groupId?: unknown; memberId?: unknown }>(req, 2 * 1024);
    if (body instanceof Response) return body;
    const { groupId, memberId } = body;
    if (typeof groupId !== 'string' || typeof memberId !== 'string') {
      return jsonResponse({ error: 'Missing group or member.' }, 400);
    }

    const admin = getAdminClient();
    const { data: group } = await admin
      .from('expense_groups')
      .select('name, invite_code, user_id')
      .eq('id', groupId)
      .maybeSingle();
    // Same answer for "no such group" and "not yours", so ids cannot be probed.
    if (!group || group.user_id !== auth.user.id) {
      return jsonResponse({ error: "Only the group's creator can send invites." }, 403);
    }
    if (!group.invite_code) return jsonResponse({ error: 'This group has no invite link.' }, 409);

    const { data: member } = await admin
      .from('expense_group_members')
      .select('name, email')
      .eq('id', memberId)
      .eq('group_id', groupId)
      .maybeSingle();
    if (!member?.email) return jsonResponse({ error: 'This member has no email address.' }, 404);

    if (!emailIsSetUp()) {
      return jsonResponse({ error: "Email isn't set up yet. Please share the invite link instead." }, 503);
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('full_name')
      .eq('id', auth.user.id)
      .maybeSingle();
    const senderName = profile?.full_name || auth.user.email?.split('@')[0] || 'Someone';

    if (!(await takeFromAllowance(auth.user.id, 'invite_email'))) {
      return jsonResponse({ error: "You've reached today's limit for invite emails. Please share the invite link instead." }, 429);
    }
    try {
      await sendEmail({
        to: member.email,
        subject: `Join "${group.name}" on Tharwa Net`,
        html: buildInviteEmail({
          senderName,
          recipientName: member.name,
          groupName: group.name,
          inviteUrl: `${siteUrl()}/split/join/${encodeURIComponent(group.invite_code)}`,
        }),
      });
    } catch (error) {
      await returnToAllowance(auth.user.id, 'invite_email');
      throw error;
    }

    return jsonResponse({ success: true });
  } catch (error) {
    console.error('[send-invite-email]', error);
    return jsonResponse({ error: "The invite couldn't be sent. Please try again." }, 502);
  }
});
