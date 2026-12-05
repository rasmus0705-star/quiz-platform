-- GPS invitations reuse the PIN session model. Rollback: remove the UI links;
-- do not remove customers or drafts already created by redeemed invitations.
CREATE TABLE quiz.organiser_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash bytea NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
  cancelled_at timestamptz,
  redeemed_at timestamptz,
  customer_id uuid REFERENCES quiz.customers(id) ON DELETE SET NULL,
  draft_id uuid REFERENCES quiz.quizzes(id) ON DELETE SET NULL,
  claim_hash bytea,
  session_id uuid REFERENCES quiz.sessions(id) ON DELETE SET NULL
);

ALTER TABLE quiz.organiser_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON quiz.organiser_invitations FROM PUBLIC, anon, authenticated;

CREATE FUNCTION quiz.create_organiser_invitation()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  invite_token text;
  invitation quiz.organiser_invitations%ROWTYPE;
BEGIN
  IF NOT quiz.check_session_is_admin() THEN RAISE EXCEPTION 'Adgang nægtet' USING ERRCODE = '42501'; END IF;
  invite_token := encode(extensions.gen_random_bytes(32), 'hex');
  INSERT INTO quiz.organiser_invitations (token_hash)
  VALUES (extensions.digest(invite_token, 'sha256'))
  RETURNING * INTO invitation;
  RETURN jsonb_build_object('token', invite_token, 'expires_at', invitation.expires_at);
END;
$$;

CREATE FUNCTION quiz.list_organiser_invitations()
RETURNS TABLE (id uuid, created_at timestamptz, expires_at timestamptz, status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT quiz.check_session_is_admin() THEN RAISE EXCEPTION 'Adgang nægtet' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT i.id, i.created_at, i.expires_at,
      CASE
        WHEN i.redeemed_at IS NOT NULL THEN 'used'
        WHEN i.cancelled_at IS NOT NULL THEN 'cancelled'
        WHEN i.expires_at <= now() THEN 'expired'
        ELSE 'active'
      END
    FROM quiz.organiser_invitations i ORDER BY i.created_at DESC LIMIT 100;
END;
$$;

CREATE FUNCTION quiz.cancel_organiser_invitation(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT quiz.check_session_is_admin() THEN RAISE EXCEPTION 'Adgang nægtet' USING ERRCODE = '42501'; END IF;
  UPDATE quiz.organiser_invitations
  SET cancelled_at = now()
  WHERE id = p_id AND cancelled_at IS NULL AND redeemed_at IS NULL AND expires_at > now();
  RETURN FOUND;
END;
$$;

CREATE FUNCTION quiz.redeem_organiser_invitation(p_token text, p_name text, p_pin text, p_claim text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  invitation quiz.organiser_invitations%ROWTYPE;
  organiser_name text := btrim(coalesce(p_name, ''));
  organiser_id uuid;
  draft uuid;
  new_session uuid;
  expiry timestamptz := now() + interval '24 hours';
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$' OR p_claim IS NULL OR p_claim !~ '^[0-9a-f]{64}$'
     OR length(organiser_name) NOT BETWEEN 2 AND 120
     OR p_pin IS NULL OR p_pin !~ '^[0-9]{6,8}$' THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  SELECT * INTO invitation FROM quiz.organiser_invitations
  WHERE token_hash = extensions.digest(p_token, 'sha256') FOR UPDATE;
  IF NOT FOUND OR invitation.cancelled_at IS NOT NULL OR invitation.expires_at <= now() THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  IF invitation.redeemed_at IS NOT NULL THEN
    -- Only the browser that completed the request may recover its original receipt.
    IF invitation.redeemed_at <= now() - interval '10 minutes'
       OR invitation.claim_hash IS DISTINCT FROM extensions.digest(p_claim, 'sha256')
       OR invitation.customer_id IS NULL OR invitation.draft_id IS NULL THEN
      RETURN jsonb_build_object('status', 'invalid');
    END IF;
    SELECT s.expires_at INTO expiry FROM quiz.sessions s
    WHERE s.id = invitation.session_id AND s.customer_id = invitation.customer_id
      AND s.is_admin = false AND s.expires_at > now();
    IF NOT FOUND THEN RETURN jsonb_build_object('status', 'invalid'); END IF;
    new_session := invitation.session_id;
    organiser_id := invitation.customer_id;
    draft := invitation.draft_id;
  ELSE
    INSERT INTO quiz.customers (name, pin_hash)
    VALUES (organiser_name, extensions.crypt(p_pin, extensions.gen_salt('bf')))
    RETURNING id INTO organiser_id;

    INSERT INTO quiz.quizzes (id, title, status, stop_order, customer_id, theme, hide_results)
    VALUES (gen_random_uuid(), 'Mit første GPS-løb', 'kladde', 'fri', organiser_id, 'standard', true)
    RETURNING id INTO draft;

    INSERT INTO quiz.sessions (customer_id, is_admin, expires_at) VALUES (organiser_id, false, expiry)
    RETURNING id INTO new_session;

    UPDATE quiz.organiser_invitations
    SET redeemed_at = now(), customer_id = organiser_id, draft_id = draft,
        claim_hash = extensions.digest(p_claim, 'sha256'), session_id = new_session
    WHERE id = invitation.id;
  END IF;
  RETURN jsonb_build_object('status', 'ok', 'customer_id', organiser_id, 'draft_id', draft,
    'session_id', new_session, 'expires_at', expiry);
END;
$$;

REVOKE ALL ON FUNCTION quiz.create_organiser_invitation(), quiz.list_organiser_invitations(),
  quiz.cancel_organiser_invitation(uuid), quiz.redeem_organiser_invitation(text,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION quiz.create_organiser_invitation(), quiz.list_organiser_invitations(),
  quiz.cancel_organiser_invitation(uuid), quiz.redeem_organiser_invitation(text,text,text,text) TO anon;
