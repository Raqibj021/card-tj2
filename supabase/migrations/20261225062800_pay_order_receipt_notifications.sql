alter table public.pay_orders add column if not exists receipt_submitted_at timestamptz, add column if not exists delivered_at timestamptz;
create or replace function private.pay_order_receipt_notice() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_name text;
begin
 if tg_op='INSERT' then
  if new.price_tjs is not null then return new; end if;
 elsif new.payment_status='review' and old.payment_status is distinct from 'review' then
  null;
 elsif new.payment_status='rejected' and old.payment_status is distinct from 'rejected' then
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_order','Чек требует уточнения','Загрузите новый чек для заказа № '||upper(left(new.id::text,8))||'. '||coalesce(new.admin_note,''),'/pay/orders');
  return new;
 elsif new.delivered_at is not null and old.delivered_at is null then
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_order','Заказ выдан','Заказ № '||upper(left(new.id::text,8))||' выдан. Спасибо!','/pay/orders');
  return new;
 else return new;
 end if;
 select name into v_name from public.pay_merchants where id=new.merchant_id;
 insert into public.notifications(user_id,kind,title,body,action_url)
 select p.id,'vizora_pay_order',case when tg_op='INSERT' then 'Vizora Pay: запрос цены' else 'Vizora Pay: новый чек оплаты' end,
 coalesce('«'||v_name||'» — ','')||'табличек: '||new.quantity,'/admin/pay' from public.profiles p where p.role='admin';
 return new;
end $$;
create or replace function private.pay_receipt_timestamp() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if new.payment_status='review' and old.payment_status is distinct from 'review' then new.receipt_submitted_at:=now(); end if;
 return new;
end $$;
drop trigger if exists pay_receipt_timestamp on public.pay_orders;
create trigger pay_receipt_timestamp before update on public.pay_orders for each row execute function private.pay_receipt_timestamp();
drop trigger if exists pay_notify_order on public.pay_orders;
create trigger pay_notify_order after insert or update on public.pay_orders for each row execute function private.pay_order_receipt_notice();
create or replace function public.pay_admin_deliver(p_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 update public.pay_orders set delivered_at=now() where id=p_id and status='completed' and payment_status in ('paid','legacy') and delivered_at is null;
 if not found then raise exception 'Order is not ready or has already been delivered'; end if;
end $$;
revoke all on function public.pay_admin_deliver(uuid) from public,anon;
grant execute on function public.pay_admin_deliver(uuid) to authenticated;
