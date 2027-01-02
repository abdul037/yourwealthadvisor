# App Store / Google Play readiness

Where the iOS and Android apps stand, what is already in the code, and what still
needs an account, a credential or a decision. Update this file as items close.

## Done in code

| Area | What changed | Verified how |
|---|---|---|
| Sign-in return path | Google sign-in opens the system browser in the native app and returns through `com.tharwanet.app://auth-callback/...`. Email confirmation and password-reset links use the same route. Handled in `src/components/NativeAppBridge.tsx`, helpers in `src/lib/native.ts`. | Link parser tested against sample return URLs. **Not yet run on a device.** |
| Android back button | Goes back in history; exits at the root. | **Not yet run on a device.** |
| Account deletion | Settings → Account → Delete account. Edge function `delete-account` + SQL function `delete_user_account`. | SQL tested on a local Postgres with all migrations applied and two seeded users. |
| Legal pages | `/privacy` and `/terms`, linked from sign-up, the landing page and Settings. | Rendered at phone width. Content is a **draft** (see below). |
| Phone navigation | Bottom bar "More" menu now mirrors the desktop sidebar (`src/lib/navigation.ts` is the single source). "Install App" is hidden inside the native app. | Rendered at phone width. |
| Phone layout | Membership no longer renders two headers; floating buttons no longer overlap; bottom bar respects the iOS home indicator. | Rendered at phone width. |
| iOS project | Camera / photo purpose strings and the `com.tharwanet.app` URL scheme in `Info.plist`. | File parses. |
| Android project | `allowBackup="false"`, intent filter for `com.tharwanet.app://` links. | File parses. |
| Icons and splash | Generated from `src/assets/logo-icon.png` by `scripts/generate-native-assets.sh`. | Viewed. Source is 512px, so the 1024px store icon is upscaled. |
| Demo flows switch | The simulated bank connection, the mock checkout and made-up change figures are compiled out unless the build switches them on (see "Demo flows" below). | Built in all three modes; `scripts/check-store-build.mjs` passes on the store build and fails on the demo build. Every affected screen compared in both modes at phone width. |
| Locked AI and job functions | The AI functions (`parse-transaction`, `parse-asset`, `parse-split-expense`, `categorize-transaction`, `generate-insights`, `mascot-chat`) now need a signed-in user and refuse oversized requests. `process-reminders` and `social-weekly-digest` act on every user, so only a scheduler or an admin can start them. Shared checks in `supabase/functions/_shared/guard.ts`. | Each function run locally against a stand-in backend: anonymous and public-key calls get 401, an ordinary user gets 403 on the jobs, admin / service key / cron secret pass. Deployed to the new backend and checked there; the backend behind tharwanet.com still runs the old, open versions. |
| Accounts screen | Money → Accounts (`/accounts`). People add their bank accounts and cash by hand, update a balance, or remove an account. Balances count towards net worth on Home ("Cash" links here). Cards and loans are pointed to Debt so they are not counted twice. Bank-connected accounts will appear in the same list once Lean is live. | Added, edited and removed accounts in the local preview at phone and desktop width; checked the form's messages for a missing name, negative balance and a bad "last 4 digits". |
| Floating buttons and empty pages | Nayla is a small round button stacked above the + on phones and beside it on desktop; both slide away while scrolling down. Expenses and Income show one "nothing yet" message instead of two. | Positions measured at phone and desktop width, at rest and while scrolling. |
| New backend | The app's own Supabase project (`kfxfgqiplyshhfeoppbk`) has every migration, all functions except `mock-checkout`, and the scheduled jobs. | A temporary account signed up, finished setup with sample data, opened every page, added an expense and deleted itself through Settings. It could not read other people's data or give itself a paid plan. Real AI replies checked for Nayla and for typed expenses, income, assets and shared expenses. **Emails do not send yet and Google sign-in is not yet tested**, see the list below. |
| Signing out | Signing out (also offline, in another tab, on another device, or by deleting the account) removes the person's figures from the device: the sign-in, what the app holds in memory, and the offline copies of the database's answers. Rules in `src/lib/session.ts`. Vacation plans moved from the device into the person's account, so they are not lost. | Two temporary accounts on one device on the new backend: nothing of the first was left for the second, and their trips came back after signing in again. |
| Profile loaded once | `useUserProfile` keeps one shared copy. Before, every part of a page loaded the profile itself, so Home was still loading after 7 seconds on the new backend. | Home ready in 5.4 seconds with one profile request. |
| Challenge trigger bug | `update_challenge_progress()` read a non-existent `date` column, so anyone in an active challenge could not add, edit or delete a transaction. Fixed in migration `20261122085900`. | Reproduced and fixed on local Postgres. |

## Sections hidden in the first release

Social, Partners, Trends and AI Tools are left out of the first release. Trends and AI Tools
need a paid plan nobody can buy yet; Social and Partners need people and partners first.
Nothing was deleted: the pages, functions and tables are all still there.

