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
