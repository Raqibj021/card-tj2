-- Funnel of /start: one row per browser session and step, no personal data.
create table if not exists public.start_funnel (
  session_id text not null,
  step text not null,
  created_at timestamptz not null default now(),
  primary key (session_id, step)
);
create index if not exists start_funnel_created_idx on public.start_funnel (created_at);
alter table public.start_funnel enable row level security;

create or replace function public.track_start_step(session text, step_name text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if session is null or length(session) not between 8 and 64 then return; end if;
  if step_name not in ('visit','started','form_done','code_sent','plans','pay','sent') then return; end if;
  insert into public.start_funnel(session_id, step) values (session, step_name)
  on conflict do nothing;
end;
$$;
revoke all on function public.track_start_step(text, text) from public;
grant execute on function public.track_start_step(text, text) to anon, authenticated;

create or replace function public.get_start_funnel(days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare result jsonb;
begin
  if not public.is_platform_admin() then raise exception 'forbidden'; end if;
  select jsonb_object_agg(s.step, coalesce(c.n, 0)) into result
    from unnest(array['visit','started','form_done','code_sent','plans','pay','sent']) as s(step)
    left join (
      select step, count(*) as n from public.start_funnel
       where created_at > now() - make_interval(days => greatest(1, least(days, 365)))
       group by step
    ) c on c.step = s.step;
  return result;
end;
$$;
revoke all on function public.get_start_funnel(integer) from public, anon;
grant execute on function public.get_start_funnel(integer) to authenticated;