One list decides it: `HIDDEN_SECTIONS` in `src/lib/navigation.ts`. The menus, search,
shortcuts on Home, tips, My Access and Nayla's "Take me there" links all follow it, and the
old addresses open Home. It applies to every build and to admins.

To bring a section back:

1. Delete its line from `HIDDEN_SECTIONS`.
2. Add its page to the lists in `supabase/functions/mascot-chat/index.ts` and deploy that
   function, so Nayla knows about it.
3. For Trends or AI Tools, make sure people can get it: either paid plans work, or the
   section's row in `app_modules` has `required_tier = 'free'`.
4. Mention it on the welcome page (`src/pages/Welcome.tsx`) if it is worth advertising.
5. Add what it collects to the Privacy Policy (`src/pages/Privacy.tsx`): posts, comments, circles
   and friends for Social, clicks on partner links for Partners. Both were taken out while hidden.

While hidden: the weekly Social email stays scheduled but sends nothing, because it only goes
to members of circles with new posts. Admins cannot start reminders by hand (that button is
in AI Tools); they still run every day.

## How the figures work

One set of rules in `src/lib/finance.ts`, used by every screen:

- **Net worth** = everything owned minus debts, in AED. Account balances already include past income and spending, so records are not added on top. Only someone with no account and no cash asset gets an estimate (income minus spending, never below zero), and the card says it is an estimate.
- **Income this month** on Home is the larger of what was logged and what is saved on the Income page, so one salary never counts twice. Yearly, quarterly, weekly and bi-weekly income is turned into a monthly figure; one-time income counts only in its month.
- **Currencies** are converted with one table in `src/lib/currencyUtils.ts`. The rates are fixed and approximate, not live. A live rate source is still to be chosen.

## Demo flows

Some screens only pretend: nothing real is behind them yet. They are controlled by
one build-time switch, `DEMO_FLOWS` (`src/lib/buildFlags.ts`, set in `vite.config.ts`).

| Command | Demo flows | Use for |
|---|---|---|
| `npm run dev` | on | Local development |
| `npm run build` | off, unless `VITE_DEMO_FLOWS=true` is set | The website on Lovable (old backend, from `.env`) |
| `npm run build:vercel` | off, unless `VITE_DEMO_FLOWS=true` is set | The website on Vercel and the private test site on Railway (new backend, from `.env.vercel`) |
| `npm run build:store` | always off, then checked | App Store / Google Play builds (new backend, from `.env.store`) |
| `npm run build:demo` | always on | A demo copy of the site |

`npm run build:store` finishes by running `scripts/check-store-build.mjs`, which fails
if any demo screen is still inside the build. Do not ship a build that fails it.

What the switch covers, and what the app shows when it is off:

| Demo flow | When off |
|---|---|
| Simulated bank / platform connection (Home card, Settings → Banking, onboarding step 2) | Not shown. Onboarding is one step. `/admin?tab=banking` opens the first tab. |
| Mock checkout for paid plans | Not shown. Membership shows the current plan and "Paid plans are not available yet". "View Plans" links are removed from the landing page. |
| Made-up change percentages (net worth, asset classes, portfolio rows) | Not shown. |
| Made-up 12-month net worth history on Trends | Chart shows the projection from today's real figure; "Monthly change" shows "—". |

Left on in every build, on purpose: "Load demo data" (Settings → Account). It adds sample
entries to the user's own account at their request and says so.

The mock checkout is also switched off on the server. The `mock-checkout` function
refuses every request unless the secret `ALLOW_MOCK_CHECKOUT` is set to `true` on the
Supabase project. Leave it unset in production: without that, any signed-in person
could give themselves a paid plan for free by calling the function directly.

To keep the demo flows on the public website for now, add `VITE_DEMO_FLOWS="true"` to
the website's environment and set `ALLOW_MOCK_CHECKOUT=true` on the backend. Store
builds ignore the first setting.

