-- New destinations stay private until approval. Existing NFC links remain active.
alter table public.pay_orders add column if not exists addon_url text;
alter table public.pay_orders add column if not exists addon_wallet_id uuid;
alter table public.pay_orders add column if not exists addon_previous_recipient text;
alter table public.pay_orders drop constraint pay_orders_kind_check;
alter table public.pay_orders add constraint pay_orders_kind_check check (kind in ('stand','sticker','card','custom','bank','bank_edit','service_card','service_reviews'));
alter table public.pay_orders drop constraint pay_orders_bank_addon_check;
alter table public.pay_orders add constraint pay_orders_bank_addon_check check (
 (kind in ('stand','sticker','card','custom') and addon_recipient is null and addon_url is null and addon_wallet_id is null and addon_previous_recipient is null)
 or (kind in ('bank','bank_edit') and quantity=1 and cardinality(bank_codes)=1 and addon_recipient is not null and char_length(btrim(addon_recipient)) between 4 and 80
 and (bank_codes[1]<>'dc' or addon_recipient ~ '^[0-9]{16}$') and (bank_codes[1]<>'alif' or addon_recipient ~ '^[0-9]{9}$')
 and addon_url is null and ((kind='bank' and price_tjs is not null and price_tjs=30 and addon_wallet_id is null and addon_previous_recipient is null)
 or (kind='bank_edit' and price_tjs is not null and price_tjs=0 and payment_status='legacy' and addon_wallet_id is not null and addon_previous_recipient is not null)))
 or (kind in ('service_card','service_reviews') and quantity=1 and cardinality(bank_codes)=0 and price_tjs is not null and price_tjs=30
 and addon_url is not null and addon_url ~ '^https://[^[:space:]]+$' and length(addon_url)<=2000
 and addon_recipient is null and addon_wallet_id is null and addon_previous_recipient is null)
);
create unique index pay_orders_open_service_addon on public.pay_orders(register_id,kind) where kind in ('service_card','service_reviews') and status='new';
create unique index pay_orders_open_bank_edit on public.pay_orders(addon_wallet_id) where kind='bank_edit' and status='new';

create or replace function public.pay_request_service(p_register uuid,p_kind text,p_url text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); r public.pay_registers; v_id uuid; v_url text:=btrim(coalesce(p_url,''));
begin
 if v_uid is null then raise exception 'Войдите в аккаунт'; end if;
 if p_kind not in ('service_card','service_reviews') or v_url !~ '^https://[^[:space:]]+$' or length(v_url)>2000 then raise exception 'Укажите корректную HTTPS-ссылку'; end if;
 select rr.* into r from public.pay_registers rr join public.pay_merchants m on m.id=rr.merchant_id
 where rr.id=p_register and m.owner_id=v_uid and rr.status='active' and m.status='active' for update of rr;
 if not found then raise exception 'Табличка не активна или недоступна'; end if;
 if (p_kind='service_card' and r.enable_card) or (p_kind='service_reviews' and r.enable_reviews) then raise exception 'Услуга уже подключена'; end if;
 if exists(select 1 from public.pay_orders o where o.register_id=r.id and o.kind=p_kind and o.status='new') then raise exception 'Заявка уже создана'; end if;
 insert into public.pay_orders(owner_id,merchant_id,register_id,kind,quantity,bank_codes,price_tjs,addon_url,notes)
 values(v_uid,r.merchant_id,r.id,p_kind,1,array[]::text[],30,v_url,'Подключение дополнительной услуги') returning id into v_id;
 return v_id;
end $$;
revoke all on function public.pay_request_service(uuid,text,text) from public,anon;
grant execute on function public.pay_request_service(uuid,text,text) to authenticated;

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
 if exists(select 1 from public.pay_orders o where o.addon_wallet_id=w.id and o.kind='bank_edit' and o.status='new') then raise exception 'Изменение уже на проверке'; end if;
 insert into public.pay_orders(owner_id,merchant_id,register_id,kind,quantity,bank_codes,price_tjs,payment_status,addon_recipient,addon_wallet_id,addon_previous_recipient,notes)
 values(v_uid,r.merchant_id,r.id,'bank_edit',1,array[w.bank_code],0,'legacy',v_value,w.id,w.recipient,'Проверка новых реквизитов') returning id into v_id;
 return v_id;
end $$;
revoke all on function public.pay_request_recipient_edit(uuid,text) from public,anon;
grant execute on function public.pay_request_recipient_edit(uuid,text) to authenticated;

-- Customers cannot bypass the review by editing or removing a live wallet.
create or replace function private.pay_live_wallet_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and not public.is_platform_admin() and
 (TG_OP='DELETE' or old.recipient is distinct from new.recipient)
 and (exists(select 1 from public.pay_registers r where r.id=old.register_id and r.status in ('active','blocked'))
 or exists(select 1 from public.pay_events e where e.register_id=old.register_id and e.action='register.activated')
 or exists(select 1 from public.pay_orders o where o.register_id=old.register_id and o.payment_status in ('paid','legacy'))) then
  raise exception 'Измените реквизиты через заявку на проверку';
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
declare v_merchant uuid; v_register uuid; v_order uuid; v_detail jsonb;
begin
 if TG_TABLE_NAME='pay_wallets' then
   v_register:=case when TG_OP='DELETE' then old.register_id else new.register_id end;
   select merchant_id into v_merchant from public.pay_registers where id=v_register;
   if not found then return null; end if;
   -- Account edits require a fresh approval; NFC slug remains stable.
   if auth.uid() is null or not public.is_platform_admin() then
     update public.pay_registers set status='pending',updated_at=now() where id=v_register and status='active';
   end if;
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
end $function$;

