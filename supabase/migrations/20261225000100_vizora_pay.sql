
-- Vizora Pay: separate, least-privilege data model. No transfers or payment credentials.
create table if not exists public.pay_merchants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text not null default '',
  status text not null default 'pending' check (status in ('pending','active','blocked')),
  review_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.pay_branches (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.pay_merchants(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  address text not null default '',
  created_at timestamptz not null default now(),
  unique(id,merchant_id)
);
create table if not exists public.pay_registers (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.pay_merchants(id) on delete cascade,
  branch_id uuid,
  slug text not null unique check (slug ~ '^[a-z0-9-]{8,64}$'),
  label text not null check (char_length(btrim(label)) between 1 and 100),
  status text not null default 'pending' check (status in ('pending','active','blocked')),
  enable_payment boolean not null default true,
  enable_card boolean not null default false,
  enable_reviews boolean not null default false,
  card_url text not null default '',
  reviews_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (branch_id,merchant_id) references public.pay_branches(id,merchant_id)
);
create table if not exists public.pay_wallets (
  id uuid primary key default gen_random_uuid(),
  register_id uuid not null references public.pay_registers(id) on delete cascade,
  bank_code text not null check (bank_code ~ '^[a-z0-9_-]{2,36}$'),
  recipient text not null check (char_length(btrim(recipient)) between 4 and 80),
  sort_order integer not null default 0 check (sort_order between 0 and 1000),
  created_at timestamptz not null default now(),
  unique(register_id,bank_code)
);
create table if not exists public.pay_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  merchant_id uuid references public.pay_merchants(id) on delete set null,
  kind text not null check(kind in ('stand','sticker','card','custom')),
  quantity integer not null check(quantity between 1 and 1000),
  bank_codes text[] not null default '{}',
  design_option text not null default 'standard',
  notes text not null default '',
  status text not null default 'new' check(status in ('new','processing','completed','cancelled')),
  price_tjs numeric(12,2),
  admin_note text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.pay_prices (
  kind text primary key check(kind in ('stand','sticker','card','custom')),
  price_tjs numeric(12,2) check(price_tjs >= 0),
  updated_at timestamptz not null default now()
);
insert into public.pay_prices(kind) values('stand'),('sticker'),('card'),('custom') on conflict do nothing;
create table if not exists public.pay_events (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid,
 merchant_id uuid references public.pay_merchants(id) on delete cascade,
 register_id uuid references public.pay_registers(id) on delete cascade,
 order_id uuid references public.pay_orders(id) on delete cascade,
 action text not null,
 detail jsonb not null default '{}',
 created_at timestamptz not null default now()
);
create index if not exists pay_merchants_owner_idx on public.pay_merchants(owner_id);
create index if not exists pay_branches_merchant_idx on public.pay_branches(merchant_id);
create index if not exists pay_registers_merchant_idx on public.pay_registers(merchant_id);
create index if not exists pay_wallets_register_idx on public.pay_wallets(register_id,sort_order);
create index if not exists pay_orders_owner_created_idx on public.pay_orders(owner_id,created_at desc);
create index if not exists pay_events_merchant_created_idx on public.pay_events(merchant_id,created_at desc);
alter table public.pay_merchants enable row level security;
alter table public.pay_branches enable row level security;
alter table public.pay_registers enable row level security;
alter table public.pay_wallets enable row level security;
alter table public.pay_orders enable row level security;
alter table public.pay_prices enable row level security;
alter table public.pay_events enable row level security;
revoke all on public.pay_merchants,public.pay_branches,public.pay_registers,public.pay_wallets,public.pay_orders,public.pay_prices,public.pay_events from anon, authenticated;
grant select,insert on public.pay_merchants to authenticated;
grant update(name,description) on public.pay_merchants to authenticated;
grant select,insert,delete on public.pay_branches to authenticated;
grant update(name,address) on public.pay_branches to authenticated;
grant select,insert,delete on public.pay_registers to authenticated;
grant update(label,branch_id,enable_payment,enable_card,enable_reviews,card_url,reviews_url) on public.pay_registers to authenticated;
grant select,insert,delete on public.pay_wallets to authenticated;
grant update(bank_code,recipient,sort_order) on public.pay_wallets to authenticated;
grant select,insert on public.pay_orders to authenticated;
grant select on public.pay_events to authenticated;
grant select on public.pay_prices to anon,authenticated;
drop policy if exists pay_merchants_owner_select on public.pay_merchants;
create policy pay_merchants_owner_select on public.pay_merchants for select to authenticated using ((select auth.uid())=owner_id or public.is_platform_admin());
drop policy if exists pay_merchants_owner_insert on public.pay_merchants;
create policy pay_merchants_owner_insert on public.pay_merchants for insert to authenticated with check ((select auth.uid())=owner_id and status='pending');
drop policy if exists pay_merchants_owner_update on public.pay_merchants;
create policy pay_merchants_owner_update on public.pay_merchants for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
drop policy if exists pay_branches_owner_all on public.pay_branches;
create policy pay_branches_owner_all on public.pay_branches for all to authenticated
 using (exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid())) or public.is_platform_admin())
 with check (exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid())));
