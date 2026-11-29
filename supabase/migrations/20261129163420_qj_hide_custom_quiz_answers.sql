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
