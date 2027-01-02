-- 1. Columns the app reads and writes that existed only on the original backend.
--    Without them, saving onboarding answers, streaks and badges fails.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS preferences jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS achievements jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS total_points integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS streak_days integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_activity_date date;

-- 2. The leaderboard table, missing for the same reason. Entries are private
--    until their owner makes them public.
CREATE TABLE IF NOT EXISTS public.leaderboard_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'overall',
  score numeric DEFAULT 0,
  rank integer,
  percentile numeric,
  display_name text NOT NULL,
  avatar_url text,
  country text,
  city text,
  region text,
  is_public boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (user_id, category)
);

ALTER TABLE public.leaderboard_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "View own or public leaderboard entries" ON public.leaderboard_entries;
CREATE POLICY "View own or public leaderboard entries" ON public.leaderboard_entries
  FOR SELECT TO authenticated USING (is_public OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Add own leaderboard entry" ON public.leaderboard_entries;
CREATE POLICY "Add own leaderboard entry" ON public.leaderboard_entries
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Change own leaderboard entry" ON public.leaderboard_entries;
CREATE POLICY "Change own leaderboard entry" ON public.leaderboard_entries
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Remove own leaderboard entry" ON public.leaderboard_entries;
CREATE POLICY "Remove own leaderboard entry" ON public.leaderboard_entries
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 3. People could write their own plan record, so anyone signed in could give
--    themselves a paid plan. Only the server functions change plans now; people
--    can still read their own.
DROP POLICY IF EXISTS "Users can insert own subscription" ON public.user_subscriptions;
DROP POLICY IF EXISTS "Users can update own subscription" ON public.user_subscriptions;
