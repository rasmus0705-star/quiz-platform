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
