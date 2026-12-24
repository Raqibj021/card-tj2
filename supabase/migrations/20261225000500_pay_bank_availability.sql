-- Live Vizora Pay bank visibility controls. Public may read; only platform admin may change.
create table if not exists public.pay_bank_settings(
 code text primary key check(code ~ '^[a-z0-9_-]{2,36}$'),
 enabled boolean not null default true,
 updated_at timestamptz not null default now()
);
insert into public.pay_bank_settings(code,enabled) values
('dc',true),('alif',true),('humo',true),('eskhata',true),('amonat',true),
('orien',true),('spitamen',true),('arvand',true),('ibt',true),('ssb',true),
('tawhid',true),('commerce',true),('icb',true),('development',true),
('active',true),('tejarat',true),('freedom',true),('vasl',true)
on conflict(code) do nothing;
alter table public.pay_bank_settings enable row level security;
revoke all on public.pay_bank_settings from anon,authenticated;
grant select on public.pay_bank_settings to anon,authenticated;
drop policy if exists pay_bank_settings_read on public.pay_bank_settings;
create policy pay_bank_settings_read on public.pay_bank_settings for select to anon,authenticated using(true);
create or replace function public.pay_admin_set_bank_enabled(p_code text,p_enabled boolean)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized';end if;
 if p_enabled is null then raise exception 'enabled must be specified'; end if;
 update public.pay_bank_settings set enabled=p_enabled,updated_at=now() where code=p_code;
 if not found then raise exception 'Bank not found'; end if;
end $$;
revoke all on function public.pay_admin_set_bank_enabled(text,boolean) from public;
grant execute on function public.pay_admin_set_bank_enabled(text,boolean) to authenticated;
-- Disabled bank destinations cannot appear on buyer-facing NFC pages.
create or replace function public.pay_public_register(p_slug text) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object(
   'id',r.id,'label',r.label,'business',m.name,'branch',coalesce(b.name,''),
   'payment',r.enable_payment,'card',case when r.enable_card then r.card_url else '' end,
   'reviews',case when r.enable_reviews then r.reviews_url else '' end,
   'wallets',case when r.enable_payment then (
      select coalesce(jsonb_agg(jsonb_build_object('bank',w.bank_code,'recipient',w.recipient) order by w.sort_order),'[]'::jsonb)
      from public.pay_wallets w
      join public.pay_bank_settings s on s.code=w.bank_code and s.enabled
      where w.register_id=r.id
   ) else '[]'::jsonb end
 ) from public.pay_registers r
 join public.pay_merchants m on m.id=r.merchant_id
 left join public.pay_branches b on b.id=r.branch_id
 where r.slug=p_slug and r.status='active' and m.status='active'
 limit 1
$$;
revoke all on function public.pay_public_register(text) from public;
grant execute on function public.pay_public_register(text) to anon,authenticated;
create or replace function private.pay_order_validate_banks() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.bank_codes is null or cardinality(new.bank_codes)<1 or cardinality(new.bank_codes)>18 then
   raise exception 'Select at least one bank'; end if;
 if exists(select 1 from unnest(new.bank_codes) b
     left join public.pay_bank_settings s on s.code=b and s.enabled
     where s.code is null) then raise exception 'One or more banks are not available'; end if;
 return new;
end $$;
drop trigger if exists pay_order_validate_banks on public.pay_orders;
create trigger pay_order_validate_banks before insert on public.pay_orders
for each row execute function private.pay_order_validate_banks();
