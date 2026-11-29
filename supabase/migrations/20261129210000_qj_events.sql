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
