alter table public.service_orders add column if not exists receipt_path text, add column if not exists payer_name text;
CREATE OR REPLACE FUNCTION public.service_unit_price(p_id text, p_qty integer)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case p_id
    when 'nfc' then public.nfc_unit_price(p_qty)
    when 'digital' then 80 when 'print-design' then 100
    when 'print-one' then 0.8 when 'print-two' then 1.2 when 'lamination' then 0.6
    when 'plastic' then 8 when 'badge' then 12 when 'desk' then 35 when 'door' then 45
    when 'sticker' then 2 when 'delivery' then 25 when 'urgent' then 50
    else null end::numeric
$function$
;

CREATE OR REPLACE FUNCTION public.submit_service_payment(p_items jsonb, p_customer jsonb, p_payer text, p_receipt text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  uid uuid := auth.uid();
  it jsonb; qty int; price numeric; cat text;
  items jsonb := '[]'::jsonb;
  t_design numeric := 0; t_print numeric := 0; t_mat numeric := 0; t_extra numeric := 0; n int := 0;
  r record;
begin
  if uid is null then raise exception 'auth_required'; end if;
  if coalesce(p_receipt,'') = '' or split_part(p_receipt,'/',1) <> uid::text then raise exception 'receipt_required'; end if;
  if length(trim(coalesce(p_payer,''))) < 2 then raise exception 'payer_required'; end if;
  if length(trim(coalesce(p_customer->>'fullName',''))) < 2 or length(regexp_replace(coalesce(p_customer->>'phone',''),'\D','','g')) < 9 then raise exception 'customer_required'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'items_required'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    qty := greatest(1, least(1000, coalesce((it->>'quantity')::int, 1)));
    price := public.service_unit_price(it->>'id', qty);
    if price is null or price <= 0 then raise exception 'not_payable'; end if;
    cat := case when it->>'id' in ('digital','print-design') then 'design'
                when it->>'id' in ('print-one','print-two') then 'print'
                when it->>'id' in ('delivery','urgent') then 'extras' else 'materials' end;
    if cat = 'design' then t_design := t_design + price*qty; elsif cat = 'print' then t_print := t_print + price*qty;
    elsif cat = 'extras' then t_extra := t_extra + price*qty; else t_mat := t_mat + price*qty; end if;
    n := n + qty;
    items := items || jsonb_build_object('id', it->>'id', 'title', left(coalesce(it->>'title',''),200), 'category', cat,
      'quantity', qty, 'unitPrice', price, 'imageKey', it->'imageKey');
  end loop;
  insert into public.service_orders(user_id, customer, items, quantity, design_total, print_total, materials_total, extras_total, payment_status, receipt_path, payer_name)
  values (uid, jsonb_build_object('fullName', left(trim(p_customer->>'fullName'),100), 'phone', left(trim(p_customer->>'phone'),30), 'email', left(trim(coalesce(p_customer->>'email','')),120)),
          items, n, t_design, t_print, t_mat, t_extra, 'pending', p_receipt, left(trim(p_payer),100))
  returning id, order_number, total into r;
  return jsonb_build_object('id', r.id, 'order_number', r.order_number, 'total', r.total);
end $function$
;
revoke all on function public.submit_service_payment(jsonb,jsonb,text,text) from public, anon;
grant execute on function public.submit_service_payment(jsonb,jsonb,text,text) to authenticated;
