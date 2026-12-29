-- Fix PL/pgSQL record/table alias collision during physical sign activation.
CREATE OR REPLACE FUNCTION public.pay_admin_activate_order(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare o public.pay_orders; r public.pay_registers;
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 select * into o from public.pay_orders where id=p_id for update;
 if not found then raise exception 'Заявка не найдена'; end if;
 if o.status in ('cancelled','completed') then raise exception 'Заявка уже закрыта'; end if;
 if o.register_id is null then raise exception 'У заявки нет кассы'; end if;
 if o.kind in ('service_card','service_reviews','bank_edit') then
   if o.kind<>'bank_edit' and (o.payment_status<>'paid' or o.receipt_path is null) then raise exception 'Сначала подтвердите оплату'; end if;
   select rr.* into r from public.pay_registers rr join public.pay_merchants m on m.id=rr.merchant_id
    where rr.id=o.register_id and rr.merchant_id=o.merchant_id and m.owner_id=o.owner_id and rr.status='active' and m.status='active' for update of rr;
   if not found then raise exception 'Сначала проверьте статус действующей таблички'; end if;
   if o.kind='bank_edit' then
     update public.pay_wallets set recipient=o.addon_recipient where id=o.addon_wallet_id and register_id=r.id and bank_code=o.bank_codes[1] and recipient=o.addon_previous_recipient;
     if not found then raise exception 'Реквизиты уже изменились. Отклоните заявку'; end if;
   elsif o.kind='service_card' then
     if r.enable_card then raise exception 'Услуга уже подключена'; end if;
     update public.pay_registers set enable_card=true,card_url=o.addon_url,updated_at=now() where id=r.id;
   else
     if r.enable_reviews then raise exception 'Услуга уже подключена'; end if;
     update public.pay_registers set enable_reviews=true,reviews_url=o.addon_url,updated_at=now() where id=r.id;
   end if;
   update public.pay_orders set status='completed',delivered_at=now() where id=o.id;
   return;
 end if;
 if o.kind='bank' then
   if o.payment_status<>'paid' or o.receipt_path is null then raise exception 'Сначала подтвердите оплату'; end if;
   select rr.* into r from public.pay_registers rr join public.pay_merchants m on m.id=rr.merchant_id
     where rr.id=o.register_id and rr.merchant_id=o.merchant_id and m.owner_id=o.owner_id and rr.status='active' and m.status='active' for update of rr;
   if not found then raise exception 'Сначала проверьте статус действующей таблички'; end if;
   if not exists(select 1 from public.pay_bank_settings s where s.code=o.bank_codes[1] and s.enabled) then raise exception 'Банк недоступен'; end if;
   insert into public.pay_wallets(register_id,bank_code,recipient,sort_order)
   values(r.id,o.bank_codes[1],o.addon_recipient,coalesce((select max(w.sort_order)+1 from public.pay_wallets w where w.register_id=r.id),0));
   -- Keep the existing approved register active after the new wallet is approved.
   update public.pay_registers set status='active',updated_at=now() where id=r.id;
   update public.pay_orders set status='completed',delivered_at=now() where id=o.id;
   return;
 end if;
 if exists(select 1 from public.pay_registers sign_row join public.pay_merchants m on m.id=sign_row.merchant_id where sign_row.id=o.register_id and 'blocked' in (sign_row.status,m.status)) then raise exception 'Бизнес или касса заблокированы'; end if;
 update public.pay_merchants m set status='active',updated_at=now() from public.pay_registers sign_row where sign_row.id=o.register_id and m.id=sign_row.merchant_id and m.status<>'active';
 perform public.pay_admin_review('register',o.register_id,'active','');
 update public.pay_orders set status='processing' where id=p_id and status='new';
end $function$;
