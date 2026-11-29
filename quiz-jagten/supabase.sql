-- Quizjagten: statistik og fejlmeldinger
-- KÃ¸r hele filen Ã©n gang i Supabase â†’ SQL Editor. Den kan kÃ¸res igen uden at Ã¸delÃ¦gge data.

-- 1) Tabeller ------------------------------------------------------------
create table if not exists public.question_stats (
  question_id text primary key,
  answered    integer not null default 0,
  correct     integer not null default 0,
  updated_at  timestamptz not null default now()
);

create table if not exists public.question_reports (
  id          bigint generated always as identity primary key,
  question_id text not null,
  reason      text not null check (reason in ('forkert_svar', 'uklart', 'foraeldet', 'andet')),
  comment     text check (char_length(comment) <= 500),
  created_at  timestamptz not null default now()
);

-- RLS slÃ¥et til uden policies = ingen kan lÃ¦se/skrive direkte via API'et.
-- Appen mÃ¥ kun bruge de to funktioner herunder.
alter table public.question_stats   enable row level security;
alter table public.question_reports enable row level security;

-- 2) Log svar (appen sender op til 50 ad gangen) ----------------------------
create or replace function public.log_answers(answers jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if jsonb_typeof(answers) <> 'array' or jsonb_array_length(answers) > 50 then
    raise exception 'Ugyldig forespÃ¸rgsel';
  end if;

  insert into question_stats as s (question_id, answered, correct)
  select a->>'q',
         count(*),
         count(*) filter (where (a->>'ok')::boolean)
  from jsonb_array_elements(answers) as a
  where a->>'q' ~ '^[a-z]{3}-[0-9]{4}$'
  group by a->>'q'
  on conflict (question_id) do update
    set answered   = s.answered + excluded.answered,
        correct    = s.correct  + excluded.correct,
        updated_at = now();
end;
$$;

-- 3) Fejlmelding ---------------------------------------------------------
create or replace function public.report_question(p_qid text, p_reason text, p_comment text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_qid !~ '^[a-z]{3}-[0-9]{4}$' then
    raise exception 'Ugyldigt spÃ¸rgsmÃ¥ls-id';
  end if;
  insert into question_reports (question_id, reason, comment)
  values (p_qid, p_reason, left(nullif(trim(p_comment), ''), 500));
end;
$$;

revoke all on function public.log_answers(jsonb) from public;
revoke all on function public.report_question(text, text, text) from public;
grant execute on function public.log_answers(jsonb) to anon, authenticated;
grant execute on function public.report_question(text, text, text) to anon, authenticated;

-- 4) Overblik til dig (kun synligt i dashboardet, ikke via API'et) -----------
-- ForeslÃ¥et niveau ud fra svarprocent, nÃ¥r et spÃ¸rgsmÃ¥l har mindst 30 svar.
create or replace view public.question_quality
with (security_invoker = true) as
select s.question_id,
       s.answered,
       s.correct,
       round(100.0 * s.correct / nullif(s.answered, 0)) as pct_rigtige,
       case
         when s.answered < 30 then null
         when s.correct::numeric / s.answered >= 0.80 then 1
         when s.correct::numeric / s.answered >= 0.60 then 2
         when s.correct::numeric / s.answered >= 0.35 then 3
         else 4
       end as foreslaaet_niveau,
       (select count(*) from question_reports r where r.question_id = s.question_id) as fejlmeldinger,
       s.updated_at
from question_stats s;

revoke all on public.question_quality from anon, authenticated;


-- F8.1: Custom quiz storage and RPCs. See additive migration 20261129163211_qj_custom_quizzes.sql.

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
    raise exception 'Title must contain 1â€“80 characters';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) not between 5 and 30 then
    raise exception 'A quiz must contain 5â€“30 questions';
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
          raise exception 'Each answer option must contain 1â€“120 characters';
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


-- Public quiz reads must never expose answer keys or timeline years.
create or replace function public.qj_get_custom_quiz(p_code text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'code', q.code,
    'title', q.title,
    'questions', coalesce((
      select pg_catalog.jsonb_agg(
        case item->>'type'
          when 'choice' then item - 'correctIndex'
          when 'year' then item - 'year'
          else item
        end order by ordinal
      )
      from pg_catalog.jsonb_array_elements(q.questions) with ordinality as source(item, ordinal)
    ), '[]'::jsonb),
    'expires_at', q.expires_at
  )
  from public.qj_custom_quizzes q
  where q.code = pg_catalog.upper(p_code)
    and q.status = 'live'
    and q.expires_at > now();