drop policy if exists pay_registers_owner_all on public.pay_registers;
create policy pay_registers_owner_all on public.pay_registers for all to authenticated
 using (exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid())) or public.is_platform_admin())
 with check (status='pending' and exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid())));
-- register updates cannot alter status via column grants, but an active row must remain valid on update.
drop policy pay_registers_owner_all on public.pay_registers;
drop policy if exists pay_registers_owner_select on public.pay_registers;
create policy pay_registers_owner_select on public.pay_registers for select to authenticated using (exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid())) or public.is_platform_admin());
drop policy if exists pay_registers_owner_insert on public.pay_registers;
create policy pay_registers_owner_insert on public.pay_registers for insert to authenticated with check (status='pending' and exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid())));
drop policy if exists pay_registers_owner_update on public.pay_registers;
create policy pay_registers_owner_update on public.pay_registers for update to authenticated using (exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid()))) with check (exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid())));
drop policy if exists pay_registers_owner_delete on public.pay_registers;
create policy pay_registers_owner_delete on public.pay_registers for delete to authenticated using (exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid())));
drop policy if exists pay_wallets_owner_select on public.pay_wallets;
create policy pay_wallets_owner_select on public.pay_wallets for select to authenticated using (exists(select 1 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id where r.id=register_id and (m.owner_id=(select auth.uid()) or public.is_platform_admin())));
drop policy if exists pay_wallets_owner_insert on public.pay_wallets;
create policy pay_wallets_owner_insert on public.pay_wallets for insert to authenticated with check (exists(select 1 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id where r.id=register_id and m.owner_id=(select auth.uid())));
drop policy if exists pay_wallets_owner_update on public.pay_wallets;
create policy pay_wallets_owner_update on public.pay_wallets for update to authenticated using (exists(select 1 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id where r.id=register_id and m.owner_id=(select auth.uid()))) with check (exists(select 1 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id where r.id=register_id and m.owner_id=(select auth.uid())));
drop policy if exists pay_wallets_owner_delete on public.pay_wallets;
create policy pay_wallets_owner_delete on public.pay_wallets for delete to authenticated using (exists(select 1 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id where r.id=register_id and m.owner_id=(select auth.uid())));
drop policy if exists pay_orders_owner_select on public.pay_orders;
create policy pay_orders_owner_select on public.pay_orders for select to authenticated using (owner_id=(select auth.uid()) or public.is_platform_admin());
drop policy if exists pay_orders_owner_insert on public.pay_orders;
create policy pay_orders_owner_insert on public.pay_orders for insert to authenticated with check(owner_id=(select auth.uid()) and status='new' and price_tjs is null and admin_note='' and (merchant_id is null or exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid()))));
drop policy if exists pay_events_owner_select on public.pay_events;
create policy pay_events_owner_select on public.pay_events for select to authenticated using (public.is_platform_admin() or (merchant_id is not null and exists(select 1 from public.pay_merchants m where m.id=merchant_id and m.owner_id=(select auth.uid()))) or (order_id is not null and exists(select 1 from public.pay_orders o where o.id=order_id and o.owner_id=(select auth.uid()))));
drop policy if exists pay_prices_public_read on public.pay_prices;
create policy pay_prices_public_read on public.pay_prices for select to anon,authenticated using(true);
-- Trigger-owned audit log and review reset; no direct client access.
create schema if not exists private;
revoke all on schema private from public,anon,authenticated;
create or replace function private.pay_track() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_merchant uuid; v_register uuid; v_order uuid; v_detail jsonb;
begin
 if TG_TABLE_NAME='pay_wallets' then
   v_register:=coalesce(new.register_id,old.register_id);
   select merchant_id into v_merchant from public.pay_registers where id=v_register;
   -- Account edits require a fresh approval; NFC slug remains stable.
   update public.pay_registers set status='pending',updated_at=now() where id=v_register and status='active';
   v_detail:=jsonb_build_object('bank',coalesce(new.bank_code,old.bank_code),'change','wallet');
 elsif TG_TABLE_NAME='pay_registers' then
   v_register:=coalesce(new.id,old.id);v_merchant:=coalesce(new.merchant_id,old.merchant_id);
   v_detail:=jsonb_build_object('label',coalesce(new.label,old.label));
 elsif TG_TABLE_NAME='pay_merchants' then
   v_merchant:=coalesce(new.id,old.id);v_detail:=jsonb_build_object('name',coalesce(new.name,old.name));
 elsif TG_TABLE_NAME='pay_orders' then
   v_order:=coalesce(new.id,old.id);v_merchant:=coalesce(new.merchant_id,old.merchant_id);
   v_detail:=jsonb_build_object('kind',coalesce(new.kind,old.kind),'quantity',coalesce(new.quantity,old.quantity));
 else return coalesce(new,old);end if;
 insert into public.pay_events(actor_id,merchant_id,register_id,order_id,action,detail)
 values(auth.uid(),v_merchant,v_register,v_order,TG_TABLE_NAME||'.'||lower(TG_OP),v_detail);
 return coalesce(new,old);
