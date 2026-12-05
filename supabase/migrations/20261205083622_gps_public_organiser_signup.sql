-- Open signup uses customer PIN sessions, never Supabase Auth admin identities.
-- Rollback: switch the form away from this RPC, then revoke its EXECUTE grant.
CREATE TABLE quiz.public_organiser_signups (
  request_hash bytea PRIMARY KEY,
  signup_day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  customer_id uuid REFERENCES quiz.customers(id) ON DELETE SET NULL,
  draft_id uuid REFERENCES quiz.quizzes(id) ON DELETE SET NULL,
  session_id uuid REFERENCES quiz.sessions(id) ON DELETE SET NULL
);
CREATE INDEX public_organiser_signups_day ON quiz.public_organiser_signups (signup_day);
ALTER TABLE quiz.public_organiser_signups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON quiz.public_organiser_signups FROM PUBLIC, anon, authenticated;

CREATE FUNCTION quiz.register_public_organiser(
  p_request text, p_name text, p_email text, p_org text, p_phone text, p_event_type text,
  p_expected date, p_message text, p_pin text, p_consent boolean, p_website text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  day_limit constant integer := 10;
  today date := (now() AT TIME ZONE 'Europe/Copenhagen')::date;
  name text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  org text := nullif(btrim(p_org), '');
  phone text := nullif(btrim(p_phone), '');
  event_type text := nullif(btrim(p_event_type), '');
  message text := nullif(btrim(p_message), '');
  notes text;
  receipt_hash bytea;
  receipt quiz.public_organiser_signups%ROWTYPE;
  organiser uuid;
  draft uuid;
  session uuid;
  expiry timestamptz := now() + interval '24 hours';
BEGIN
  IF nullif(btrim(p_website), '') IS NOT NULL OR p_consent IS NOT TRUE
     OR p_request IS NULL OR p_request !~ '^[0-9a-f]{64}$'
     OR p_pin IS NULL OR p_pin !~ '^[0-9]{6,8}$'
     OR length(name) NOT BETWEEN 2 AND 120 OR length(v_email) > 200
     OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'
     OR length(org) > 120 OR phone IS NULL OR length(phone) > 40 OR phone !~ '^[+0-9 ().-]+$'
     OR length(regexp_replace(phone, '[^0-9]', '', 'g')) NOT BETWEEN 8 AND 15 OR length(event_type) > 80 OR length(message) > 2000 THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  receipt_hash := extensions.digest(p_request, 'sha256');
  -- Serialise the quota check, duplicate check and account creation in one transaction.
  PERFORM pg_advisory_xact_lock(hashtextextended('quiz.public_organiser_signups', 0));

  SELECT * INTO receipt FROM quiz.public_organiser_signups WHERE request_hash = receipt_hash;
  IF FOUND THEN
    SELECT s.expires_at INTO expiry FROM quiz.sessions s
    JOIN quiz.customers c ON c.id = s.customer_id
    JOIN quiz.quizzes q ON q.id = receipt.draft_id AND q.customer_id = c.id
    WHERE s.id = receipt.session_id AND s.customer_id = receipt.customer_id
      AND s.is_admin = false AND s.expires_at > now() AND lower(btrim(c.email)) = v_email
      AND c.pin_hash = extensions.crypt(p_pin, c.pin_hash);
    IF NOT FOUND OR receipt.created_at <= now() - interval '10 minutes' THEN
      RETURN jsonb_build_object('status', 'existing');
    END IF;
    RETURN jsonb_build_object('status', 'ok', 'customer_id', receipt.customer_id, 'draft_id', receipt.draft_id,
      'session_id', receipt.session_id, 'expires_at', expiry);
  END IF;

  IF EXISTS (SELECT 1 FROM quiz.customers c WHERE lower(btrim(c.email)) = v_email) THEN
    RETURN jsonb_build_object('status', 'existing');
  END IF;
  IF (SELECT count(*) FROM quiz.public_organiser_signups s WHERE s.signup_day = today) >= day_limit THEN
    RETURN jsonb_build_object('status', 'daily_limit');
  END IF;
  DELETE FROM quiz.public_organiser_signups WHERE signup_day < today - 2;

  notes := concat_ws(E'\n', 'Oprettet via offentlig tilmelding. E-mail og telefon er ikke bekræftet.',
    'Arrangement: ' || event_type, 'Forventet dato: ' || p_expected::text, 'Besked: ' || message);
  INSERT INTO quiz.customers (name, email, phone, company, notes, pin_hash)
  VALUES (name, v_email, phone, org, notes, extensions.crypt(p_pin, extensions.gen_salt('bf')))
  RETURNING id INTO organiser;

  INSERT INTO quiz.orders (org_name, contact_name, email, phone, event_type, expected_date, message, consent_at, status, customer_id)
  VALUES (org, name, v_email, phone, event_type, p_expected, message, now(), 'oprettet', organiser);

  INSERT INTO quiz.quizzes (id, title, status, stop_order, customer_id, theme, hide_results)
  VALUES (gen_random_uuid(), 'Mit første GPS-løb', 'kladde', 'fri', organiser, 'standard', true)
  RETURNING id INTO draft;

  INSERT INTO quiz.sessions (customer_id, is_admin, expires_at) VALUES (organiser, false, expiry)
  RETURNING id INTO session;

  INSERT INTO quiz.public_organiser_signups (request_hash, signup_day, customer_id, draft_id, session_id)
  VALUES (receipt_hash, today, organiser, draft, session);
  RETURN jsonb_build_object('status', 'ok', 'customer_id', organiser, 'draft_id', draft,
    'session_id', session, 'expires_at', expiry);
END;
$$;

REVOKE ALL ON FUNCTION quiz.register_public_organiser(text,text,text,text,text,text,date,text,text,boolean,text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION quiz.register_public_organiser(text,text,text,text,text,text,date,text,text,boolean,text) TO anon;
