-- Notify owners whenever the administrator changes an NFC order's price or status.
create or replace function private.pay_order_change_notice() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.status is distinct from old.status or new.price_tjs is distinct from old.price_tjs then
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_order','Обновление заказа Vizora Pay',
    'Заказ '||upper(left(new.id::text,8))||': '||
    case when new.status is distinct from old.status then 'статус — '||new.status||'. ' else '' end||
    case when new.price_tjs is distinct from old.price_tjs then
      'Стоимость — '||coalesce(new.price_tjs::text,'по запросу')||' сомони.' else '' end,
    '/pay/dashboard');
  insert into public.pay_events(actor_id,merchant_id,order_id,action,detail)
  values(auth.uid(),new.merchant_id,new.id,'pay_orders.review',
    jsonb_build_object('old_status',old.status,'new_status',new.status,
      'old_price',old.price_tjs,'new_price',new.price_tjs));
 end if;
 return new;
end $$;
drop trigger if exists pay_order_change_notice on public.pay_orders;
create trigger pay_order_change_notice after update on public.pay_orders
for each row execute function private.pay_order_change_notice();
