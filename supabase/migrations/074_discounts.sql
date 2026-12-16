-- Discounts that raise the average order:
--   • NFC cards: 1–2 cards 45 c. each, 3–4 cards 40 c., 5 and more 38 c.;
--   • renewal: 20% off when the plan ends within 30 days (or ended less than 30 days ago).

create or replace function public.nfc_unit_price(p_qty int)
returns numeric language sql immutable as $$
  select case when p_qty >= 5 then 38 when p_qty >= 3 then 40 else 45 end::numeric
$$;

alter table public.orders add column if not exists renewal boolean not null default false;

-- Renewal offer for the signed-in person (for the payment page and the reminder letters).
create or replace function public.get_renewal_offer()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s public.subscriptions; base numeric;
begin
  if auth.uid() is null then return '{"eligible": false}'::jsonb; end if;
  select * into s from public.subscriptions where profile_id = auth.uid();
  if s.profile_id is null or s.plan_code not in ('personal','specialist','pro') then return '{"eligible": false}'::jsonb; end if;
  if s.expires_at > now() + interval '30 days' or s.expires_at < now() - interval '30 days' then
    return jsonb_build_object('eligible', false, 'plan', s.plan_code, 'expiresAt', s.expires_at);
  end if;
  base := case s.plan_code when 'personal' then 20 when 'specialist' then 50 else 100 end;
  return jsonb_build_object('eligible', true, 'plan', s.plan_code, 'expiresAt', s.expires_at,
    'price', base, 'renewalPrice', round(base * 0.8), 'discountPercent', 20);
end $$;
grant execute on function public.get_renewal_offer() to authenticated;

