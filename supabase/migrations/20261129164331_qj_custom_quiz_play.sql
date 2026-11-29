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
