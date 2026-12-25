alter table public.pay_orders add column if not exists dc_qr_path text;
CREATE OR REPLACE FUNCTION public.pay_admin_set_checkout_dc(p_recipient text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 if coalesce(p_recipient,'') !~ '^[0-9]{16}$' then raise exception 'Нужен номер DC QR из 16 цифр'; end if;
 insert into public.site_settings(key,value,updated_at) values('vizora_pay_dc_qr',p_recipient,now()) on conflict(key) do update set value=excluded.value,updated_at=now();
end $function$;

CREATE OR REPLACE FUNCTION public.pay_checkout_dc()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
 select value from public.site_settings where key='vizora_pay_dc_qr' and auth.uid() is not null and value ~ '^[0-9]{16}$'
$function$;

CREATE OR REPLACE FUNCTION public.pay_submit_order_with_qr(p_merchant_id uuid, p_business text, p_items jsonb, p_wallets jsonb, p_contact text, p_address text, p_notes text, p_dc_qr_path text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare uid uuid:=auth.uid(); result jsonb;
begin
 if uid is null then raise exception 'Not authorized'; end if;
 if p_dc_qr_path is not null then
  if not (p_wallets ? 'dc') or split_part(p_dc_qr_path,'/',1)<>uid::text or split_part(p_dc_qr_path,'/',2)<>'pay-qr' or not exists(select 1 from storage.objects where bucket_id='payment-receipts' and name=p_dc_qr_path and metadata->>'mimetype' in ('image/jpeg','image/png')) then raise exception 'Некорректный файл DC QR'; end if;
 end if;
 result:=public.pay_submit_order(p_merchant_id,p_business,p_items,p_wallets,p_contact,p_address,p_notes);
 if p_dc_qr_path is not null then
  update public.pay_orders set dc_qr_path=p_dc_qr_path where id=(result->>'id')::uuid and owner_id=uid;
 end if;
 return result;
end $function$;

revoke all on function public.pay_checkout_dc() from public,anon;
grant execute on function public.pay_checkout_dc() to authenticated;
revoke all on function public.pay_admin_set_checkout_dc(text) from public,anon;
grant execute on function public.pay_admin_set_checkout_dc(text) to authenticated;
revoke all on function public.pay_submit_order_with_qr(uuid,text,jsonb,jsonb,text,text,text,text) from public,anon;
grant execute on function public.pay_submit_order_with_qr(uuid,text,jsonb,jsonb,text,text,text,text) to authenticated;
