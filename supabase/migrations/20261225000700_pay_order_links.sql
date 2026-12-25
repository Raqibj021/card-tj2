-- Vizora Pay: one order = several sign types + ready NFC register with DC / Alif details.

-- 1. Only DC Next and Alif are live for now; the rest are shown greyed out until switched on in admin.
update public.pay_bank_settings set enabled=(code in ('dc','alif')),updated_at=now();

alter table public.pay_orders add column if not exists items jsonb not null default '[]';
alter table public.pay_orders add column if not exists register_id uuid references public.pay_registers(id) on delete set null;
create index if not exists pay_orders_register_idx on public.pay_orders(register_id);
alter table public.pay_wallets drop constraint if exists pay_wallets_recipient_format;
alter table public.pay_wallets add constraint pay_wallets_recipient_format check(
 (bank_code<>'dc' or recipient ~ '^[0-9]{16}$') and (bank_code<>'alif' or recipient ~ '^[0-9]{9}$'));

-- Price of one sign depends on how many banks it carries; the sign itself is included.
create table if not exists public.pay_tariff(
 id boolean primary key default true check(id),
 first_bank numeric(12,2) not null default 100 check(first_bank>=0),
 second_bank numeric(12,2) not null default 30 check(second_bank>=0),
 next_bank numeric(12,2) not null default 10 check(next_bank>=0),
 updated_at timestamptz not null default now()
);
insert into public.pay_tariff(id) values(true) on conflict do nothing;
alter table public.pay_tariff enable row level security;
revoke all on public.pay_tariff from anon,authenticated;
grant select on public.pay_tariff to anon,authenticated;
drop policy if exists pay_tariff_read on public.pay_tariff;
create policy pay_tariff_read on public.pay_tariff for select to anon,authenticated using(true);
create or replace function public.pay_admin_set_tariff(p_first numeric,p_second numeric,p_next numeric)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 if p_first is null or p_second is null or p_next is null or least(p_first,p_second,p_next)<0 or greatest(p_first,p_second,p_next)>99999 then raise exception 'Invalid price'; end if;
 update public.pay_tariff set first_bank=p_first,second_bank=p_second,next_bank=p_next,updated_at=now() where id;
end $$;
revoke all on function public.pay_admin_set_tariff(numeric,numeric,numeric) from public,anon;
grant execute on function public.pay_admin_set_tariff(numeric,numeric,numeric) to authenticated;
-- pay_prices is now the extra charge per sign type: 0 = included, empty = price on request.
update public.pay_prices set price_tjs=0,updated_at=now() where kind in ('stand','sticker','card') and price_tjs is null;

-- 2. Deleting a branch keeps its registers.
alter table public.pay_registers drop constraint if exists pay_registers_branch_id_merchant_id_fkey;
alter table public.pay_registers add constraint pay_registers_branch_id_merchant_id_fkey
 foreign key(branch_id,merchant_id) references public.pay_branches(id,merchant_id) on delete set null (branch_id);

-- 3. The log must never block deletion of a register, a business or a whole account.
create or replace function private.pay_track() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_merchant uuid; v_register uuid; v_order uuid; v_detail jsonb;
begin
 if TG_TABLE_NAME='pay_wallets' then
   v_register:=case when TG_OP='DELETE' then old.register_id else new.register_id end;
   select merchant_id into v_merchant from public.pay_registers where id=v_register;
   if not found then return null; end if;
   -- Account edits require a fresh approval; NFC slug remains stable.
   update public.pay_registers set status='pending',updated_at=now() where id=v_register and status='active';
   v_detail:=jsonb_build_object('bank',case when TG_OP='DELETE' then old.bank_code else new.bank_code end,'change','wallet');
 elsif TG_TABLE_NAME='pay_registers' then
   v_register:=new.id;v_merchant:=new.merchant_id;v_detail:=jsonb_build_object('label',new.label);
 elsif TG_TABLE_NAME='pay_merchants' then
   v_merchant:=new.id;v_detail:=jsonb_build_object('name',new.name);
 elsif TG_TABLE_NAME='pay_orders' then
   v_order:=new.id;v_merchant:=new.merchant_id;
   v_detail:=jsonb_build_object('kind',new.kind,'quantity',new.quantity);
 else return null;end if;
 if (v_merchant is not null and not exists(select 1 from public.pay_merchants where id=v_merchant))
  or (v_register is not null and not exists(select 1 from public.pay_registers where id=v_register))
  or (v_order is not null and not exists(select 1 from public.pay_orders where id=v_order)) then return null; end if;
 insert into public.pay_events(actor_id,merchant_id,register_id,order_id,action,detail)
 values(auth.uid(),v_merchant,v_register,v_order,TG_TABLE_NAME||'.'||lower(TG_OP),v_detail);
 return null;