$$;
-- F8.2: user quiz playback, protected answer checks, and moderation reports.
-- Rollback (only before any reports need retaining):
--   drop function public.qj_get_custom_quiz_for_host(text);
--   drop function public.qj_check_custom_quiz_answer(text,integer,text);
--   drop function public.qj_report_custom_quiz(text,text,text);
--   drop table public.qj_custom_quiz_reports;

create table if not exists public.qj_custom_quiz_reports (
  id bigint generated always as identity primary key,
  quiz_id bigint not null references public.qj_custom_quizzes(id) on delete cascade,
  reason text not null check (reason in ('error', 'inappropriate')),
  comment text check (char_length(comment) <= 500),
  created_at timestamptz not null default now()
);
alter table public.qj_custom_quiz_reports enable row level security;
revoke all on public.qj_custom_quiz_reports from public, anon, authenticated;

create or replace function public.qj_get_custom_quiz_for_host(p_code text)
returns jsonb language sql security definer set search_path = '' as $$
  select pg_catalog.jsonb_build_object('code', q.code, 'title', q.title, 'questions', q.questions, 'expires_at', q.expires_at)
  from public.qj_custom_quizzes q
  where q.code = pg_catalog.upper(p_code) and q.status = 'live' and q.expires_at > now();
$$;

