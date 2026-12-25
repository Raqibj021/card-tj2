-- Admin editor for the existing NFC page. No change to the permanent slug, ownership or order payment.
create or replace function public.pay_admin_edit_shop_page(p_merchant uuid,p_register uuid,p_name text,p_label text,p_payment boolean,p_card boolean,p_card_url text,p_reviews boolean,p_reviews_url text,p_recipients jsonb)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare m public.pay_merchants; r public.pay_registers; w public.pay_wallets; entry record;
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 select * into m from public.pay_merchants where id=p_merchant for update;
 if not found then raise exception 'Торговая точка не найдена'; end if;
 if char_length(trim(coalesce(p_name,''))) not between 2 and 120 then raise exception 'Название магазина: от 2 до 120 символов'; end if;
 if p_register is not null then
  select * into r from public.pay_registers where id=p_register and merchant_id=p_merchant for update;
  if not found then raise exception 'Табличка не найдена'; end if;
  if char_length(trim(coalesce(p_label,''))) not between 1 and 100 or p_payment is null or p_card is null or p_reviews is null then raise exception 'Проверьте настройки таблички'; end if;
  if (p_card and coalesce(p_card_url,'') !~ '^https://[^[:space:]]+$') or (p_reviews and coalesce(p_reviews_url,'') !~ '^https://[^[:space:]]+$') or length(coalesce(p_card_url,''))>2000 or length(coalesce(p_reviews_url,''))>2000 then raise exception 'Укажите корректные HTTPS-ссылки'; end if;
  if jsonb_typeof(coalesce(p_recipients,'{}'::jsonb))<>'object' then raise exception 'Invalid recipients'; end if;
  for entry in select key,value from jsonb_each_text(coalesce(p_recipients,'{}'::jsonb)) loop
   select * into w from public.pay_wallets where id=entry.key::uuid and register_id=p_register for update;
   if not found then raise exception 'Реквизиты изменились. Обновите страницу'; end if;
   if entry.value is null or (w.bank_code='dc' and entry.value !~ '^[0-9]{16}$') or (w.bank_code='alif' and entry.value !~ '^[0-9]{9}$') or (w.bank_code not in ('dc','alif') and entry.value !~ '^[A-Za-z0-9_+@. -]{4,80}$') then raise exception 'Проверьте реквизиты банка'; end if;
   update public.pay_wallets set recipient=entry.value where id=w.id and recipient is distinct from entry.value;
  end loop;
  update public.pay_registers set label=trim(p_label),enable_payment=p_payment,enable_card=p_card,card_url=coalesce(p_card_url,''),enable_reviews=p_reviews,reviews_url=coalesce(p_reviews_url,''),updated_at=now() where id=p_register;
 end if;
 if m.name is distinct from trim(p_name) then
  update public.pay_merchants set name=trim(p_name),updated_at=now() where id=m.id;
  -- This name change was explicitly saved by a platform admin. Preserve an existing approval only.
  if m.status='active' then update public.pay_merchants set status='active' where id=m.id and status='pending'; end if;
 end if;
end $$;
revoke all on function public.pay_admin_edit_shop_page(uuid,uuid,text,text,boolean,boolean,text,boolean,text,jsonb) from public,anon;
grant execute on function public.pay_admin_edit_shop_page(uuid,uuid,text,text,boolean,boolean,text,boolean,text,jsonb) to authenticated;
