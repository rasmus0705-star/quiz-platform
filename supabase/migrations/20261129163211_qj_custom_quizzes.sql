-- F8.1: anonymous user-created quizzes. All changes are additive.
-- Rollback (manual, only if no quiz data must be retained):
--   revoke execute on function public.qj_create_custom_quiz(text,jsonb) from public, anon, authenticated;
--   revoke execute on function public.qj_get_custom_quiz(text) from public, anon, authenticated;
--   revoke execute on function public.qj_get_custom_quiz_for_edit(text,text) from public, anon, authenticated;
--   revoke execute on function public.qj_update_custom_quiz(text,text,text,jsonb) from public, anon, authenticated;
--   revoke execute on function public.qj_extend_custom_quiz(text,text) from public, anon, authenticated;
--   drop function public.qj_create_custom_quiz(text,jsonb);
--   drop function public.qj_get_custom_quiz(text);
--   drop function public.qj_get_custom_quiz_for_edit(text,text);
--   drop function public.qj_update_custom_quiz(text,text,text,jsonb);
--   drop function public.qj_extend_custom_quiz(text,text);
--   drop table public.qj_custom_quizzes;

create table if not exists public.qj_custom_quizzes (
  id bigint generated always as identity primary key,
  code text not null unique check (code ~ '^[A-F0-9]{8}$'),
  edit_secret_hash text not null check (edit_secret_hash ~ '^[a-f0-9]{64}$'),
  title text not null check (char_length(title) between 1 and 80),
  questions jsonb not null check (jsonb_typeof(questions) = 'array'),
  status text not null default 'live' check (status in ('live', 'hidden', 'removed')),
  reports_count integer not null default 0 check (reports_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '90 days')
);

alter table public.qj_custom_quizzes enable row level security;
revoke all on public.qj_custom_quizzes from public, anon, authenticated;

create or replace function public.qj_validate_custom_quiz(p_title text, p_questions jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item jsonb;
  option_text text;
  answer_index integer;
begin
  if p_title is null or char_length(btrim(p_title)) not between 1 and 80 then
    raise exception 'Title must contain 1–80 characters';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) not between 5 and 30 then
    raise exception 'A quiz must contain 5–30 questions';
  end if;
  if pg_catalog.octet_length(p_questions::text) > 40000 then
    raise exception 'Quiz content is too large';
  end if;
  for item in select value from jsonb_array_elements(p_questions) loop
    if item->>'type' = 'choice' then
      if char_length(btrim(coalesce(item->>'question',''))) not between 1 and 240
        or jsonb_typeof(item->'options') <> 'array'
        or jsonb_array_length(item->'options') <> 4 then
        raise exception 'Each choice question needs text and four options';
      end if;
      for option_text in select value #>> '{}' from jsonb_array_elements(item->'options') loop
        if char_length(btrim(coalesce(option_text,''))) not between 1 and 120 then
          raise exception 'Each answer option must contain 1–120 characters';
        end if;
      end loop;
      begin answer_index := (item->>'correctIndex')::integer;
      exception when others then raise exception 'Choice question has an invalid correct answer'; end;
      if answer_index not between 0 and 3 then raise exception 'Choice question has an invalid correct answer'; end if;
    elsif item->>'type' = 'year' then
      if char_length(btrim(coalesce(item->>'event',''))) not between 1 and 240 then
        raise exception 'Each year question needs an event';
      end if;
      begin answer_index := (item->>'year')::integer;
      exception when others then raise exception 'Year question has an invalid year'; end;
      if answer_index not between 1 and 2100 then raise exception 'Year must be between 1 and 2100'; end if;
    else
      raise exception 'Question type must be choice or year';
    end if;
    if char_length(coalesce(item->>'explanation','')) > 500 then raise exception 'Explanation is too long'; end if;
  end loop;
end;
$$;

