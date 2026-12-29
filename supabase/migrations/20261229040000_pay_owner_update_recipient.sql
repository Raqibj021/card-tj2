-- Existing bank recipients can be updated by the authenticated owner without payment or admin approval.

-- The immutable bank identity, paid add-on guard, RLS, and existing NFC slug are preserved.

create or replace function private.pay_live_wallet_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare v_live boolean; v_owner boolean; v_protected boolean;
begin
 if auth.uid() is not null and not public.is_platform_admin() then
   select r.status='active' and m.status='active',m.owner_id=auth.uid()
   into v_live,v_owner from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id where r.id=old.register_id;
   v_protected:=coalesce(v_live,false) or exists(select 1 from public.pay_registers r where r.id=old.register_id and r.status in ('active','blocked'))
     or exists(select 1 from public.pay_events e where e.register_id=old.register_id and e.action='register.activated')
     or exists(select 1 from public.pay_orders o where o.register_id=old.register_id and o.payment_status in ('paid','legacy'));
   if TG_OP='DELETE' then
     if v_protected then raise exception 'Удаление подключенного банка требует обращения в поддержку'; end if;
     return old;
   end if;
   if (old.register_id,old.bank_code) is distinct from (new.register_id,new.bank_code) then raise exception 'Нельзя менять банк существующего кошелька'; end if;
   if old.recipient is distinct from new.recipient then
     if v_protected and (not coalesce(v_live,false) or not coalesce(v_owner,false)) then raise exception 'Табличка не активна или недоступна'; end if;
     if new.recipient is null or new.recipient !~ '^[A-Za-z0-9_+@. -]{4,80}$'
       or char_length(btrim(new.recipient))<4
       or (new.bank_code='dc' and new.recipient !~ '^[0-9]{16}$')
       or (new.bank_code='alif' and new.recipient !~ '^[0-9]{9}$') then raise exception 'Проверьте новые реквизиты'; end if;
   end if;
 end if;
 if TG_OP='DELETE' then return old; end if;
 return new;
end $$;

CREATE OR REPLACE FUNCTION private.pay_track()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_merchant uuid; v_register uuid; v_order uuid; v_detail jsonb; v_same_wallet boolean:=false;
begin
 if TG_TABLE_NAME='pay_wallets' then
   v_register:=case when TG_OP='DELETE' then old.register_id else new.register_id end;
   select merchant_id into v_merchant from public.pay_registers where id=v_register;
   if not found then return null; end if;
   -- Editing the same connected bank never disables the public NFC sign.
   if TG_OP='UPDATE' then v_same_wallet:=(old.register_id,old.bank_code) is not distinct from (new.register_id,new.bank_code); end if;
   if not v_same_wallet and (auth.uid() is null or not public.is_platform_admin()) then
     update public.pay_registers set status='pending',updated_at=now() where id=v_register and status='active';
   end if;
   v_detail:=jsonb_build_object('bank',case when TG_OP='DELETE' then old.bank_code else new.bank_code end,'change','wallet');
   if TG_OP='UPDATE' then
     if v_same_wallet and old.recipient is distinct from new.recipient then
       v_detail:=jsonb_build_object('bank',new.bank_code,'change','recipient');
       -- If an older version created a waiting request, it cannot overwrite the new value later.
       if auth.uid() is not null and not public.is_platform_admin() then
         update public.pay_orders set status='cancelled',admin_note='Реквизиты изменены владельцем самостоятельно'
         where kind='bank_edit' and status='new' and addon_wallet_id=new.id and register_id=new.register_id;
       end if;
     end if;
   end if;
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
end $function$;

-- Compatibility for cached clients: the former request RPC now saves immediately and returns a completed record.

create or replace function public.pay_request_recipient_edit(p_wallet uuid,p_recipient text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); r public.pay_registers; w public.pay_wallets; v_id uuid; v_value text:=btrim(coalesce(p_recipient,''));
begin
 if v_uid is null then raise exception 'Войдите в аккаунт'; end if;
 select rr.* into r from public.pay_registers rr join public.pay_merchants m on m.id=rr.merchant_id join public.pay_wallets ww on ww.register_id=rr.id
 where ww.id=p_wallet and m.owner_id=v_uid and rr.status='active' and m.status='active' for update of rr;
 if not found then raise exception 'Табличка не активна или недоступна'; end if;
 select * into w from public.pay_wallets where id=p_wallet and register_id=r.id for update;
 if not found then raise exception 'Кошелёк недоступен'; end if;
 if v_value=w.recipient or v_value !~ '^[A-Za-z0-9_+@. -]{4,80}$' or (w.bank_code='dc' and v_value !~ '^[0-9]{16}$') or (w.bank_code='alif' and v_value !~ '^[0-9]{9}$') then raise exception 'Проверьте новые реквизиты'; end if;
 update public.pay_wallets set recipient=v_value where id=w.id;
 insert into public.pay_orders(owner_id,merchant_id,register_id,kind,quantity,bank_codes,price_tjs,payment_status,addon_recipient,addon_wallet_id,addon_previous_recipient,notes,status,delivered_at)
 values(v_uid,r.merchant_id,r.id,'bank_edit',1,array[w.bank_code],0,'legacy',v_value,w.id,w.recipient,'Реквизиты изменены владельцем','completed',now()) returning id into v_id;
 return v_id;
end $$;

CREATE OR REPLACE FUNCTION private.pay_order_receipt_notice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_name text;
begin
 if tg_op='INSERT' then
  if new.kind='bank_edit' then
   if new.status='completed' then return new; end if;
   insert into public.notifications(user_id,kind,title,body,action_url)
   select p.id,'vizora_pay_order','Vizora Pay: проверка реквизитов','Новая заявка на изменение банковских реквизитов','/admin/pay' from public.profiles p where p.role='admin';
   return new;
  end if;
  if new.price_tjs is not null then return new; end if;
 elsif new.payment_status='review' and old.payment_status is distinct from 'review' then
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_order','Чек получен','Чек принят на проверку. Заказ № '||upper(left(new.id::text,8))||'.','/pay/orders?order='||new.id::text);
 elsif new.payment_status='rejected' and old.payment_status is distinct from 'rejected' then
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_order','Чек требует уточнения','Загрузите новый чек для заказа № '||upper(left(new.id::text,8))||'. '||coalesce(new.admin_note,''),'/pay/orders?order='||new.id::text);
  return new;
 elsif new.delivered_at is not null and old.delivered_at is null then
  if new.kind in ('bank','bank_edit','service_card','service_reviews') then return new; end if;
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_order',case when new.kind in ('bank','bank_edit','service_card','service_reviews') then 'Изменения одобрены' else 'Заказ выдан' end,case when new.kind in ('bank','bank_edit','service_card','service_reviews') then 'Изменения применены. Табличка работает.' else 'Заказ № '||upper(left(new.id::text,8))||' выдан. Спасибо!' end,'/pay/orders?order='||new.id::text);
  return new;
 else return new;
 end if;
 select name into v_name from public.pay_merchants where id=new.merchant_id;
 insert into public.notifications(user_id,kind,title,body,action_url)
 select p.id,'vizora_pay_order',case when tg_op='INSERT' then 'Vizora Pay: запрос цены' else 'Vizora Pay: новый чек оплаты' end,
 coalesce('«'||v_name||'» — ','')||'табличек: '||new.quantity,'/admin/pay' from public.profiles p where p.role='admin';
 return new;
end $function$;