create or replace function public.submit_payment_request(
  customer_name text, customer_phone text, selected_plan text, payment_sender_name text,
  uploaded_receipt_path text, target_organization_id uuid default null
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  result public.orders%rowtype;
  target_org public.organizations%rowtype;
  expected_amount numeric(10,2);
  clean_name text := trim(coalesce(customer_name,''));
  clean_phone text := regexp_replace(coalesce(customer_phone,''), '\D', '', 'g');
  clean_sender text := trim(coalesce(payment_sender_name,''));
  clean_receipt text := trim(coalesce(uploaded_receipt_path,''));
  organization_plan boolean;
  sub public.subscriptions%rowtype;
  is_renewal boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(clean_name) not between 2 and 100 then raise exception 'Enter the customer full name'; end if;
  if clean_name !~ '^[[:alpha:]А-Яа-яЁёІіӢӣҚқӮӯҲҳҶҷҒғ'' .-]+$' then raise exception 'The full name contains invalid characters'; end if;
  if char_length(clean_phone) not between 9 and 15 then raise exception 'Enter a valid phone number'; end if;
  if char_length(clean_sender) not between 2 and 100 then raise exception 'Enter the payment sender name'; end if;

  expected_amount := case selected_plan
    when 'personal' then 20 when 'specialist' then 50 when 'pro' then 100
    when 'start' then 200 when 'business' then 300 when 'organization_pro' then 500
    else null end;
  if expected_amount is null then raise exception 'Unknown tariff'; end if;
  organization_plan := selected_plan in ('start','business','organization_pro');

  if organization_plan then
    select * into target_org from public.organizations
    where id=target_organization_id and owner_id=auth.uid() for update;
    if target_org.id is null then raise exception 'Organization application is not linked to this payment'; end if;
    if target_org.plan_code <> selected_plan then raise exception 'Выбранный тариф не совпадает с заявкой организации.'; end if;
  elsif target_organization_id is not null then
    raise exception 'A personal tariff cannot be linked to an organization';
  end if;

  -- an application already waiting for the admin is returned as it is
  select * into result from public.orders
  where user_id=auth.uid() and plan_code=selected_plan
    and organization_id is not distinct from target_organization_id
    and status in ('payment_pending','payment_review')
  order by created_at desc limit 1;
  if result.id is not null then return result; end if;

  -- a paid plan: renewal is open in the last 30 days (and 30 days after the end), with 20% off
  select * into result from public.orders
  where user_id=auth.uid() and plan_code=selected_plan
    and organization_id is not distinct from target_organization_id
    and status = 'active'
  order by activated_at desc nulls last, created_at desc limit 1;
  if result.id is not null then
    if organization_plan then return result; end if;
    select * into sub from public.subscriptions where profile_id = auth.uid();
    if sub.profile_id is not null and sub.expires_at > now() + interval '30 days' then return result; end if;
    is_renewal := sub.profile_id is not null and sub.expires_at >= now() - interval '30 days';
    if is_renewal then expected_amount := round(expected_amount * 0.8); end if;
    result := null;
  end if;

  if split_part(clean_receipt,'/',1) <> auth.uid()::text or not exists (
    select 1 from storage.objects where bucket_id='payment-receipts'
      and name=clean_receipt and owner_id=auth.uid()::text
  ) then raise exception 'Payment receipt was not uploaded by this account'; end if;

  insert into public.orders(
    user_id, organization_id, order_number, plan_code, amount_somoni,
    payer_name, receipt_path, customer_snapshot, status, renewal
  ) values (
    auth.uid(), target_organization_id,
    'VZ-' || extract(year from now())::int || '-' || upper(substr(encode(extensions.gen_random_bytes(5),'hex'),1,10)),
    selected_plan, expected_amount, clean_sender, clean_receipt,
    jsonb_build_object('fullName',clean_name,'phone',clean_phone), 'payment_review', is_renewal
  ) returning * into result;

  insert into public.admin_audit_log(admin_id,action,details)
  values(auth.uid(),'payment_submitted',jsonb_build_object(
    'orderId',result.id,'number',result.order_number,'planCode',selected_plan,
    'organizationId',target_organization_id,'amount',expected_amount,'renewal',is_renewal));
  return result;
end;
$$;

-- Approval: accept the renewal price, and a renewal adds a year to the current end date.
do $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p
   where p.proname = 'admin_approve_payment' and p.pronamespace = 'public'::regnamespace;
  if position('renewal' in d) > 0 then return; end if;
  if position('if selected.amount_somoni <> expected_amount then' in d) = 0
     or position('insert into public.subscriptions(profile_id, plan_code, source, starts_at, expires_at)' in d) = 0 then
    raise exception 'admin_approve_payment changed: patch points not found';
  end if;
  d := replace(d, 'if selected.amount_somoni <> expected_amount then',
    'if selected.amount_somoni <> expected_amount and not (selected.renewal and selected.amount_somoni = round(expected_amount * 0.8)) then');
  d := replace(d, 'insert into public.subscriptions(profile_id, plan_code, source, starts_at, expires_at)',
    'if selected.renewal then
    select greatest(now(), coalesce((select s.expires_at from public.subscriptions s where s.profile_id = selected.user_id), now())) + interval ''1 year''
      into plan_expiry;
  end if;

  insert into public.subscriptions(profile_id, plan_code, source, starts_at, expires_at)');
  execute d;
end $$;

-- /start: NFC price by quantity.
do $$
declare d text;
begin
  select pg_get_functiondef('public.submit_start_payment(text,text,text,text,text,boolean,uuid,jsonb)'::regprocedure) into d;
  if position('nfc_unit_price' in d) > 0 then return; end if;
  if position('nfc_amount = 45 * v_qty' in d) = 0 then raise exception 'submit_start_payment changed'; end if;
  d := replace(d, 'nfc_amount = 45 * v_qty', 'nfc_amount = public.nfc_unit_price(v_qty) * v_qty');
  execute d;

  select pg_get_functiondef('public.on_order_activated()'::regprocedure) into d;
  if position('''unitPrice'', 45' in d) = 0 then raise exception 'on_order_activated changed'; end if;
  d := replace(d, '''unitPrice'', 45', '''unitPrice'', round(new.nfc_amount / greatest((select sum((x->>''qty'')::int) from jsonb_array_elements(coalesce(nullif(new.nfc_items, ''[]''::jsonb), ''[{"qty":1}]''::jsonb)) x), 1), 2)');
  execute d;
end $$;

-- Reminder letters mention the renewal discount.
create or replace function public.queue_expiring_plan_emails()
returns integer language plpgsql security definer set search_path = public as $$
declare queued integer := 0;
declare item record;
begin
  for item in
    select s.profile_id, s.expires_at, s.plan_code, p.email, p.full_name, p.preferred_language
      from public.subscriptions s join public.profiles p on p.id = s.profile_id
     where s.expires_at::date in (
       (current_date + interval '14 days')::date,
       (current_date + interval '3 days')::date,
       (current_date + interval '1 day')::date
     )
       and not exists (
         select 1 from public.email_outbox e
          where e.recipient = lower(trim(p.email))
            and e.template_key = 'plan_expiring'
            and e.created_at::date = current_date
       )
  loop
    perform public.queue_transactional_email(
      item.email, 'plan_expiring',
      jsonb_build_object(
        'fullName', item.full_name, 'language', item.preferred_language,
        'expiresAt', to_char(item.expires_at, 'DD.MM.YYYY'),
        'actionUrl', '/payment?plan=' || coalesce(item.plan_code, 'personal') || '&renew=1',
        'discount', case when item.plan_code in ('personal','specialist','pro') then 20 else 0 end
      )
    );
    queued := queued + 1;
  end loop;
  return queued;
end;
$$;
