-- Anonymous per-shop analytics. No identity, IP, card number, amount, or bank-transfer history is collected.
create table private.pay_shop_visits (
 merchant_id uuid not null references public.pay_merchants(id) on delete cascade,
 register_id uuid not null,
 visit_id uuid not null,
 opened_at timestamptz not null default now(),
 banks text[] not null default '{}',
 primary key(register_id,visit_id),
 check (cardinality(banks)<=18)
);
create index pay_shop_visits_merchant_opened_idx on private.pay_shop_visits(merchant_id,opened_at);
alter table private.pay_shop_visits enable row level security;
revoke all on private.pay_shop_visits from public,anon,authenticated;

-- The bank does not report successful transfers to Vizora. A shop owner can optionally
-- enter the daily total they personally reconciled. Null means not reconciled, not zero.
create table private.pay_shop_payment_check (
 merchant_id uuid not null references public.pay_merchants(id) on delete cascade,
 day date not null,
 confirmed_count integer not null check (confirmed_count between 0 and 100000),
 updated_at timestamptz not null default now(),
 primary key(merchant_id,day)
);
alter table private.pay_shop_payment_check enable row level security;
revoke all on private.pay_shop_payment_check from public,anon,authenticated;

create or replace function public.pay_public_register_visit(p_slug text,p_visit uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v jsonb;
begin
 v:=public.pay_public_register(p_slug);
 if v is not null and p_visit is not null then
  insert into private.pay_shop_visits(merchant_id,register_id,visit_id)
  select r.merchant_id,r.id,p_visit from public.pay_registers r where r.id=(v->>'id')::uuid
  on conflict do nothing;
 end if;
 return v;
end $$;
revoke all on function public.pay_public_register_visit(text,uuid) from public;
grant execute on function public.pay_public_register_visit(text,uuid) to anon,authenticated;

create or replace function public.pay_track_shop_bank(p_slug text,p_visit uuid,p_bank text)
returns void language plpgsql security definer set search_path='' as $$
begin
 -- Only an existing, recent page visit and an enabled bank on the same public sign count.
 update private.pay_shop_visits v set banks=array_append(v.banks,p_bank)
 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id
 where v.register_id=r.id and r.slug=p_slug and v.visit_id=p_visit and v.opened_at>=now()-interval '24 hours'
  and r.status='active' and m.status='active' and r.enable_payment and not (p_bank=any(v.banks))
  and exists(select 1 from public.pay_wallets w join public.pay_bank_settings b on b.code=w.bank_code and b.enabled where w.register_id=r.id and w.bank_code=p_bank);
end $$;
revoke all on function public.pay_track_shop_bank(text,uuid,text) from public;
grant execute on function public.pay_track_shop_bank(text,uuid,text) to anon,authenticated;

create or replace function public.pay_shop_stats(p_merchant uuid,p_days integer default 7)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d_today date:=(now() at time zone 'Asia/Dushanbe')::date; d_first date; result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.pay_merchants m where m.id=p_merchant and (m.owner_id=auth.uid() or public.is_platform_admin())) then raise exception 'Not authorized'; end if;
 d_first:=greatest(date '2026-12-29',d_today-(least(90,greatest(1,coalesce(p_days,7)))-1));
 with raw as (
  select (v.opened_at at time zone 'Asia/Dushanbe')::date as day,v.banks
  from private.pay_shop_visits v
  where v.merchant_id=p_merchant and v.opened_at >= (d_first::timestamp at time zone 'Asia/Dushanbe')
 ), totals as (
  select day,count(*)::integer as visits,count(*) filter(where cardinality(banks)>0)::integer as intents from raw group by day
 ), calendar as (
  select d_first+i as day from generate_series(0,greatest(0,d_today-d_first)) i
 ), per_day as (
  select c.day,coalesce(t.visits,0) as visits,coalesce(t.intents,0) as intents,p.confirmed_count as confirmed
  from calendar c left join totals t using(day) left join private.pay_shop_payment_check p on p.merchant_id=p_merchant and p.day=c.day
 ), bank_total as (
  select bank,count(*)::integer as n from raw cross join lateral unnest(raw.banks) as b(bank) group by bank
 )
 select jsonb_build_object('today',d_today,'days',coalesce((select jsonb_agg(to_jsonb(d) order by d.day desc) from per_day d),'[]'::jsonb),
 'banks',coalesce((select jsonb_agg(to_jsonb(b) order by b.n desc,b.bank) from bank_total b),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.pay_shop_stats(uuid,integer) from public,anon;
grant execute on function public.pay_shop_stats(uuid,integer) to authenticated;

create or replace function public.pay_shop_confirmed_count(p_merchant uuid,p_day date,p_count integer)
returns void language plpgsql security definer set search_path='' as $$
declare d_today date:=(now() at time zone 'Asia/Dushanbe')::date;
begin
 if auth.uid() is null or not exists(select 1 from public.pay_merchants m where m.id=p_merchant and m.owner_id=auth.uid()) then raise exception 'Not authorized'; end if;
 if p_day is null or p_day < greatest(date '2026-12-29',d_today-89) or p_day>d_today or (p_count is not null and (p_count<0 or p_count>100000)) then raise exception 'Invalid date or count'; end if;
 if p_count is null then
  delete from private.pay_shop_payment_check where merchant_id=p_merchant and day=p_day;
 else
  insert into private.pay_shop_payment_check(merchant_id,day,confirmed_count) values(p_merchant,p_day,p_count)
  on conflict(merchant_id,day) do update set confirmed_count=excluded.confirmed_count,updated_at=now();
 end if;
end $$;
revoke all on function public.pay_shop_confirmed_count(uuid,date,integer) from public,anon;
grant execute on function public.pay_shop_confirmed_count(uuid,date,integer) to authenticated;
