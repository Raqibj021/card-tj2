-- Merchant branding is independent of payment approval and never changes bank details.
create table if not exists private.pay_merchant_logos (
 merchant_id uuid primary key references public.pay_merchants(id) on delete cascade,
 image_data text not null check (length(image_data)<=140000 and image_data ~ '^data:image/(png|webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$')
);
alter table private.pay_merchant_logos enable row level security;
revoke all on private.pay_merchant_logos from public,anon,authenticated;
create or replace function public.pay_set_merchant_logo(p_merchant_id uuid,p_logo text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not exists(select 1 from public.pay_merchants where id=p_merchant_id and owner_id=auth.uid() and status<>'blocked') then raise exception 'Not authorized'; end if;
 if p_logo is null then delete from private.pay_merchant_logos where merchant_id=p_merchant_id;
 else insert into private.pay_merchant_logos(merchant_id,image_data) values(p_merchant_id,p_logo) on conflict(merchant_id) do update set image_data=excluded.image_data;
 end if;
end $$;
revoke all on function public.pay_set_merchant_logo(uuid,text) from public,anon;
grant execute on function public.pay_set_merchant_logo(uuid,text) to authenticated;
create or replace function public.pay_get_merchant_logo(p_merchant_id uuid)
returns text language sql stable security definer set search_path=public,pg_temp as $$
 select l.image_data from private.pay_merchant_logos l join public.pay_merchants m on m.id=l.merchant_id where m.id=p_merchant_id and auth.uid() is not null and (m.owner_id=auth.uid() or public.is_platform_admin())
$$;
revoke all on function public.pay_get_merchant_logo(uuid) from public,anon;
grant execute on function public.pay_get_merchant_logo(uuid) to authenticated;
create or replace function public.pay_submit_order_with_brand(p_merchant_id uuid,p_business text,p_items jsonb,p_wallets jsonb,p_contact text,p_address text,p_notes text,p_dc_qr_path text default null,p_logo text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb; mid uuid;
begin
 if auth.uid() is null then raise exception 'Not authorized'; end if;
 result:=public.pay_submit_order_with_qr(p_merchant_id,p_business,p_items,p_wallets,p_contact,p_address,p_notes,p_dc_qr_path);
 if p_logo is not null then
  select merchant_id into mid from public.pay_orders where id=(result->>'id')::uuid and owner_id=auth.uid();
  perform public.pay_set_merchant_logo(mid,p_logo);
 end if;
 return result;
end $$;
revoke all on function public.pay_submit_order_with_brand(uuid,text,jsonb,jsonb,text,text,text,text,text) from public,anon;
grant execute on function public.pay_submit_order_with_brand(uuid,text,jsonb,jsonb,text,text,text,text,text) to authenticated;
create or replace function public.pay_public_register(p_slug text)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object(
   'id',r.id,'label',r.label,'business',m.name,'branch',coalesce(b.name,''),'logo',coalesce(l.image_data,''),
   'payment',r.enable_payment,'card',case when r.enable_card then r.card_url else '' end,
   'reviews',case when r.enable_reviews then r.reviews_url else '' end,
   'wallets',case when r.enable_payment then (
      select coalesce(jsonb_agg(jsonb_build_object('bank',w.bank_code,'recipient',w.recipient) order by w.sort_order),'[]'::jsonb)
      from public.pay_wallets w
      join public.pay_bank_settings s on s.code=w.bank_code and s.enabled
      where w.register_id=r.id
   ) else '[]'::jsonb end
 ) from public.pay_registers r
 join public.pay_merchants m on m.id=r.merchant_id
 left join public.pay_branches b on b.id=r.branch_id
 left join private.pay_merchant_logos l on l.merchant_id=m.id
 where r.slug=p_slug and r.status='active' and m.status='active'
 limit 1
$$;