create or replace function public.qj_check_custom_quiz_answer(p_code text, p_question_index integer, p_answer text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare q public.qj_custom_quizzes%rowtype; item jsonb; answer_index integer; correct boolean; expected text;
begin
  select * into q from public.qj_custom_quizzes
   where code = pg_catalog.upper(p_code) and status = 'live' and expires_at > now();
  if not found then raise exception 'Quiz not found or expired'; end if;
  if p_question_index is null or p_question_index < 0 or p_question_index >= pg_catalog.jsonb_array_length(q.questions) then raise exception 'Question index is out of range'; end if;
  item := q.questions -> p_question_index;
  if item->>'type' = 'choice' then
    begin answer_index := btrim(coalesce(p_answer,''))::integer;
    exception when others then raise exception 'Answer must be an option number'; end;
    if answer_index not between 0 and 3 then raise exception 'Answer option is out of range'; end if;
    expected := item->'options'->>(item->>'correctIndex')::integer;
    correct := answer_index = (item->>'correctIndex')::integer;
  elsif item->>'type' = 'year' then
    begin answer_index := btrim(coalesce(p_answer,''))::integer;
    exception when others then raise exception 'Answer must be a year'; end;
    expected := item->>'year';
    correct := answer_index = (item->>'year')::integer;
  else raise exception 'Unsupported question type'; end if;
  return pg_catalog.jsonb_build_object('correct', correct, 'expected', expected, 'explanation', coalesce(item->>'explanation',''));
end; $$;

create or replace function public.qj_report_custom_quiz(p_code text, p_reason text, p_comment text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare quiz_id bigint; count_reports integer;
begin
  if p_reason not in ('error','inappropriate') then raise exception 'Invalid report reason'; end if;
  if char_length(coalesce(p_comment,'')) > 500 then raise exception 'Report comment is too long'; end if;
  select q.id into quiz_id from public.qj_custom_quizzes q
   where q.code = pg_catalog.upper(p_code) and q.status = 'live' and q.expires_at > now()
   for update;
  if quiz_id is null then raise exception 'Quiz not found or expired'; end if;
  insert into public.qj_custom_quiz_reports(quiz_id,reason,comment)
  values (quiz_id,p_reason,nullif(pg_catalog.btrim(p_comment),''));
  update public.qj_custom_quizzes q set reports_count=q.reports_count+1,updated_at=now()
   where q.id=quiz_id returning q.reports_count into count_reports;
  return count_reports;
end; $$;

revoke all on function public.qj_get_custom_quiz_for_host(text) from public;
revoke all on function public.qj_check_custom_quiz_answer(text,integer,text) from public;
revoke all on function public.qj_report_custom_quiz(text,text,text) from public;
grant execute on function public.qj_get_custom_quiz_for_host(text) to anon, authenticated;
grant execute on function public.qj_check_custom_quiz_answer(text,integer,text) to anon, authenticated;
grant execute on function public.qj_report_custom_quiz(text,text,text) to anon, authenticated;

-- F8.3: modest per-device creation limit, content filter, and report moderation.
-- Additive migration: existing quizzes and report records are retained.

create table if not exists public.qj_custom_quiz_creation_limits (
  device_hash text primary key check (device_hash ~ '^[a-f0-9]{64}$'),
  usage_date date not null,
  creations_today integer not null check (creations_today between 1 and 10),
  updated_at timestamptz not null default now()
);
alter table public.qj_custom_quiz_creation_limits enable row level security;
revoke all on public.qj_custom_quiz_creation_limits from public, anon, authenticated;

alter table public.qj_custom_quiz_reports add column if not exists device_hash text;
create unique index if not exists qj_custom_quiz_reports_one_per_device
  on public.qj_custom_quiz_reports(quiz_id, device_hash)
  where device_hash is not null;

-- The old endpoint remains available to privileged server code, but no longer
-- lets anonymous clients bypass the creation limit.
revoke all on function public.qj_create_custom_quiz(text,jsonb) from public, anon, authenticated;

create or replace function public.qj_create_custom_quiz_limited(p_title text, p_questions jsonb, p_device_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
  v_count integer;
  v_content text;
begin
  if p_device_id is null or p_device_id !~ '^[a-zA-Z0-9-]{16,64}$' then
    raise exception 'A valid device identifier is required';
  end if;
  perform public.qj_validate_custom_quiz(p_title, p_questions);
  v_content := coalesce(p_title,'') || ' ' || coalesce(p_questions::text,'');
  if v_content ~* '(^|[^[:alnum:]])(fuck|shit|bitch|cunt|luder|knep|fisse|pik)([^[:alnum:]]|$)' then
    raise exception 'Quiz text contains a blocked word';
  end if;

  v_hash := pg_catalog.encode(extensions.digest(p_device_id, 'sha256'), 'hex');
  insert into public.qj_custom_quiz_creation_limits(device_hash, usage_date, creations_today)
    values (v_hash, current_date, 1)
  on conflict (device_hash) do update
    set usage_date = current_date,
        creations_today = case
          when public.qj_custom_quiz_creation_limits.usage_date = current_date
            then public.qj_custom_quiz_creation_limits.creations_today + 1
          else 1
        end,
        updated_at = now()
    where public.qj_custom_quiz_creation_limits.usage_date <> current_date
       or public.qj_custom_quiz_creation_limits.creations_today < 10
  returning creations_today into v_count;
  if v_count is null then
    raise exception 'Daily limit reached: at most 10 new quizzes per device.';
  end if;
  return public.qj_create_custom_quiz(p_title, p_questions);
end;
$$;

create or replace function public.qj_report_custom_quiz(p_code text, p_reason text, p_comment text, p_device_id text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  quiz_id bigint;
  report_id bigint;
  count_reports integer;
  reporter_hash text;
begin
  if p_reason not in ('error','inappropriate') then raise exception 'Invalid report reason'; end if;
  if char_length(coalesce(p_comment,'')) > 500 then raise exception 'Report comment is too long'; end if;
  if p_device_id is null or p_device_id !~ '^[a-zA-Z0-9-]{16,64}$' then raise exception 'A valid device identifier is required'; end if;
  reporter_hash := pg_catalog.encode(extensions.digest(p_device_id, 'sha256'), 'hex');
  select q.id into quiz_id from public.qj_custom_quizzes q
   where q.code = pg_catalog.upper(p_code) and q.status = 'live' and q.expires_at > now()
   for update;
  if quiz_id is null then raise exception 'Quiz not found, hidden, or expired'; end if;
  insert into public.qj_custom_quiz_reports(quiz_id,reason,comment,device_hash)
  values (quiz_id,p_reason,nullif(pg_catalog.btrim(p_comment),''),reporter_hash)
  on conflict (quiz_id,device_hash) where device_hash is not null do nothing
  returning id into report_id;
  if report_id is not null then
    update public.qj_custom_quizzes q
       set reports_count=q.reports_count+1,
           status=case when q.reports_count+1 >= 3 then 'hidden' else q.status end,
           updated_at=now()
     where q.id=quiz_id
     returning q.reports_count into count_reports;
  else
    select q.reports_count into count_reports from public.qj_custom_quizzes q where q.id=quiz_id;
  end if;
  return count_reports;
end;
$$;

revoke all on function public.qj_create_custom_quiz_limited(text,jsonb,text) from public;
grant execute on function public.qj_create_custom_quiz_limited(text,jsonb,text) to anon, authenticated;
revoke all on function public.qj_report_custom_quiz(text,text,text) from public, anon, authenticated;
revoke all on function public.qj_report_custom_quiz(text,text,text,text) from public;
grant execute on function public.qj_report_custom_quiz(text,text,text,text) to anon, authenticated;

-- F8.3 correction: avoid a PL/pgSQL variable/column name collision.
create or replace function public.qj_report_custom_quiz(p_code text,p_reason text,p_comment text,p_device_id text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quiz_id bigint;
  v_report_id bigint;
  v_count_reports integer;
  v_reporter_hash text;
begin
  if p_reason not in ('error','inappropriate') then raise exception 'Invalid report reason'; end if;
  if char_length(coalesce(p_comment,'')) > 500 then raise exception 'Report comment is too long'; end if;
  if p_device_id is null or p_device_id !~ '^[a-zA-Z0-9-]{16,64}$' then raise exception 'A valid device identifier is required'; end if;
  v_reporter_hash := pg_catalog.encode(extensions.digest(p_device_id,'sha256'),'hex');
  select q.id into v_quiz_id from public.qj_custom_quizzes q
   where q.code=pg_catalog.upper(p_code) and q.status='live' and q.expires_at>now()
   for update;
  if v_quiz_id is null then raise exception 'Quiz not found, hidden, or expired'; end if;
  insert into public.qj_custom_quiz_reports(quiz_id,reason,comment,device_hash)
  values (v_quiz_id,p_reason,nullif(pg_catalog.btrim(p_comment),''),v_reporter_hash)
  on conflict (quiz_id,device_hash) where device_hash is not null do nothing
  returning id into v_report_id;
  if v_report_id is not null then
    update public.qj_custom_quizzes q
       set reports_count=q.reports_count+1,
           status=case when q.reports_count+1>=3 then 'hidden' else q.status end,
           updated_at=now()
     where q.id=v_quiz_id
     returning q.reports_count into v_count_reports;
  else
    select q.reports_count into v_count_reports from public.qj_custom_quizzes q where q.id=v_quiz_id;
  end if;
  return v_count_reports;
end;
$$;

-- Restrict live-host answer keys to the quiz creator's private edit secret.
revoke all on function public.qj_get_custom_quiz_for_host(text) from public, anon, authenticated;

create or replace function public.qj_get_custom_quiz_for_host(p_code text, p_edit_secret text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'code', q.code,
    'title', q.title,
    'questions', q.questions,
    'expires_at', q.expires_at
  )
  from public.qj_custom_quizzes q
  where q.code = pg_catalog.upper(p_code)
    and q.edit_secret_hash = pg_catalog.encode(extensions.digest(coalesce(p_edit_secret,''), 'sha256'), 'hex')
    and q.status = 'live'
    and q.expires_at > now();
$$;

revoke all on function public.qj_get_custom_quiz_for_host(text,text) from public;
grant execute on function public.qj_get_custom_quiz_for_host(text,text) to anon, authenticated;


-- T1: anonymized Quizjagten usage analytics (also kept as a timestamped repo migration).
-- T1: aggregate, non-identifying Quizjagten usage events.
-- Rollback (only if no retained event data is needed):
--   revoke all on function public.qj_get_event_summary(integer) from public, anon, authenticated;
--   revoke all on function public.qj_log_event(text,text,jsonb) from public, anon, authenticated;
--   drop function public.qj_get_event_summary(integer);
--   drop function public.qj_log_event(text,text,jsonb);
--   drop table public.qj_events;

create table public.qj_events (
  id bigint generated always as identity primary key,
  type text not null check (type in ('started','completed','screen_exit')),
  game text not null check (game in ('daily','practice','survival','read_aloud','duel','challenge','timeline','live','custom_quiz','quizmaster')),
  at timestamptz not null default now(),
  props jsonb not null default '{}'::jsonb check (pg_catalog.jsonb_typeof(props) = 'object')
);

create index qj_events_at_game_type_idx on public.qj_events (at desc, game, type);
alter table public.qj_events enable row level security;
revoke all on table public.qj_events from public, anon, authenticated;

create or replace function public.qj_log_event(p_type text, p_game text, p_props jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_props jsonb := coalesce(p_props, '{}'::jsonb);
  v_key text;
begin
  if p_type not in ('started','completed','screen_exit') then raise exception 'Invalid event type'; end if;
  if p_game not in ('daily','practice','survival','read_aloud','duel','challenge','timeline','live','custom_quiz','quizmaster') then raise exception 'Invalid game'; end if;
  if pg_catalog.jsonb_typeof(v_props) <> 'object' or pg_catalog.octet_length(v_props::text) > 500 then raise exception 'Invalid event properties'; end if;
  for v_key in select pg_catalog.jsonb_object_keys(v_props) loop
    if v_key not in ('screen','mode','count','result','step') then raise exception 'Invalid event property'; end if;
    if pg_catalog.jsonb_typeof(v_props -> v_key) not in ('string','number','boolean') then raise exception 'Invalid event property value'; end if;
  end loop;
  if v_props ? 'screen' and (v_props->>'screen') not in ('home','setup','question','answer','result','lobby','scoreboard','other') then raise exception 'Invalid screen'; end if;
  if v_props ? 'mode' and pg_catalog.char_length(v_props->>'mode') > 24 then raise exception 'Invalid mode'; end if;
  if v_props ? 'result' and (v_props->>'result') not in ('success','abandoned','completed') then raise exception 'Invalid result'; end if;
  if v_props ? 'count' and (v_props->>'count') !~ '^[0-9]{1,4}$' then raise exception 'Invalid count'; end if;
  insert into public.qj_events(type, game, props) values (p_type, p_game, v_props);
  delete from public.qj_events where at < now() - interval '180 days';
end;
$$;

create or replace function public.qj_get_event_summary(p_days integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with filtered as (
    select e.type, e.game, e.at, e.props
    from public.qj_events e
    where e.at >= now() - pg_catalog.make_interval(days => greatest(1, least(coalesce(p_days,30),90)))
  ), by_game as (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('game',g.game,'type',g.type,'count',g.n) order by g.game,g.type),'[]'::jsonb) as rows
    from (select game,type,count(*)::integer n from filtered group by game,type) g
  ), by_screen as (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('game',s.game,'screen',s.screen,'exits',s.n) order by s.game,s.screen),'[]'::jsonb) as rows
    from (select game,props->>'screen' screen,count(*)::integer n from filtered where type='screen_exit' and props ? 'screen' group by game,props->>'screen') s
  )
  select pg_catalog.jsonb_build_object('days',greatest(1,least(coalesce(p_days,30),90)),'by_game',by_game.rows,'by_screen',by_screen.rows)
  from by_game,by_screen;
$$;

revoke all on function public.qj_log_event(text,text,jsonb) from public;
revoke all on function public.qj_get_event_summary(integer) from public;
grant execute on function public.qj_log_event(text,text,jsonb) to anon, authenticated;
grant execute on function public.qj_get_event_summary(integer) to anon, authenticated;


-- T2: bounded client error log. Error payloads are scrubbed and deduplicated in the client.
-- Rollback (only if retained diagnostics are no longer needed):
--   revoke all on function public.qj_log_error(text,text,text,text,text) from public, anon, authenticated;
--   drop function public.qj_log_error(text,text,text,text,text);
--   drop table public.qj_client_errors;

create table public.qj_client_errors (
  id bigint generated always as identity primary key,
  message text not null check (char_length(message) between 1 and 400),
  stack text not null default '' check (octet_length(stack) <= 2048),
  url text not null default '' check (char_length(url) <= 256),
  ua_short text not null default '' check (char_length(ua_short) <= 40),
  app_version text not null default '' check (char_length(app_version) <= 20),
  created_at timestamptz not null default now()
);
create index qj_client_errors_created_at_idx on public.qj_client_errors (created_at desc);
alter table public.qj_client_errors enable row level security;
revoke all on table public.qj_client_errors from public, anon, authenticated;

create or replace function public.qj_log_error(p_message text, p_stack text default '', p_url text default '', p_ua_short text default '', p_app_version text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_message is null or pg_catalog.char_length(p_message) < 1 or pg_catalog.char_length(p_message) > 400 then raise exception 'Invalid error message'; end if;
  if pg_catalog.octet_length(coalesce(p_stack,'')) > 2048 then raise exception 'Error stack is too long'; end if;
  if pg_catalog.char_length(coalesce(p_url,'')) > 256 or coalesce(p_url,'') ~ '[?#]' then raise exception 'Invalid error URL'; end if;
  if pg_catalog.char_length(coalesce(p_ua_short,'')) > 40 or pg_catalog.char_length(coalesce(p_app_version,'')) > 20 then raise exception 'Invalid client metadata'; end if;
  insert into public.qj_client_errors(message,stack,url,ua_short,app_version)
  values (p_message,coalesce(p_stack,''),coalesce(p_url,''),coalesce(p_ua_short,''),coalesce(p_app_version,''));
  delete from public.qj_client_errors where created_at < now() - interval '30 days';
end;
$$;

revoke all on function public.qj_log_error(text,text,text,text,text) from public;
grant execute on function public.qj_log_error(text,text,text,text,text) to anon, authenticated;
