import { corsHeaders, getAdminClient, jsonResponse, readJson, requireUser } from '../_shared/guard.ts';
import { emailIsSetUp, escapeHtml, sendEmail, siteUrl } from '../_shared/email.ts';
import { returnToAllowance, takeFromAllowance } from '../_shared/limits.ts';

interface SocialInviteRequest {
  recipientEmail?: unknown;
}

const buildInviteEmail = ({
  senderName,
  inviteLink,
}: {
  senderName: string;
  inviteLink: string;
}) => {
  const link = escapeHtml(inviteLink);
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #111827; margin: 0;">Tharwa Net</h1>
        <p style="color: #6b7280; margin: 6px 0 0;">Your money circle, together</p>
      </div>
      <div style="background: #f3f4f6; border-radius: 12px; padding: 24px;">
        <h2 style="color: #111827; margin: 0 0 12px;">You're invited</h2>
        <p style="color: #374151; font-size: 15px; line-height: 1.6; margin: 0 0 16px;">
          Hi,
        </p>
        <p style="color: #374151; font-size: 15px; line-height: 1.6; margin: 0 0 16px;">
          <strong>${escapeHtml(senderName)}</strong> invited you to join Tharwa Net and connect on Tharwa Social.
        </p>
        <a href="${link}"
           style="display: inline-block; background: #2563eb; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
          Accept invite
        </a>
      </div>
      <p style="color: #6b7280; font-size: 13px; margin: 16px 0 0; text-align: center;">
        If the button doesn't work, copy this link:<br />
        <a href="${link}" style="color: #2563eb;">${link}</a>
      </p>
    </div>
  `;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  try {
    const body = await readJson<SocialInviteRequest>(req, 2 * 1024);
    if (body instanceof Response) return body;
    const recipientEmail = typeof body.recipientEmail === 'string' ? body.recipientEmail.trim() : '';
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipientEmail) || recipientEmail.length > 254) {
      return jsonResponse({ error: 'Please enter a valid email address.' }, 400);
    }

    if (!emailIsSetUp()) {
      return jsonResponse({ error: "Email isn't set up yet. Please try again later." }, 503);
    }

    const { data: profile } = await getAdminClient()
      .from('profiles')
      .select('full_name')
      .eq('id', auth.user.id)
      .maybeSingle();
    const senderName = profile?.full_name || auth.user.email?.split('@')[0] || 'Someone';

    // Always our own site: a link chosen by the caller could point anywhere.
    const redirect = encodeURIComponent('/social');
    const inviteLink = `${siteUrl()}/auth?mode=signup&redirect=${redirect}&ref=${auth.user.id}`;

    if (!(await takeFromAllowance(auth.user.id, 'invite_email'))) {
      return jsonResponse({ error: "You've reached today's limit for invite emails. You can send more tomorrow." }, 429);
    }
    try {
      await sendEmail({
        to: recipientEmail,
        subject: `${senderName} invited you to Tharwa Net`,
        html: buildInviteEmail({ senderName, inviteLink }),
      });
    } catch (error) {
      await returnToAllowance(auth.user.id, 'invite_email');
      throw error;
    }

    return jsonResponse({ success: true });
  } catch (error) {
    console.error('[social-invite-email]', error);
    return jsonResponse({ error: "The invite couldn't be sent. Please try again." }, 502);
  }
});
