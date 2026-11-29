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
