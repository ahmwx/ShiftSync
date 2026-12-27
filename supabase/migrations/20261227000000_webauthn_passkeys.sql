-- Phase C.1: Passkeys / WebAuthn credentials & short-lived challenge tables
-- Strict RLS: users can inspect/rename/delete their own credentials; inserts,
-- counter updates, and challenge storage are strictly service_role only.

CREATE TABLE IF NOT EXISTS public.webauthn_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  credential_id text NOT NULL UNIQUE CHECK (char_length(credential_id) > 0),
  public_key text NOT NULL CHECK (char_length(public_key) > 0),
  counter bigint NOT NULL DEFAULT 0 CHECK (counter >= 0),
  transports text[] NOT NULL DEFAULT '{}'::text[],
  device_type text,
  backed_up boolean NOT NULL DEFAULT false,
  device_name text NOT NULL DEFAULT 'Passkey' CHECK (char_length(device_name) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  last_used_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_webauthn_credentials_user_id
  ON public.webauthn_credentials (user_id);

ALTER TABLE public.webauthn_credentials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "webauthn_credentials_owner_select" ON public.webauthn_credentials;
CREATE POLICY "webauthn_credentials_owner_select"
  ON public.webauthn_credentials
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "webauthn_credentials_owner_update" ON public.webauthn_credentials;
CREATE POLICY "webauthn_credentials_owner_update"
  ON public.webauthn_credentials
  FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "webauthn_credentials_owner_delete" ON public.webauthn_credentials;
CREATE POLICY "webauthn_credentials_owner_delete"
  ON public.webauthn_credentials
  FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid()));

-- Short-lived server-only challenge table (TTL 5 minutes).
-- RLS enabled with zero client policies so only service_role can access.
CREATE TABLE IF NOT EXISTS public.webauthn_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge text NOT NULL UNIQUE CHECK (char_length(challenge) > 0),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  ceremony text NOT NULL CHECK (ceremony IN ('register', 'authenticate')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_expires_at
  ON public.webauthn_challenges (expires_at);

CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_user_id
  ON public.webauthn_challenges (user_id);

ALTER TABLE public.webauthn_challenges ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.cleanup_expired_webauthn_challenges()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.webauthn_challenges
   WHERE expires_at <= timezone('utc'::text, now());
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cleanup_expired_webauthn_challenges() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_webauthn_challenges() TO service_role;