end $$;

-- A changed branch does not affect where the money goes, so it no longer switches the sign off.
create or replace function private.pay_register_recheck() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if old.status='active' and new.status='active'
  and (old.enable_payment,old.enable_card,old.enable_reviews,old.card_url,old.reviews_url)
      is distinct from (new.enable_payment,new.enable_card,new.enable_reviews,new.card_url,new.reviews_url)
 then new.status:='pending';end if;
 return new;
end $$;

-- 4. Notifications in plain Russian.
create or replace function private.pay_status_ru(p text) returns text language sql immutable set search_path='' as $$
 select case p when 'new' then 'новый' when 'pending' then 'на проверке' when 'active' then 'активно'
  when 'blocked' then 'заблокировано' when 'processing' then 'в работе' when 'completed' then 'выполнен'
  when 'cancelled' then 'отменён' else p end
$$;
create or replace function private.pay_notify() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid; v_name text;
begin
 if tg_table_name='pay_orders' and tg_op='INSERT' then
  select name into v_name from public.pay_merchants where id=new.merchant_id;
  insert into public.notifications(user_id,kind,title,body,action_url)
  select p.id,'vizora_pay_order','Новый заказ Vizora Pay',
   coalesce('«'||v_name||'» — ','')||'табличек: '||new.quantity,'/admin/pay'
  from public.profiles p where p.role='admin';
 elsif tg_table_name='pay_merchants' and tg_op='UPDATE' and old.status is distinct from new.status then
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_review','Статус бизнеса Vizora Pay',
   'Бизнес «'||new.name||'»: '||private.pay_status_ru(new.status),'/pay/dashboard');
 elsif tg_table_name='pay_registers' and tg_op='UPDATE' and old.status is distinct from new.status then
  select m.owner_id into v_user from public.pay_merchants m where m.id=new.merchant_id;
  if v_user is not null then
   insert into public.notifications(user_id,kind,title,body,action_url)
   values(v_user,'vizora_pay_review','Статус NFC-кассы',
    'Касса «'||new.label||'»: '||private.pay_status_ru(new.status),'/pay/dashboard');
  end if;
 end if;
 return new;
end $$;
create or replace function private.pay_order_change_notice() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.status is distinct from old.status or new.price_tjs is distinct from old.price_tjs then
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_order','Обновление заказа Vizora Pay',
    'Заказ '||upper(left(new.id::text,8))||': '||
    case when new.status is distinct from old.status then 'статус — '||private.pay_status_ru(new.status)||'. ' else '' end||
    case when new.price_tjs is distinct from old.price_tjs then
      'Стоимость — '||coalesce(new.price_tjs::text||' сомони','по запросу')||'.' else '' end,
    '/pay/dashboard');
  insert into public.pay_events(actor_id,merchant_id,order_id,action,detail)
  values(auth.uid(),new.merchant_id,new.id,'pay_orders.review',
    jsonb_build_object('old_status',old.status,'new_status',new.status,
      'old_price',old.price_tjs,'new_price',new.price_tjs));
 end if;
 return new;
end $$;

