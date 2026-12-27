-- Phase D.1: Append-only security & activity audit_events log
-- Admins can SELECT events strictly for their own institution.
-- No client INSERT/UPDATE/DELETE policies exist (writes are service_role only).
-- Includes a 90-day retention pruning function (service_role only).

CREATE TABLE IF NOT EXISTS public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid REFERENCES public.institutions(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(action) BETWEEN 2 AND 80),
  target_type text,
  target_id text,
  ip_hash text CHECK (ip_hash IS NULL OR char_length(ip_hash) = 64),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_audit_events_institution_created
  ON public.audit_events (institution_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_events_action_created
  ON public.audit_events (action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_events_created_at
  ON public.audit_events (created_at);

CREATE INDEX IF NOT EXISTS idx_audit_events_actor_id
  ON public.audit_events (actor_id);

ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_events_admin_select" ON public.audit_events;
CREATE POLICY "audit_events_admin_select"
  ON public.audit_events
  FOR SELECT
  TO authenticated
  USING (
    institution_id IS NOT NULL
    AND institution_id = private.get_institution_id()
    AND private.get_user_role() = 'admin'::public.user_role
  );

-- 90-day retention cleanup helper (call from scheduled job / operator CLI).
CREATE OR REPLACE FUNCTION public.prune_old_audit_events(p_retention_days integer DEFAULT 90)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_days integer := GREATEST(7, COALESCE(p_retention_days, 90));
  v_deleted integer;
BEGIN
  DELETE FROM public.audit_events
   WHERE created_at < timezone('utc'::text, now()) - make_interval(days => v_days);
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prune_old_audit_events(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_old_audit_events(integer) TO service_role;
