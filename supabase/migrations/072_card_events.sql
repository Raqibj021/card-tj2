-- What visitors do with a card, without anything about the visitor:
-- opened it, saved the contact, called, wrote on WhatsApp. Feeds the weekly report.
create table if not exists public.card_events (
  id bigint generated always as identity primary key,
  card_id uuid not null references public.cards(id) on delete cascade,
  kind text not null check (kind in ('view','save','call','whatsapp','telegram','share')),
  created_at timestamptz not null default now()
);
create index if not exists card_events_card_time on public.card_events (card_id, created_at desc);
alter table public.card_events enable row level security;

create or replace function public.record_card_event(target_card_id uuid, event_kind text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if event_kind not in ('save','call','whatsapp','telegram','share') then return; end if;
  if not exists (select 1 from public.cards where id = target_card_id
                  and review_status = 'approved' and visibility in ('public','public_organization')) then
    return;
  end if;
  insert into public.card_events (card_id, kind) values (target_card_id, event_kind);
end $$;
grant execute on function public.record_card_event(uuid, text) to anon, authenticated;

create or replace function public.increment_card_views(target_card_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.cards set views = views + 1
   where id = target_card_id and review_status = 'approved'
     and visibility in ('public', 'public_organization');
  if found then
    insert into public.card_events (card_id, kind) values (target_card_id, 'view');
  end if;
end $$;
grant execute on function public.increment_card_views(uuid) to anon, authenticated;

create or replace function public.get_my_card_stats(days int default 7)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'cardId', c.id, 'slug', c.slug, 'views', c.views,
    'periodViews', (select count(*) from public.card_events e where e.card_id = c.id and e.kind = 'view' and e.created_at > now() - make_interval(days => days)),
    'periodSaves', (select count(*) from public.card_events e where e.card_id = c.id and e.kind = 'save' and e.created_at > now() - make_interval(days => days)),
    'periodContacts', (select count(*) from public.card_events e where e.card_id = c.id and e.kind in ('call','whatsapp','telegram') and e.created_at > now() - make_interval(days => days))
  )), '[]'::jsonb)
  from public.cards c where c.owner_id = auth.uid();
$$;
grant execute on function public.get_my_card_stats(int) to authenticated;