-- 5. The only way to order. An empty or half-filled order is refused by the server too.
create or replace function public.pay_submit_order(
 p_merchant_id uuid,p_business text,p_items jsonb,p_wallets jsonb,
 p_contact text,p_address text default '',p_notes text default ''
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_uid uuid:=auth.uid(); v_merchant uuid; v_name text; v_register uuid; v_order uuid; v_slug text;
 v_items jsonb; v_total int; v_price numeric; v_missing int; v_kind text; v_banks text[]; w record; i int:=0; v_sign numeric;
begin
 if v_uid is null then raise exception 'Войдите в аккаунт'; end if;
 if jsonb_typeof(p_items) is distinct from 'object' or jsonb_typeof(p_wallets) is distinct from 'object' then
  raise exception 'Заполните заявку'; end if;
 if exists(select 1 from jsonb_each_text(p_items) x where x.key not in ('stand','sticker','card','custom') or x.value !~ '^[0-9]{1,4}$') then
  raise exception 'Проверьте количество табличек'; end if;
 select jsonb_agg(jsonb_build_object('kind',x.key,'quantity',x.value::int) order by array_position(array['stand','sticker','card','custom'],x.key)),
  sum(x.value::int),(array_agg(x.key order by array_position(array['stand','sticker','card','custom'],x.key)))[1],
  sum(p.price_tjs*x.value::int),count(*) filter(where p.price_tjs is null)
 into v_items,v_total,v_kind,v_price,v_missing
 from jsonb_each_text(p_items) x left join public.pay_prices p on p.kind=x.key where x.value::int>0;
 if coalesce(v_total,0)<1 then raise exception 'Выберите хотя бы одну табличку'; end if;
 if v_total>1000 then raise exception 'Не больше 1000 табличек в одной заявке'; end if;
 if (select count(*) from jsonb_object_keys(p_wallets))=0 then raise exception 'Добавьте реквизиты хотя бы одного банка'; end if;
 if exists(select 1 from jsonb_object_keys(p_wallets) k left join public.pay_bank_settings s on s.code=k and s.enabled where s.code is null) then
  raise exception 'Этот банк пока недоступен'; end if;
 if p_wallets ? 'dc' and coalesce(p_wallets->>'dc','') !~ '^[0-9]{16}$' then raise exception 'DC Next: нужно ровно 16 цифр'; end if;
 if p_wallets ? 'alif' and coalesce(p_wallets->>'alif','') !~ '^[0-9]{9}$' then raise exception 'Alif: нужен номер телефона из 9 цифр'; end if;
 if exists(select 1 from jsonb_each_text(p_wallets) x where char_length(btrim(coalesce(x.value,''))) not between 4 and 80) then
  raise exception 'Проверьте реквизиты банка'; end if;
 if coalesce(p_contact,'') !~ '^[-+() 0-9]{7,25}$' then raise exception 'Укажите телефон для связи'; end if;
 if char_length(coalesce(p_address,''))>180 or char_length(coalesce(p_notes,''))>500 then raise exception 'Слишком длинный текст'; end if;
 select t.first_bank+case when n>=2 then t.second_bank else 0 end+greatest(n-2,0)*t.next_bank into v_sign
  from public.pay_tariff t,(select count(*)::int as n from jsonb_object_keys(p_wallets)) c;
 perform pg_advisory_xact_lock(hashtext('pay_submit_order'),hashtext(v_uid::text));
 if (select count(*) from public.pay_orders where owner_id=v_uid and status='new')>=10 then
  raise exception 'У вас уже 10 новых заявок. Дождитесь ответа менеджера'; end if;
 if p_merchant_id is not null then
  select id,name into v_merchant,v_name from public.pay_merchants where id=p_merchant_id and owner_id=v_uid and status<>'blocked';
  if not found then raise exception 'Бизнес недоступен'; end if;
 else
  if char_length(btrim(coalesce(p_business,''))) not between 2 and 100 then raise exception 'Укажите название бизнеса'; end if;
  insert into public.pay_merchants(owner_id,name) values(v_uid,btrim(p_business)) returning id,name into v_merchant,v_name;
 end if;
 v_slug:=substr(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),1,24);
 insert into public.pay_registers(merchant_id,slug,label)
 values(v_merchant,v_slug,'Касса '||(select count(*)+1 from public.pay_registers where merchant_id=v_merchant)) returning id into v_register;
 for w in select x.key,btrim(x.value) as value from jsonb_each_text(p_wallets) x order by (x.key<>'dc'),(x.key<>'alif'),x.key loop
  insert into public.pay_wallets(register_id,bank_code,recipient,sort_order) values(v_register,w.key,w.value,i);
  i:=i+1;v_banks:=array_append(v_banks,w.key);
 end loop;
 insert into public.pay_orders(owner_id,merchant_id,register_id,kind,quantity,items,bank_codes,design_option,notes,price_tjs)
 values(v_uid,v_merchant,v_register,v_kind,v_total,v_items,v_banks,case when p_items ? 'custom' and (p_items->>'custom')::int>0 then 'custom' else 'standard' end,
  concat_ws(E'\n','Контакт: '||btrim(p_contact),'Доставка: '||nullif(btrim(coalesce(p_address,'')),''),'Пожелания: '||nullif(btrim(coalesce(p_notes,'')),'')),
  case when v_missing=0 then v_price+v_sign*v_total end)
 returning id into v_order;
 return jsonb_build_object('id',v_order,'slug',v_slug);
