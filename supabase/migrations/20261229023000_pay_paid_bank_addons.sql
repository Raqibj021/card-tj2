-- Paid bank add-ons are staged in orders, never in the public wallet list.
alter table public.pay_orders add column if not exists addon_recipient text;
alter table public.pay_orders drop constraint pay_orders_kind_check;
alter table public.pay_orders add constraint pay_orders_kind_check check (kind in ('stand','sticker','card','custom','bank'));
alter table public.pay_orders add constraint pay_orders_bank_addon_check check (
  (kind <> 'bank' and addon_recipient is null) or
  (kind='bank' and price_tjs is not null and price_tjs=30 and quantity=1 and cardinality(bank_codes)=1
   and addon_recipient is not null and char_length(btrim(addon_recipient)) between 4 and 80
   and (bank_codes[1]<>'dc' or addon_recipient ~ '^[0-9]{16}$')
   and (bank_codes[1]<>'alif' or addon_recipient ~ '^[0-9]{9}$'))
);
create unique index pay_orders_open_bank_addon on public.pay_orders(register_id,(bank_codes[1])) where kind='bank' and status='new';
create or replace function public.pay_request_bank(p_register uuid,p_bank text,p_recipient text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); r public.pay_registers; v_id uuid; v_recipient text:=btrim(coalesce(p_recipient,''));
begin
 if v_uid is null then raise exception 'Войдите в аккаунт'; end if;
 select rr.* into r from public.pay_registers rr join public.pay_merchants m on m.id=rr.merchant_id
 where rr.id=p_register and m.owner_id=v_uid and m.status='active' and rr.status='active' for update of rr;
 if not found then raise exception 'Табличка не активна или недоступна'; end if;
 if not exists(select 1 from public.pay_bank_settings s where s.code=p_bank and s.enabled) then raise exception 'Банк недоступен'; end if;
 if char_length(v_recipient) not between 4 and 80 or (p_bank='dc' and v_recipient !~ '^[0-9]{16}$') or (p_bank='alif' and v_recipient !~ '^[0-9]{9}$') then raise exception 'Проверьте реквизиты'; end if;
 if exists(select 1 from public.pay_wallets w where w.register_id=p_register and w.bank_code=p_bank) then raise exception 'Этот банк уже подключён'; end if;
 if exists(select 1 from public.pay_orders o where o.register_id=p_register and o.kind='bank' and o.bank_codes[1]=p_bank and o.status='new') then raise exception 'Заявка уже создана. Откройте Мои заявки'; end if;
 insert into public.pay_orders(owner_id,merchant_id,register_id,kind,quantity,bank_codes,price_tjs,addon_recipient,notes)
 values(v_uid,r.merchant_id,r.id,'bank',1,array[p_bank],30,v_recipient,'Подключение дополнительного банка') returning id into v_id;
 return v_id;
end $$;
revoke all on function public.pay_request_bank(uuid,text,text) from public, anon;
grant execute on function public.pay_request_bank(uuid,text,text) to authenticated;

-- A customer must not be able to bypass the add-on order through the REST API or checkout RPC.
create or replace function private.pay_wallet_addon_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and not public.is_platform_admin() then
   if TG_OP='UPDATE' then
     if (old.register_id,old.bank_code) is distinct from (new.register_id,new.bank_code) then
       raise exception 'Нельзя менять банк существующего кошелька';
     end if;
   elsif exists(select 1 from public.pay_registers r where r.id=new.register_id and r.status='active')
      or exists(select 1 from public.pay_orders o where o.register_id=new.register_id and o.payment_status in ('paid','legacy'))
      or exists(select 1 from public.pay_events e where e.register_id=new.register_id and e.action='register.activated') then
     raise exception 'Дополнительный банк подключается через заявку за 30 сомони';
   end if;
 end if;
 return new;
end $$;
create trigger pay_wallet_addon_guard before insert or update on public.pay_wallets for each row execute function private.pay_wallet_addon_guard();

create or replace function public.pay_admin_activate_order(p_id uuid)
returns void language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare o public.pay_orders; r public.pay_registers;
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 select * into o from public.pay_orders where id=p_id for update;
 if not found then raise exception 'Заявка не найдена'; end if;
 if o.status in ('cancelled','completed') then raise exception 'Заявка уже закрыта'; end if;
 if o.register_id is null then raise exception 'У заявки нет кассы'; end if;
 if o.kind='bank' then
   if o.payment_status<>'paid' or o.receipt_path is null then raise exception 'Сначала подтвердите оплату'; end if;
   select rr.* into r from public.pay_registers rr join public.pay_merchants m on m.id=rr.merchant_id
     where rr.id=o.register_id and rr.merchant_id=o.merchant_id and m.owner_id=o.owner_id and rr.status='active' and m.status='active' for update of rr;
   if not found then raise exception 'Сначала проверьте статус действующей таблички'; end if;
   if not exists(select 1 from public.pay_bank_settings s where s.code=o.bank_codes[1] and s.enabled) then raise exception 'Банк недоступен'; end if;
   insert into public.pay_wallets(register_id,bank_code,recipient,sort_order)
   values(r.id,o.bank_codes[1],o.addon_recipient,coalesce((select max(w.sort_order)+1 from public.pay_wallets w where w.register_id=r.id),0));
   -- The existing wallet audit trigger marks a register pending. Restore the already
   -- approved status in the same transaction, after receipt and new wallet approval.
   update public.pay_registers set status='active',updated_at=now() where id=r.id;
   update public.pay_orders set status='completed',delivered_at=now() where id=o.id;
   return;
 end if;
 if exists(select 1 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id where r.id=o.register_id and 'blocked' in (r.status,m.status)) then raise exception 'Бизнес или касса заблокированы'; end if;
 update public.pay_merchants m set status='active',updated_at=now() from public.pay_registers r where r.id=o.register_id and m.id=r.merchant_id and m.status<>'active';
 perform public.pay_admin_review('register',o.register_id,'active','');
 update public.pay_orders set status='processing' where id=p_id and status='new';
end $$;
-- Prevent editing a bank order through physical-product checkout and changing its price.
create or replace function private.pay_bank_order_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if old.kind='bank' and (new.kind,new.quantity,new.bank_codes,new.addon_recipient,new.price_tjs,new.owner_id,new.merchant_id) is distinct from (old.kind,old.quantity,old.bank_codes,old.addon_recipient,old.price_tjs,old.owner_id,old.merchant_id) then
  raise exception 'Реквизиты и стоимость подключения фиксированы';
 end if;
 return new;
end $$;
create trigger pay_bank_order_guard before update on public.pay_orders for each row execute function private.pay_bank_order_guard();
