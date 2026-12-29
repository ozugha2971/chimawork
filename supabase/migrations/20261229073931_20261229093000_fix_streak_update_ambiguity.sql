/*
# Fix message streak updates

1. Updated Function
- `update_user_streak` now uses unambiguous variable names and qualified table columns.
- Message creation can update the sender's streak without PostgreSQL confusing a local variable with the `user_streaks.current_streak` column.

2. Security
- The function remains `SECURITY DEFINER` with a fixed `public` search path.
- Anonymous execution is revoked; authenticated execution is retained for the signed-in application.

3. Data Safety
- No rows, columns, or tables are deleted or changed.
- Existing streak values, longest streaks, active dates, and points continue to be updated with the same behavior.
*/

CREATE OR REPLACE FUNCTION public.update_user_streak(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := current_date;
  v_yesterday date := current_date - 1;
  v_current_streak integer;
  v_last_active date;
BEGIN
  SELECT us.current_streak, us.last_active_date
  INTO v_current_streak, v_last_active
  FROM public.user_streaks AS us
  WHERE us.user_id = p_user_id;

  IF NOT FOUND THEN
    INSERT INTO public.user_streaks (user_id, current_streak, longest_streak, last_active_date, total_points)
    VALUES (p_user_id, 1, 1, v_today, 10)
    ON CONFLICT (user_id) DO NOTHING;
    RETURN;
  END IF;

  IF v_last_active = v_today THEN
    RETURN;
  ELSIF v_last_active = v_yesterday THEN
    v_current_streak := v_current_streak + 1;
  ELSE
    v_current_streak := 1;
  END IF;

  UPDATE public.user_streaks AS us
  SET current_streak = v_current_streak,
      longest_streak = GREATEST(us.longest_streak, v_current_streak),
      last_active_date = v_today,
      total_points = us.total_points + 10
  WHERE us.user_id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.update_user_streak(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_user_streak(uuid) TO authenticated;
