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
