-- Fixed custom-design surcharge; existing orders retain their recorded total.
update public.pay_prices set price_tjs=50 where kind='custom';
alter table public.pay_orders add column if not exists design_path text;
create or replace function public.pay_save_checkout(p_order_id uuid,p_merchant_id uuid,p_business text,p_items jsonb,p_wallets jsonb,p_contact text,p_address text,p_notes text,p_dc_qr_path text,p_logo text,p_logo_changed boolean,p_design_path text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_uid uuid:=auth.uid(); v_merchant uuid; v_name text; v_register uuid; v_order uuid; v_slug text;
 v_items jsonb; v_total int; v_price numeric; v_missing int; v_kind text; v_banks text[]; w record; i int:=0; v_sign numeric;
 o public.pay_orders; result jsonb; v_design text; v_qr text;
begin
 if v_uid is null then raise exception 'Войдите в аккаунт'; end if;
 if jsonb_typeof(p_items) is distinct from 'object' or jsonb_typeof(p_wallets) is distinct from 'object' then
  raise exception 'Заполните заявку'; end if;
 if exists(select 1 from jsonb_each_text(p_items) x where x.key not in ('stand','sticker','card','custom') or x.value !~ '^[0-9]{1,4}$') then
  raise exception 'Проверьте количество табличек'; end if;
 select jsonb_agg(jsonb_build_object('kind',x.key,'quantity',x.value::int) order by array_position(array['stand','sticker','card','custom'],x.key)),
  sum(x.value::int),(array_agg(x.key order by array_position(array['stand','sticker','card','custom'],x.key)))[1],
  sum(p.price_tjs*x.value::int),count(*) filter(where p.price_tjs is null)
 into v_items,v_total,v_kind,v_price,v_missing
 from jsonb_each_text(p_items) x left join public.pay_prices p on p.kind=x.key where x.value::int>0;
 if coalesce(v_total,0)<1 then raise exception 'Выберите хотя бы одну табличку'; end if;
 if v_total>1000 then raise exception 'Не больше 1000 табличек в одной заявке'; end if;
 if (select count(*) from jsonb_object_keys(p_wallets))=0 then raise exception 'Добавьте реквизиты хотя бы одного банка'; end if;
 if exists(select 1 from jsonb_object_keys(p_wallets) k left join public.pay_bank_settings s on s.code=k and s.enabled where s.code is null) then
  raise exception 'Этот банк пока недоступен'; end if;
 if p_wallets ? 'dc' and coalesce(p_wallets->>'dc','') !~ '^[0-9]{16}$' then raise exception 'DC Next: нужно ровно 16 цифр'; end if;
 if p_wallets ? 'alif' and coalesce(p_wallets->>'alif','') !~ '^[0-9]{9}$' then raise exception 'Alif: нужен номер телефона из 9 цифр'; end if;
 if exists(select 1 from jsonb_each_text(p_wallets) x where char_length(btrim(coalesce(x.value,''))) not between 4 and 80) then
  raise exception 'Проверьте реквизиты банка'; end if;
 if coalesce(p_contact,'') !~ '^[-+() 0-9]{7,25}$' then raise exception 'Укажите телефон для связи'; end if;
 if char_length(coalesce(p_address,''))>180 or char_length(coalesce(p_notes,''))>500 then raise exception 'Слишком длинный текст'; end if;
 select t.first_bank+case when n>=2 then t.second_bank else 0 end+greatest(n-2,0)*t.next_bank into v_sign
  from public.pay_tariff t,(select count(*)::int as n from jsonb_object_keys(p_wallets)) c;

 if p_order_id is not null then
  select * into o from public.pay_orders where id=p_order_id and owner_id=v_uid for update;
  if not found or o.status<>'new' or o.payment_status<>'awaiting' or o.receipt_path is not null then raise exception 'Заявка уже передана на проверку или закрыта'; end if;
  select r.slug into v_slug from public.pay_registers r join public.pay_merchants m on m.id=r.merchant_id where r.id=o.register_id and r.status='pending' and m.owner_id=v_uid and m.status<>'blocked' for update of r;
  if not found then raise exception 'Табличка уже активирована или недоступна'; end if;
  if p_merchant_id is distinct from o.merchant_id then raise exception 'Нельзя изменить торговую точку существующей заявки'; end if;
  v_merchant:=o.merchant_id;v_register:=o.register_id;v_order:=o.id;
 end if;
 v_design:=case when coalesce((p_items->>'custom')::int,0)>0 then coalesce(p_design_path,o.design_path) end;
 if coalesce((p_items->>'custom')::int,0)>0 and nullif(btrim(coalesce(p_notes,'')),'') is null and v_design is null then raise exception 'Опишите индивидуальный дизайн или прикрепите образец'; end if;
 if v_design is not null and (split_part(v_design,'/',1)<>v_uid::text or split_part(v_design,'/',2)<>'pay-design' or not exists(select 1 from storage.objects where bucket_id='payment-receipts' and name=v_design and metadata->>'mimetype' in ('image/png','image/jpeg','application/pdf'))) then raise exception 'Некорректный файл дизайна'; end if;
 v_qr:=case when p_wallets ? 'dc' then coalesce(p_dc_qr_path,o.dc_qr_path) end;
 if v_qr is not null and (split_part(v_qr,'/',1)<>v_uid::text or split_part(v_qr,'/',2)<>'pay-qr' or not exists(select 1 from storage.objects where bucket_id='payment-receipts' and name=v_qr and metadata->>'mimetype' in ('image/png','image/jpeg'))) then raise exception 'Некорректный QR'; end if;
 if p_order_id is null then
  result:=public.pay_submit_order_with_brand(p_merchant_id,p_business,p_items,p_wallets,p_contact,p_address,p_notes,v_qr,p_logo);
  update public.pay_orders set design_path=v_design where id=(result->>'id')::uuid and owner_id=v_uid;
  return result;
 end if;
 delete from public.pay_wallets where register_id=v_register;
 for w in select x.key,btrim(x.value) as value from jsonb_each_text(p_wallets) x order by (x.key<>'dc'),(x.key<>'alif'),x.key loop
  insert into public.pay_wallets(register_id,bank_code,recipient,sort_order) values(v_register,w.key,w.value,i);
  i:=i+1;v_banks:=array_append(v_banks,w.key);
 end loop;
 update public.pay_orders set kind=v_kind,quantity=v_total,items=v_items,bank_codes=v_banks,design_option=case when coalesce((p_items->>'custom')::int,0)>0 then 'custom' else 'standard' end,
 notes=concat_ws(chr(10),'Контакт: '||btrim(p_contact),'Доставка: '||nullif(btrim(coalesce(p_address,'')),''),'Пожелания: '||nullif(btrim(coalesce(p_notes,'')),'')),
 price_tjs=case when v_missing=0 then v_price+v_sign*v_total end,dc_qr_path=v_qr,design_path=v_design
 where id=v_order;
 if p_logo_changed then perform public.pay_set_merchant_logo(v_merchant,p_logo); end if;
 return jsonb_build_object('id',v_order,'slug',v_slug);
end $$;
revoke all on function public.pay_save_checkout(uuid,uuid,text,jsonb,jsonb,text,text,text,text,text,boolean,text) from public,anon;
grant execute on function public.pay_save_checkout(uuid,uuid,text,jsonb,jsonb,text,text,text,text,text,boolean,text) to authenticated;