CREATE OR REPLACE FUNCTION private.pay_register_recheck()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
 if (auth.uid() is null or not public.is_platform_admin()) and old.status='active' and new.status='active'
  and (old.enable_payment,old.enable_card,old.enable_reviews,old.card_url,old.reviews_url)
      is distinct from (new.enable_payment,new.enable_card,new.enable_reviews,new.card_url,new.reviews_url)
 then new.status:='pending';end if;
 return new;
end $function$;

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
 if exists(select 1 from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id where r.id=o.register_id and 'blocked' in (r.status,m.status)) then raise exception 'Бизнес или касса заблокированы'; end if;
 update public.pay_merchants m set status='active',updated_at=now() from public.pay_registers r where r.id=o.register_id and m.id=r.merchant_id and m.status<>'active';
 perform public.pay_admin_review('register',o.register_id,'active','');
 update public.pay_orders set status='processing' where id=p_id and status='new';
end $function$;

CREATE OR REPLACE FUNCTION public.pay_admin_review(p_kind text, p_id uuid, p_status text, p_note text DEFAULT ''::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
   if p_status<>'cancelled' and exists(select 1 from public.pay_orders where id=p_id and kind in ('bank','bank_edit','service_card','service_reviews')) then raise exception 'Используйте подтверждение подключения'; end if;
   update public.pay_orders set status=p_status,admin_note=coalesce(p_note,'') where id=p_id;
 else raise exception 'Invalid review request'; end if;
 if not found then raise exception 'Record not found'; end if;
end $function$;

CREATE OR REPLACE FUNCTION private.pay_order_change_notice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_no text:='№ '||upper(left(new.id::text,8)); v_text text:='';
begin
 if new.status is distinct from old.status or new.price_tjs is distinct from old.price_tjs then
  if new.status is distinct from old.status then
   v_text:=case when new.status='completed' and new.kind in ('bank','bank_edit','service_card','service_reviews') then 'Заявка '||v_no||' одобрена. Изменения вступили в силу.' else case new.status when 'processing' then 'Заявка '||v_no||' в работе: готовим ваши таблички.'
    when 'completed' then 'Заявка '||v_no||' готова. Мы свяжемся с вами, чтобы передать таблички.'
    when 'cancelled' then 'Заявка '||v_no||' отменена.'||coalesce(' Причина: '||nullif(btrim(new.admin_note),''),'')
    else 'Заявка '||v_no||' снова на рассмотрении.' end end;
  end if;
  if new.price_tjs is distinct from old.price_tjs then
   v_text:=concat_ws(' ',nullif(v_text,''),'Стоимость заявки '||v_no||': '||coalesce(new.price_tjs::text||' сомони','по запросу')||'.');
  end if;
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_order','Ваша заявка Vizora Pay',v_text,'/pay/orders?order='||new.id::text);
  insert into public.pay_events(actor_id,merchant_id,order_id,action,detail)
  values(auth.uid(),new.merchant_id,new.id,'pay_orders.review',
    jsonb_build_object('old_status',old.status,'new_status',new.status,
      'old_price',old.price_tjs,'new_price',new.price_tjs));
 end if;
 return new;
end $function$;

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
create trigger pay_live_wallet_guard before update or delete on public.pay_wallets for each row execute function private.pay_live_wallet_guard();

create or replace function private.pay_service_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and not public.is_platform_admin() then
  if TG_OP='INSERT' then
   if new.enable_card or new.enable_reviews then raise exception 'Услуги подключаются после оплаты'; end if;
  elsif (new.enable_card and not old.enable_card) or (new.enable_reviews and not old.enable_reviews)
    or ((old.enable_card,old.enable_reviews,old.card_url,old.reviews_url,old.enable_payment) is distinct from
        (new.enable_card,new.enable_reviews,new.card_url,new.reviews_url,new.enable_payment)
      and (old.status in ('active','blocked') or exists(select 1 from public.pay_events e where e.register_id=old.id and e.action='register.activated'))) then
    raise exception 'Изменения услуг требуют проверки администратора';
  end if;
 end if;
 return new;
end $$;
create trigger pay_service_guard before insert or update on public.pay_registers for each row execute function private.pay_service_guard();

create or replace function private.pay_bank_order_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if old.kind in ('bank','bank_edit','service_card','service_reviews') and
 (new.kind,new.quantity,new.bank_codes,new.addon_recipient,new.price_tjs,new.owner_id,new.merchant_id,new.addon_url,new.addon_wallet_id,new.addon_previous_recipient) is distinct from
 (old.kind,old.quantity,old.bank_codes,old.addon_recipient,old.price_tjs,old.owner_id,old.merchant_id,old.addon_url,old.addon_wallet_id,old.addon_previous_recipient) then
  raise exception 'Реквизиты и стоимость заявки фиксированы';
 end if;
 return new;
end $$;

-- Only bank orders require a bank selection; digital services have none.
create or replace function private.pay_order_validate_banks() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind in ('service_card','service_reviews','bank_edit') then return new; end if;
 if new.bank_codes is null or cardinality(new.bank_codes)<1 or cardinality(new.bank_codes)>18 then raise exception 'Select at least one bank'; end if;
 if exists(select 1 from unnest(new.bank_codes) b left join public.pay_bank_settings s on s.code=b and s.enabled where s.code is null) then raise exception 'One or more banks are not available'; end if;
 return new;
end $$;