end $$;
drop trigger if exists pay_merchants_log on public.pay_merchants;
create trigger pay_merchants_log after insert or update or delete on public.pay_merchants for each row execute function private.pay_track();
drop trigger if exists pay_registers_log on public.pay_registers;
create trigger pay_registers_log after insert or update or delete on public.pay_registers for each row execute function private.pay_track();
drop trigger if exists pay_wallets_log on public.pay_wallets;
create trigger pay_wallets_log after insert or update or delete on public.pay_wallets for each row execute function private.pay_track();
drop trigger if exists pay_orders_log on public.pay_orders;
create trigger pay_orders_log after insert or update on public.pay_orders for each row execute function private.pay_track();
-- Public read returns only enabled approved destinations; unpublished details are private.
create or replace function public.pay_public_register(p_slug text) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object(
   'id',r.id,'label',r.label,'business',m.name,'branch',coalesce(b.name,''),
   'payment',r.enable_payment,'card',case when r.enable_card then r.card_url else '' end,
   'reviews',case when r.enable_reviews then r.reviews_url else '' end,
   'wallets',case when r.enable_payment then (
      select coalesce(jsonb_agg(jsonb_build_object('bank',w.bank_code,'recipient',w.recipient) order by w.sort_order),'[]'::jsonb)
      from public.pay_wallets w where w.register_id=r.id
   ) else '[]'::jsonb end
 ) from public.pay_registers r
 join public.pay_merchants m on m.id=r.merchant_id
 left join public.pay_branches b on b.id=r.branch_id
 where r.slug=p_slug and r.status='active' and m.status='active'
 limit 1
$$;
revoke all on function public.pay_public_register(text) from public;
grant execute on function public.pay_public_register(text) to anon,authenticated;
-- Admin-only status and price controls; never callable as anonymous.
create or replace function public.pay_admin_review(p_kind text,p_id uuid,p_status text,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 if char_length(coalesce(p_note,''))>1000 then raise exception 'Note too long'; end if;
 if p_kind='merchant' and p_status in ('pending','active','blocked') then
   update public.pay_merchants set status=p_status,review_note=coalesce(p_note,''),updated_at=now() where id=p_id;
 elsif p_kind='register' and p_status in ('pending','active','blocked') then
   if p_status='active' and not exists (
      select 1 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id
      where r.id=p_id and m.status='active' and (
       (r.enable_payment and exists(select 1 from public.pay_wallets w where w.register_id=r.id))
       or (r.enable_card and r.card_url~'^https://') or (r.enable_reviews and r.reviews_url~'^https://')
      )
   ) then raise exception 'Activate merchant and configure at least one valid destination first'; end if;
   update public.pay_registers set status=p_status,updated_at=now() where id=p_id;
 elsif p_kind='order' and p_status in ('new','processing','completed','cancelled') then
   update public.pay_orders set status=p_status,admin_note=coalesce(p_note,'') where id=p_id;
 else raise exception 'Invalid review request'; end if;
 if not found then raise exception 'Record not found'; end if;
end $$;
revoke all on function public.pay_admin_review(text,uuid,text,text) from public;
grant execute on function public.pay_admin_review(text,uuid,text,text) to authenticated;
create or replace function public.pay_admin_set_price(p_kind text,p_price numeric)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 if p_kind not in ('stand','sticker','card','custom') or (p_price is not null and (p_price<0 or p_price>9999999)) then raise exception 'Invalid price'; end if;
 update public.pay_prices set price_tjs=p_price,updated_at=now() where kind=p_kind;
 if not found then raise exception 'Price entry missing'; end if;
end $$;
revoke all on function public.pay_admin_set_price(text,numeric) from public;
grant execute on function public.pay_admin_set_price(text,numeric) to authenticated;
