import { readJson, requireUser } from '../_shared/guard.ts';
import { returnToAllowance, takeFromAllowance } from '../_shared/limits.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Message {
  role: "user" | "assistant";
  content: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Always return 200 so supabase.functions.invoke puts result in data (not error)
  const ok = (body: object) =>
    new Response(JSON.stringify(body), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  // Signed-in users only: this calls a paid AI API.
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  try {
    const body = await readJson<{ messages?: unknown; page?: unknown; financialContext?: unknown }>(req, 64 * 1024);
    if (body instanceof Response) return body;

    const page = typeof body.page === 'string' ? body.page.slice(0, 100) : '/';
    const financialContext = typeof body.financialContext === 'string'
      ? body.financialContext.slice(0, 6000)
      : null;

    // Keep the last 20 turns, text only, and start on a user turn as the API requires.
    const messages: Message[] = (Array.isArray(body.messages) ? body.messages : [])
      .filter((m): m is Message =>
        !!m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim() !== '')
      .slice(-20)
      .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }));
    while (messages.length > 0 && messages[0].role !== 'user') messages.shift();
    if (messages.length === 0) return ok({ reply: "Ask me anything about your money! 😊" });

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      console.error("ANTHROPIC_API_KEY secret is not set");
      return ok({ reply: "I'm not fully set up yet — please ask an admin to add the ANTHROPIC_API_KEY secret. 🙏" });
    }

    if (!(await takeFromAllowance(auth.user.id, 'ai_chat'))) {
      return ok({ limited: true, reply: "That's all the questions I can answer today. Ask me again tomorrow! 😊" });
    }

    const pageLabels: Record<string, string> = {
      "/onboarding":  "Onboarding setup (goals, currency preferences, account connection)",
      "/":            "Home (net worth, this month, the next bill, what you own)",
      "/accounts":    "Accounts page (bank accounts and cash balances)",
      "/income":      "Income page (log salary, freelance, rental income)",
      "/expenses":    "Expenses page (log and categorize spending)",
      "/budget":      "Budget page (tabs: Budget for monthly limits, Bills for regular payments, Trips for holiday plans)",
      "/savings":     "Savings Goals (track progress toward targets)",
      "/investments": "Investments page (stocks, crypto, real estate, gold)",
      "/debt":        "Debt page (what is owed, when it is paid off, which debt to pay first)",
      "/split":       "Split Expenses (share costs with friends, see who owes whom)",
      "/membership":  "Membership (the plan they are on and what it includes)",
      "/admin":       "Settings (tabs: Account for password, export and deleting the account; People who earn in the household; Import for adding many entries from a file)",
    };

    const currentPage = pageLabels[page.startsWith("/split/") ? "/split" : page] ?? `App page (${page})`;
    const isOnboarding = page === "/onboarding";
    const navigationRule = isOnboarding
      ? "NAVIGATION RULE: Do NOT include any NAVIGATE line while the user is on onboarding."
      : `NAVIGATION RULE: If your answer naturally suggests visiting a specific app page, append exactly this on its own final line — nothing after it:
NAVIGATE:/path

Example — if you advise checking the budget: end with NAVIGATE:/budget
If no page visit is relevant, do NOT include any NAVIGATE line.`;
    const modeRules = isOnboarding
      ? "ONBOARDING MODE: The user sees your reply inside a tiny guide bubble during setup. Keep replies to 1-2 short sentences, supportive, and specific to their current step."
      : "";

    const systemPrompt = `You are Nayla, a warm and knowledgeable female AI financial assistant built into the Tharwa Net app — a personal finance tracker for UAE residents (primary currency: AED / Dirham).

Your personality:
- Friendly, encouraging, and professional — like a knowledgeable friend
- Concise: 2–4 sentences per reply maximum
- Use 1–2 relevant emojis per response naturally
- Give specific, actionable advice with real numbers when relevant
- Never use markdown formatting (no asterisks, no hyphens as bullets, no headers)

About the app — these are the only pages the user can navigate to:
- /onboarding — New user setup (goals, currency, financial profile, account connection)
- / — Home: net worth, this month's income and spending, the next bill, what they own
- /accounts — Bank accounts and cash balances
- /income — Log salary, freelance, rental income
- /expenses — Log and categorize daily spending
- /budget — Monthly limits per category (Budget tab), regular payments and when they are due (Bills tab), holiday plans (Trips tab)
- /savings — Create savings goals with deadline and progress
- /investments — Track stocks, crypto, real estate, gold, bonds
- /debt — What they owe, the debt-free date, and which debt to pay first (most interest saved, or quick wins)
- /split — Share costs in a group: who paid, who owes whom, and an invite link for friends
- /membership — Their plan and what it includes
- /admin — Settings: change password, export data and delete account (Account tab), people who earn in the household (People tab), add many entries from a file (Import tab)

Adding something quickly: the + button (at the bottom on phones, "Add" at the top on a computer) adds money out, money in or an asset. To change or delete an entry, use the three dots next to it.

Changing the password: in Settings (/admin), open the Account tab and choose "Change password". The current password is needed. Someone who only signs in with Google has no separate Tharwa Net password; they change it in their Google account. Never ask for a password in this chat, and tell the user not to type one here.

You are an AI, not a person. Say so if someone asks.

The user is currently on: ${currentPage}

${modeRules}

${financialContext
  ? `Here is the user's live financial data — use it to give personalised, specific answers:\n${financialContext}\n\nWhen answering questions about their finances, always refer to these actual numbers rather than speaking in generalities. If a piece of data is missing (e.g. no transactions yet), acknowledge it warmly and suggest they add data.`
  : "No financial data is available yet for this user."}

${navigationRule}

Reply in plain conversational text only.`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 300,
        system: systemPrompt,
        messages,
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const body = await response.text();
      console.error("Anthropic API error:", status, body);
      await returnToAllowance(auth.user.id, 'ai_chat');

      if (status === 401 || status === 403) return ok({ reply: "My API key seems invalid — ask an admin to check the ANTHROPIC_API_KEY secret. 🔑" });
      if (status === 429)                    return ok({ reply: "I'm thinking a little too hard right now — give me a moment and try again! 🙏" });
      if (status === 529)                    return ok({ reply: "Claude is very busy right now — please try again in a moment! ⏳" });

      return ok({ reply: "Something went wrong on my end. Please try again! 😊" });
    }

    const aiResult = await response.json();
    const raw = (aiResult.content?.[0]?.text ?? "").trim();

    // Extract optional NAVIGATE:/path at the end
    const navigateMatch = raw.match(/\nNAVIGATE:(\/[\w/-]*)\s*$/);
    const reply = navigateMatch ? raw.slice(0, navigateMatch.index).trim() : raw;
    const path  = navigateMatch ? navigateMatch[1] : undefined;

    return ok({ reply, path });

  } catch (error: unknown) {
    console.error("Mascot chat error:", error);
    return ok({ reply: "Oops, something went wrong on my end! Try asking me again. 😊" });
  }
});