create or replace function public.qj_create_custom_quiz(p_title text, p_questions jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_code text; v_secret text;
begin
  perform public.qj_validate_custom_quiz(p_title, p_questions);
  v_secret := pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');
  loop
    v_code := pg_catalog.substr(pg_catalog.upper(pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '')), 1, 8);
    exit when not exists (select 1 from public.qj_custom_quizzes q where q.code = v_code);
  end loop;
  insert into public.qj_custom_quizzes(code, edit_secret_hash, title, questions)
  values (v_code, pg_catalog.encode(extensions.digest(v_secret, 'sha256'), 'hex'), btrim(p_title), p_questions);
  return pg_catalog.jsonb_build_object('code', v_code, 'edit_secret', v_secret, 'expires_at', now() + interval '90 days');
end;
$$;

create or replace function public.qj_get_custom_quiz(p_code text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object('code', q.code, 'title', q.title, 'questions', q.questions, 'expires_at', q.expires_at)
  from public.qj_custom_quizzes q
  where q.code = pg_catalog.upper(p_code) and q.status = 'live' and q.expires_at > now();
$$;

create or replace function public.qj_get_custom_quiz_for_edit(p_code text, p_edit_secret text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object('code', q.code, 'title', q.title, 'questions', q.questions, 'expires_at', q.expires_at)
  from public.qj_custom_quizzes q
  where q.code = pg_catalog.upper(p_code)
    and q.edit_secret_hash = pg_catalog.encode(extensions.digest(coalesce(p_edit_secret,''), 'sha256'), 'hex');
$$;

create or replace function public.qj_update_custom_quiz(p_code text, p_edit_secret text, p_title text, p_questions jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_expires timestamptz;
begin
  perform public.qj_validate_custom_quiz(p_title, p_questions);
  update public.qj_custom_quizzes q
    set title = btrim(p_title), questions = p_questions, updated_at = now()
    where q.code = pg_catalog.upper(p_code)
      and q.edit_secret_hash = pg_catalog.encode(extensions.digest(coalesce(p_edit_secret,''), 'sha256'), 'hex')
      and q.status = 'live'
    returning q.expires_at into v_expires;
  if v_expires is null then raise exception 'Quiz not found or edit link is invalid'; end if;
  return pg_catalog.jsonb_build_object('code', pg_catalog.upper(p_code), 'expires_at', v_expires);
end;
$$;

create or replace function public.qj_extend_custom_quiz(p_code text, p_edit_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_expires timestamptz;
begin
  update public.qj_custom_quizzes q
    set expires_at = now() + interval '90 days', updated_at = now()
    where q.code = pg_catalog.upper(p_code)
      and q.edit_secret_hash = pg_catalog.encode(extensions.digest(coalesce(p_edit_secret,''), 'sha256'), 'hex')
      and q.status = 'live'
    returning q.expires_at into v_expires;
  if v_expires is null then raise exception 'Quiz not found or edit link is invalid'; end if;
  return pg_catalog.jsonb_build_object('code', pg_catalog.upper(p_code), 'expires_at', v_expires);
end;
$$;

revoke all on function public.qj_validate_custom_quiz(text,jsonb) from public, anon, authenticated;
revoke all on function public.qj_create_custom_quiz(text,jsonb) from public;
revoke all on function public.qj_get_custom_quiz(text) from public;
revoke all on function public.qj_get_custom_quiz_for_edit(text,text) from public;
revoke all on function public.qj_update_custom_quiz(text,text,text,jsonb) from public;
revoke all on function public.qj_extend_custom_quiz(text,text) from public;
grant execute on function public.qj_create_custom_quiz(text,jsonb) to anon, authenticated;
grant execute on function public.qj_get_custom_quiz(text) to anon, authenticated;
grant execute on function public.qj_get_custom_quiz_for_edit(text,text) to anon, authenticated;
grant execute on function public.qj_update_custom_quiz(text,text,text,jsonb) to anon, authenticated;
grant execute on function public.qj_extend_custom_quiz(text,text) to anon, authenticated;
