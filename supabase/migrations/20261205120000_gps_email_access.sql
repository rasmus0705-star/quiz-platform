-- Server-only email challenges for GPS organisers. Rollback: disable email access in config and remove its Edge Function.
CREATE TABLE quiz.email_access_challenges (
  id uuid PRIMARY KEY,
  email text NOT NULL,
  organiser_name text,
  code_hash text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '10 minutes',
  attempts integer NOT NULL DEFAULT 0,
  used_at timestamptz
);
CREATE INDEX email_access_challenges_email_time ON quiz.email_access_challenges (email, sent_at DESC);
CREATE INDEX email_access_challenges_time ON quiz.email_access_challenges (sent_at);

CREATE TABLE quiz.email_access_accounts (
  email text PRIMARY KEY,
  customer_id uuid NOT NULL UNIQUE REFERENCES quiz.customers(id) ON DELETE CASCADE
);

ALTER TABLE quiz.email_access_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz.email_access_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON quiz.email_access_challenges, quiz.email_access_accounts FROM PUBLIC, anon, authenticated;

CREATE FUNCTION quiz.reserve_email_access(p_id uuid, p_email text, p_name text, p_hash text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  -- Serialise reservation so the send limits also hold for concurrent requests.
  PERFORM pg_advisory_xact_lock(hashtextextended('quiz.email_access.rate_limit', 0));
  DELETE FROM quiz.email_access_challenges WHERE sent_at < now() - interval '24 hours';
  IF EXISTS (
    SELECT 1 FROM quiz.email_access_challenges
    WHERE email = p_email AND sent_at > now() - interval '1 minute'
  ) OR (
    SELECT count(*) FROM quiz.email_access_challenges WHERE email = p_email
  ) >= 5 OR (
    SELECT count(*) FROM quiz.email_access_challenges WHERE sent_at > now() - interval '1 hour'
  ) >= 30 OR (
    SELECT count(*) FROM quiz.email_access_challenges
  ) >= 90 THEN
    RETURN false;
  END IF;

  UPDATE quiz.email_access_challenges
  SET used_at = now()
  WHERE email = p_email AND used_at IS NULL AND expires_at > now();
  INSERT INTO quiz.email_access_challenges (id, email, organiser_name, code_hash)
  VALUES (p_id, p_email, p_name, p_hash);
  RETURN true;
END;
$$;

CREATE FUNCTION quiz.finish_email_access(p_id uuid, p_hash text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  challenge quiz.email_access_challenges%ROWTYPE;
  organiser_id uuid;
  draft_id uuid;
  new_session uuid;
  expiry timestamptz := now() + interval '24 hours';
BEGIN
  SELECT * INTO challenge FROM quiz.email_access_challenges
  WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR challenge.used_at IS NOT NULL OR challenge.expires_at <= now() OR challenge.attempts >= 5 THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  IF challenge.code_hash <> p_hash THEN
    UPDATE quiz.email_access_challenges SET attempts = attempts + 1 WHERE id = p_id;
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('quiz.email_access.account:' || challenge.email, 0));
  UPDATE quiz.email_access_challenges SET used_at = now() WHERE id = p_id;

  SELECT customer_id INTO organiser_id FROM quiz.email_access_accounts WHERE email = challenge.email;
  IF organiser_id IS NULL THEN
    -- Do not attach a legacy account or a pending request to a new email login.
    IF EXISTS (SELECT 1 FROM quiz.customers WHERE lower(btrim(email)) = challenge.email) THEN
      RETURN jsonb_build_object('status', 'use_pin');
    END IF;
    IF challenge.organiser_name IS NULL THEN
      RETURN jsonb_build_object('status', 'needs_signup');
    END IF;
    INSERT INTO quiz.customers (name, email) VALUES (challenge.organiser_name, challenge.email)
    RETURNING id INTO organiser_id;
    INSERT INTO quiz.email_access_accounts (email, customer_id) VALUES (challenge.email, organiser_id);
    INSERT INTO quiz.quizzes (id, title, status, stop_order, customer_id, theme, hide_results)
    VALUES (gen_random_uuid(), 'Mit første GPS-løb', 'kladde', 'fri', organiser_id, 'standard', true)
    RETURNING id INTO draft_id;
  END IF;

  INSERT INTO quiz.sessions (customer_id, is_admin, expires_at) VALUES (organiser_id, false, expiry)
  RETURNING id INTO new_session;
  RETURN jsonb_build_object(
    'status', 'ok', 'session_id', new_session, 'customer_id', organiser_id,
    'expires_at', expiry, 'draft_id', draft_id
  );
END;
$$;

REVOKE ALL ON FUNCTION quiz.reserve_email_access(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION quiz.finish_email_access(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION quiz.reserve_email_access(uuid, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION quiz.finish_email_access(uuid, text) TO service_role;
