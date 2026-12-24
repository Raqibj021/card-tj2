
create or replace function public.pay_admin_quote_order(p_id uuid,p_total numeric)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 if p_total is null or p_total<0 or p_total>9999999 then raise exception 'Invalid total'; end if;
 update public.pay_orders set price_tjs=round(p_total,2) where id=p_id and status not in ('cancelled','completed');
 if not found then raise exception 'Order not found or already closed'; end if;
end $$;
revoke all on function public.pay_admin_quote_order(uuid,numeric) from public;
grant execute on function public.pay_admin_quote_order(uuid,numeric) to authenticated;
create or replace function private.pay_notify() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid;
begin
 if tg_table_name='pay_orders' and tg_op='INSERT' then
  insert into public.notifications(user_id,kind,title,body,action_url)
  select p.id,'vizora_pay_order','Новый заказ Vizora Pay',
   'Заказ NFC: '||new.kind||' × '||new.quantity,'/admin/pay'
  from public.profiles p where p.role='admin';
 elsif tg_table_name='pay_merchants' and tg_op='UPDATE' and old.status is distinct from new.status then
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_review','Статус бизнеса Vizora Pay',
   'Бизнес «'||new.name||'»: '||new.status,'/pay/dashboard');
 elsif tg_table_name='pay_registers' and tg_op='UPDATE' and old.status is distinct from new.status then
  select m.owner_id into v_user from public.pay_merchants m where m.id=new.merchant_id;
  if v_user is not null then
   insert into public.notifications(user_id,kind,title,body,action_url)
   values(v_user,'vizora_pay_review','Статус NFC-кассы',
    'Касса «'||new.label||'»: '||new.status,'/pay/dashboard');
  end if;
 end if;
 return new;
end $$;
drop trigger if exists pay_notify_order on public.pay_orders;
create trigger pay_notify_order after insert on public.pay_orders for each row execute function private.pay_notify();
drop trigger if exists pay_notify_merchant on public.pay_merchants;
create trigger pay_notify_merchant after update on public.pay_merchants for each row execute function private.pay_notify();
drop trigger if exists pay_notify_register on public.pay_registers;
create trigger pay_notify_register after update on public.pay_registers for each row execute function private.pay_notify();
