-- Clear messages about an order, opening the customer's "My orders" page.
create or replace function private.pay_order_change_notice() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_no text:='№ '||upper(left(new.id::text,8)); v_text text:='';
begin
 if new.status is distinct from old.status or new.price_tjs is distinct from old.price_tjs then
  if new.status is distinct from old.status then
   v_text:=case new.status when 'processing' then 'Заявка '||v_no||' в работе: готовим ваши таблички.'
    when 'completed' then 'Заявка '||v_no||' готова. Мы свяжемся с вами, чтобы передать таблички.'
    when 'cancelled' then 'Заявка '||v_no||' отменена.'||coalesce(' Причина: '||nullif(btrim(new.admin_note),''),'')
    else 'Заявка '||v_no||' снова на рассмотрении.' end;
  end if;
  if new.price_tjs is distinct from old.price_tjs then
   v_text:=concat_ws(' ',nullif(v_text,''),'Стоимость заявки '||v_no||': '||coalesce(new.price_tjs::text||' сомони','по запросу')||'.');
  end if;
  insert into public.notifications(user_id,kind,title,body,action_url)
  values(new.owner_id,'vizora_pay_order','Ваша заявка Vizora Pay',v_text,'/pay/orders');
  insert into public.pay_events(actor_id,merchant_id,order_id,action,detail)
  values(auth.uid(),new.merchant_id,new.id,'pay_orders.review',
    jsonb_build_object('old_status',old.status,'new_status',new.status,
      'old_price',old.price_tjs,'new_price',new.price_tjs));
 end if;
 return new;
end $$;
