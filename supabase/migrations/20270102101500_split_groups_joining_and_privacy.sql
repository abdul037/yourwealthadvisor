-- Split groups: who can see and do what.

-- 1. Email addresses of members stay private. The earlier REVOKE SELECT (email) did
--    nothing, because the right to read the whole table was still there.
REVOKE SELECT ON public.expense_group_members FROM anon, authenticated;
GRANT SELECT (id, group_id, user_id, name, is_creator, joined_at)
  ON public.expense_group_members TO authenticated;

-- 2. Joining goes through the invite code. Before, someone who was already added by name
--    could not be recognised when they opened the link, and was added a second time.
CREATE OR REPLACE FUNCTION public.get_open_places_by_invite_code(p_invite_code text)
RETURNS TABLE (id uuid, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id, m.name
  FROM expense_group_members m
  JOIN expense_groups g ON g.id = m.group_id
  WHERE g.invite_code = p_invite_code
    AND m.user_id IS NULL
    AND m.name <> 'Deleted user'
    AND auth.uid() IS NOT NULL
  ORDER BY m.joined_at, m.name;
$$;

-- Returns the group. Takes an open place when one is given, otherwise adds a new member.
CREATE OR REPLACE FUNCTION public.join_expense_group(
  p_invite_code text,
  p_name text DEFAULT NULL,
  p_member_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_name text := left(btrim(coalesce(p_name, '')), 60);
  v_group uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Please sign in first.';
  END IF;

  -- The lock makes two people who join at the same moment wait for each other.
  SELECT g.id INTO v_group FROM expense_groups g WHERE g.invite_code = p_invite_code FOR UPDATE;
  IF v_group IS NULL THEN
    RAISE EXCEPTION 'This invite link does not work any more.';
  END IF;

  IF EXISTS (SELECT 1 FROM expense_group_members m WHERE m.group_id = v_group AND m.user_id = v_user) THEN
    RETURN v_group;
  END IF;

  IF p_member_id IS NOT NULL THEN
    UPDATE expense_group_members m SET user_id = v_user
    WHERE m.id = p_member_id AND m.group_id = v_group AND m.user_id IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Someone else has just taken that name.';
    END IF;
    RETURN v_group;
  END IF;

  IF v_name = '' THEN
    RAISE EXCEPTION 'Enter your name.';
  END IF;
  IF EXISTS (SELECT 1 FROM expense_group_members m WHERE m.group_id = v_group AND lower(m.name) = lower(v_name)) THEN
    RAISE EXCEPTION 'Someone in this group already has that name.';
  END IF;
  INSERT INTO expense_group_members (group_id, user_id, name, is_creator)
  VALUES (v_group, v_user, v_name, false);
  RETURN v_group;
END;
$$;

-- 3. Leaving works. It used to delete nothing and say that it had. The name and what was
--    shared stay, so that the sums of the others still add up.
CREATE OR REPLACE FUNCTION public.leave_expense_group(p_group_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE expense_group_members m SET user_id = NULL
  WHERE m.group_id = p_group_id AND m.user_id = auth.uid() AND m.is_creator IS NOT TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'You can''t leave this group.';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_open_places_by_invite_code(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.join_expense_group(text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.leave_expense_group(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_open_places_by_invite_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_expense_group(text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_expense_group(uuid) TO authenticated;

-- With that, nobody needs to add themselves to a group directly, without its invite code.
DROP POLICY IF EXISTS "Creators and self can insert members" ON public.expense_group_members;
CREATE POLICY "Creators can insert members" ON public.expense_group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_expense_group_creator(group_id, auth.uid())
    AND (user_id IS NULL OR user_id = auth.uid())
  );

-- 4. An expense that came from a payment could not be deleted while the payment existed.
ALTER TABLE public.expense_settlements
  DROP CONSTRAINT IF EXISTS expense_settlements_transaction_id_fkey,
  ADD CONSTRAINT expense_settlements_transaction_id_fkey
    FOREIGN KEY (transaction_id) REFERENCES public.transactions(id) ON DELETE SET NULL;