end $$;
revoke all on function public.pay_submit_order(uuid,text,jsonb,jsonb,text,text,text) from public,anon;
grant execute on function public.pay_submit_order(uuid,text,jsonb,jsonb,text,text,text) to authenticated;
revoke insert on public.pay_orders from authenticated;

-- 6. One tap in admin: business + register go live, the order moves to work.
create or replace function public.pay_admin_activate_order(p_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.pay_orders;
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 select * into o from public.pay_orders where id=p_id for update;
 if not found then raise exception 'Заявка не найдена'; end if;
 if o.status in ('cancelled','completed') then raise exception 'Заявка уже закрыта'; end if;
 if o.register_id is null then raise exception 'У заявки нет кассы'; end if;
 if exists(select 1 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id
  where r.id=o.register_id and 'blocked' in (r.status,m.status)) then raise exception 'Бизнес или касса заблокированы'; end if;
 update public.pay_merchants m set status='active',updated_at=now()
  from public.pay_registers r where r.id=o.register_id and m.id=r.merchant_id and m.status<>'active';
 perform public.pay_admin_review('register',o.register_id,'active','');
 update public.pay_orders set status='processing' where id=p_id and status='new';
end $$;
revoke all on function public.pay_admin_activate_order(uuid) from public,anon;
grant execute on function public.pay_admin_activate_order(uuid) to authenticated;

-- 7. Deletion. With an order, its never-activated register and empty business go too; live signs stay.
create or replace function public.pay_admin_delete(p_kind text,p_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.pay_orders; v_merchant uuid;
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 if p_kind='order' then
  delete from public.pay_orders where id=p_id returning * into o;
  if not found then raise exception 'Record not found'; end if;
  if o.register_id is not null and not exists(select 1 from public.pay_orders where register_id=o.register_id)
   and not exists(select 1 from public.pay_events where register_id=o.register_id and action='register.activated') then
   delete from public.pay_registers where id=o.register_id and status='pending' returning merchant_id into v_merchant;
   if v_merchant is not null then
    delete from public.pay_merchants m where m.id=v_merchant and m.status='pending'
     and not exists(select 1 from public.pay_registers where merchant_id=m.id)
     and not exists(select 1 from public.pay_branches where merchant_id=m.id)
     and not exists(select 1 from public.pay_orders where merchant_id=m.id);
   end if;
  end if;
 elsif p_kind='register' then
  delete from public.pay_registers where id=p_id;
  if not found then raise exception 'Record not found'; end if;
 elsif p_kind='merchant' then
  delete from public.pay_merchants where id=p_id;
  if not found then raise exception 'Record not found'; end if;
 else raise exception 'Invalid kind'; end if;
end $$;
revoke all on function public.pay_admin_delete(text,uuid) from public,anon;
grant execute on function public.pay_admin_delete(text,uuid) to authenticated;

-- Remembers that a sign was live once, so that a later edit (back to "pending") cannot make it deletable with its order.
create or replace function private.pay_register_activated() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.status='active' and old.status is distinct from 'active' then
  insert into public.pay_events(actor_id,merchant_id,register_id,action) values(auth.uid(),new.merchant_id,new.id,'register.activated');
 end if;
 return null;
end $$;
drop trigger if exists pay_register_activated on public.pay_registers;
create trigger pay_register_activated after update on public.pay_registers
for each row execute function private.pay_register_activated();
