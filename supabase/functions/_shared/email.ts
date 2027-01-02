// Shared email sending (Resend) for the edge functions.
//
// Needs the RESEND_API_KEY function secret. EMAIL_FROM and PUBLIC_SITE_URL are optional.

const DEFAULT_SITE_URL = 'https://tharwanet.com';
const DEFAULT_FROM = 'Tharwa Net <no-reply@tharwanet.com>';

/**
 * The public website, for links inside emails. Never taken from the request: a caller
 * could otherwise put a link to their own site in an email that we send.
 */
export const siteUrl = (): string =>
  (Deno.env.get('PUBLIC_SITE_URL') || DEFAULT_SITE_URL).replace(/\/+$/, '');

export const emailIsSetUp = (): boolean => Boolean(Deno.env.get('RESEND_API_KEY'));

/** Escapes text people typed (names, group names) before it goes into an HTML email. */
export const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Sends one email. Throws if Resend refuses it. */
export async function sendEmail({ to, subject, html }: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: Deno.env.get('EMAIL_FROM') || DEFAULT_FROM,
      to: [to],
      subject: subject.replace(/[\r\n]+/g, ' '),
      html,
    }),
  });

  if (!response.ok) throw new Error(`Resend error: ${response.status} ${await response.text()}`);
}
