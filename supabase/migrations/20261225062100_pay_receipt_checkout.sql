alter table public.pay_orders add column if not exists receipt_path text, add column if not exists payer_name text, add column if not exists payment_status text not null default 'legacy';
update public.pay_orders set payment_status='awaiting' where payment_status='legacy' and status='new';
alter table public.pay_orders alter column payment_status set default 'awaiting';
alter table public.pay_orders add constraint pay_orders_payment_status_check check(payment_status in ('legacy','awaiting','review','paid','rejected'));
create or replace function public.pay_submit_receipt(p_id uuid,p_payer text,p_receipt text,p_amount numeric)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or split_part(coalesce(p_receipt,''),'/',1)<>uid::text or split_part(p_receipt,'/',2)<>p_id::text or length(trim(coalesce(p_payer,''))) not between 2 and 100 then raise exception 'Invalid receipt'; end if;
 if not exists(select 1 from storage.objects where bucket_id='payment-receipts' and name=p_receipt) then raise exception 'Receipt not uploaded'; end if;
 update public.pay_orders set receipt_path=p_receipt,payer_name=trim(p_payer),payment_status='review',admin_note='' where id=p_id and owner_id=uid and status='new' and payment_status in ('awaiting','rejected') and price_tjs=p_amount and price_tjs>=0;
 if not found then raise exception 'Order or amount changed; refresh'; end if;
end $$;
revoke all on function public.pay_submit_receipt(uuid,text,text,numeric) from public,anon;
grant execute on function public.pay_submit_receipt(uuid,text,text,numeric) to authenticated;
create or replace function public.pay_admin_payment(p_id uuid,p_accept boolean,p_note text default '')
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 update public.pay_orders set payment_status=case when p_accept then 'paid' else 'rejected' end,admin_note=left(coalesce(p_note,''),1000) where id=p_id and status='new' and payment_status='review' and receipt_path is not null;
 if not found then raise exception 'No receipt awaiting review'; end if;
 if p_accept then perform public.pay_admin_activate_order(p_id); end if;
end $$;
revoke all on function public.pay_admin_payment(uuid,boolean,text) from public,anon;
grant execute on function public.pay_admin_payment(uuid,boolean,text) to authenticated;
create or replace function private.pay_order_payment_guard() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if new.status in ('processing','completed') and new.payment_status not in ('paid','legacy') then raise exception 'Confirm payment first'; end if;
 if old.payment_status in ('review','paid') and new.price_tjs is distinct from old.price_tjs then raise exception 'Cannot change amount after receipt submission'; end if;
 return new;
end $$;
drop trigger if exists pay_order_payment_guard on public.pay_orders;
create trigger pay_order_payment_guard before update on public.pay_orders for each row execute function private.pay_order_payment_guard();