Still open, because they are product decisions:
- ~~Features locked to a paid plan have no way to be unlocked while there is no real
  checkout.~~ Closed: Trends and AI Tools are hidden (see "Sections hidden in the first
  release").
- ~~Bank accounts added through the simulated connection had no screen to edit them
  when the switch is off.~~ Closed: Money → Accounts lists, edits and removes every
  account, connected or added by hand.

## Scheduled jobs

`process-reminders` (bill reminders, budget alerts, goal milestones) and
`social-weekly-digest` (weekly email) run over every user's data. They accept a call
only from:

- the database's own schedule, using a secret it generates and keeps in Vault, or
- a scheduler sending `Authorization: Bearer <service role key>`, or the header
  `x-cron-secret` equal to a `CRON_SECRET` function secret you set on the project, or
- a signed-in admin (AI Tools → Notifications runs reminders by hand; hidden in the first release).

The migration `20261226100000_schedule_background_jobs` sets the schedule: reminders daily
at 04:50 UTC (08:50 in Dubai), the digest on Mondays at 05:10 UTC. It does nothing until the
project's address is stored once, in the SQL editor:
`select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');`

## AI and email

All AI functions call Claude through `supabase/functions/_shared/ai.ts` and need the
`ANTHROPIC_API_KEY` function secret; `ANTHROPIC_MODEL` optionally picks another model.
Emails go through Resend and need `RESEND_API_KEY`, plus `EMAIL_FROM` and `PUBLIC_SITE_URL`.
Without a key the app says the feature isn't set up; it no longer reports success.

### Daily limits per person
Each AI request, invite email and reply email is counted before it is made
(`supabase/functions/_shared/limits.ts`, migrations `20261227085505` and `20261227175217`). The limits are rows in the `usage_limits` table: change `daily_limit`
in the Supabase Table Editor and it applies at once; 0 turns the feature off. The count restarts at
midnight UAE time. Calls that fail because the AI or email service is down are not counted.

| `kind` | Per person per day | Covers |
|---|---|---|
| `ai_entry` | 50 | typed or spoken entries, AI categorising |
| `ai_chat` | 40 | questions to Nayla, including her tips during setup |
| `ai_insights` | 10 | AI insights, challenge suggestions |
| `invite_email` | 20 | group and friend invites |
| `reply_email` | 20 | emails to the author of a Social post, counted for the person who replies |

These cap one account, not the total: also set a monthly spend limit in the Claude Console.
Past the reply limit the reply still posts and the author still sees it in the app; only the email is
left out. Deploy the migrations before the functions: without them, AI and invites refuse every request
and reply emails are not sent.

## Needs you (accounts, credentials, decisions)

### Backend
Production is moving from the Lovable project (`vmpenssdavqqhmhdejok`) to the app's own
project (`kfxfgqiplyshhfeoppbk`). Migrations, functions and `project_url` are done there.

- [x] Add `ANTHROPIC_API_KEY`. Checked with real replies.
- [ ] Get Resend to send. `RESEND_API_KEY` and the Supabase SMTP settings are saved, but Resend answers "The tharwanet.com domain is not verified" for that key. Check the domain in the same Resend account the key came from, then set `PUBLIC_SITE_URL`. `EMAIL_FROM` is only needed for a sender other than `no-reply@tharwanet.com`. Leave `ALLOW_MOCK_CHECKOUT` unset.
- [ ] Supabase Auth → URL configuration. Done: the site URL is `https://www.tharwanet.com` and the test site is in **Redirect URLs**, so Google returns people to the test site. Still to add: `https://tharwanet.com/**`, the Vercel preview and `com.tharwanet.app://auth-callback/**`. Without the last one, sign-in and email links open the website instead of the app.
- [ ] Supabase Auth: connect Resend as the email sender. Google sign-in works on the test site; its consent page still shows the Supabase address instead of the app's name. **Until emails send, nobody can sign up with an email address in the app.** For the private test, people use Google or an account created by hand in Supabase (Authentication → Users → Add user, "Auto confirm user?" ticked). Keep **Confirm email** on for the public launch.
- [ ] Decide what happens to accounts on the old backend: move them or start fresh.
- [ ] Point tharwanet.com at Vercel. Until then the live site stays on the old backend.

### Legal
- [ ] Fill in the company fields in `src/lib/legal.ts`, have both documents reviewed, then set `isDraft: false`.
- [ ] Host the privacy policy at a public URL for the store listings (`https://tharwanet.com/privacy` once deployed).

### Apple
- [ ] Enrol as an **organisation** (finance apps are expected to come from the legal entity).
- [ ] Add **Sign in with Apple** (required alongside Google sign-in): enable the capability, configure the provider in Supabase, add the button.
- [ ] Push: enable the Push Notifications capability and create an APNs key.
- [ ] In-app purchase for paid plans. (The mock checkout no longer ships in store builds.)
- [ ] App Privacy answers, screenshots (iPhone, and iPad unless iPad support is removed).

### Google
- [ ] Create an upload keystore and add the release signing config in `android/app/build.gradle`.
- [ ] Add `android/app/google-services.json` from Firebase for push.
- [ ] Play Console: Data safety form, financial-features declaration, account-deletion URL.
- [ ] Play Billing for paid plans.

### Product decisions before submission
- [x] Demo bank connection ("any 6-digit OTP") and mock checkout are left out of store builds (see "Demo flows").
- [x] Paid-plan-only features (Trends, AI Tools) are hidden until real billing exists (see "Sections hidden in the first release").
- [ ] Voice input uses the browser speech API, which in-app web views generally lack. Needs a native speech plugin, the microphone/speech purpose strings on iOS and `RECORD_AUDIO` on Android.
- [ ] Replace `src/assets/logo-icon.png` with 1024px+ artwork and re-run `scripts/generate-native-assets.sh`.

## Testing on a device

```sh
npm run build:store && npx cap sync
npx cap open ios        # or: npx cap open android
```

Check, in order: Google sign-in returns to the app; a password-reset email opens the
reset form in the app; Android back button; Settings → Account → Delete account on a
throwaway account.
