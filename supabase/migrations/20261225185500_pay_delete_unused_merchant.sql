-- Remove abandoned shops without losing paid orders or breaking issued NFC signs.
create or replace function public.pay_delete_unused_merchant(p_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare m public.pay_merchants;
begin
 if auth.uid() is null then raise exception 'Not authorized'; end if;
 select * into m from public.pay_merchants where id=p_id and (owner_id=auth.uid() or public.is_platform_admin()) for update;
 if not found then raise exception 'Торговая точка не найдена'; end if;
 perform 1 from public.pay_orders where merchant_id=p_id for update;
 perform 1 from public.pay_registers where merchant_id=p_id for update;
 if m.status<>'pending' or exists(select 1 from public.pay_registers where merchant_id=p_id and status<>'pending')
 or exists(select 1 from public.pay_events where merchant_id=p_id and action='register.activated')
 or exists(select 1 from public.pay_orders where merchant_id=p_id and (status not in ('new','cancelled') or payment_status not in ('awaiting','rejected') or receipt_path is not null))
 then raise exception 'Нельзя удалить: есть активные таблички или история оплаты. Обратитесь в поддержку.'; end if;
 delete from public.pay_orders where merchant_id=p_id;
 delete from public.pay_merchants where id=p_id;
end $$;
revoke all on function public.pay_delete_unused_merchant(uuid) from public,anon;
grant execute on function public.pay_delete_unused_merchant(uuid) to authenticated;
