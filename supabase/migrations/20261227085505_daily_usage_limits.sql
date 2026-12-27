-- Daily limits per person on the features that cost money: AI requests and invite emails.
--
-- The edge functions call take_from_daily_allowance() before each paid call. The app
-- itself can neither read nor change these tables. A day is a day in the UAE.
--
-- To change a limit, edit its row in usage_limits. It applies at once; 0 turns the
-- feature off.

CREATE TABLE public.usage_limits (
  kind text PRIMARY KEY,
  daily_limit integer NOT NULL CHECK (daily_limit >= 0),
  description text NOT NULL
);

INSERT INTO public.usage_limits (kind, daily_limit, description) VALUES
  ('ai_entry', 50, 'Typed or spoken entries that AI turns into figures, and AI categorising (10 transactions per request)'),
  ('ai_chat', 40, 'Questions to Nayla'),
  ('ai_insights', 10, 'AI insights reports and AI challenge suggestions'),
  ('invite_email', 20, 'Invite emails, for split groups and friends together');

CREATE TABLE public.usage_counters (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL REFERENCES public.usage_limits(kind) ON UPDATE CASCADE ON DELETE CASCADE,
  day date NOT NULL,
  used integer NOT NULL CHECK (used >= 0),
  PRIMARY KEY (user_id, kind, day)
);

-- No policies on purpose: only the service role (the edge functions) gets in.
ALTER TABLE public.usage_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.usage_limits, public.usage_counters FROM anon, authenticated;

-- Counts one use and returns true, or returns false when today's limit is reached.
-- One statement does the check and the count, so requests sent at the same moment
-- cannot slip past the limit.
CREATE FUNCTION public.take_from_daily_allowance(p_user_id uuid, p_kind text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_limit integer;
  v_today date := (now() AT TIME ZONE 'Asia/Dubai')::date;
BEGIN
  SELECT daily_limit INTO v_limit FROM public.usage_limits WHERE kind = p_kind;
  IF v_limit IS NULL THEN
    RAISE EXCEPTION 'No daily limit is set for %', p_kind;
  END IF;
  IF v_limit = 0 THEN
    RETURN false;
  END IF;

  DELETE FROM public.usage_counters WHERE user_id = p_user_id AND day < v_today - 30;

  INSERT INTO public.usage_counters AS c (user_id, kind, day, used)
  VALUES (p_user_id, p_kind, v_today, 1)
  ON CONFLICT (user_id, kind, day) DO UPDATE SET used = c.used + 1 WHERE c.used < v_limit;
  RETURN FOUND;
END;
$$;

-- Takes one use back off today's count, for a call that failed before it cost anything.
CREATE FUNCTION public.return_to_daily_allowance(p_user_id uuid, p_kind text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.usage_counters
  SET used = used - 1
  WHERE user_id = p_user_id
    AND kind = p_kind
    AND day = (now() AT TIME ZONE 'Asia/Dubai')::date
    AND used > 0;
$$;

REVOKE ALL ON FUNCTION public.take_from_daily_allowance(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.return_to_daily_allowance(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_from_daily_allowance(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.return_to_daily_allowance(uuid, text) TO service_role;
