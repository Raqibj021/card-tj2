-- /start: NFC cards as a small basket — chosen designs with quantities.
-- nfc_items = [{"design":"nfc-01","qty":2}, ...]; 45 somoni per card.
alter table public.orders add column if not exists nfc_items jsonb not null default '[]'::jsonb;

-- Names of the designs (same list as src/lib/nfcCardCatalog.ts).
create or replace function public.nfc_design_title(p_design text)
returns text language sql immutable as $$
  select case p_design
    when 'nfc-06' then 'Классический Vizora'
    when 'nfc-01' then 'Парк Рудаки'
    when 'nfc-03' then 'Здание Правительства РТ — синий'
    when 'nfc-04' then 'Монумент Исмоили Сомони'
    when 'nfc-05' then 'Монумент — светлый'
    when 'nfc-07' then 'Гиссарская крепость'
    when 'nfc-08' then 'Абуабдулло Рудаки'
    when 'nfc-09' then 'Национальный музей'
    when 'nfc-10' then 'Дворец Нации'
    when 'nfc-11' then 'Площадь Истиклол'
  end
$$;

drop function if exists public.submit_start_payment(text,text,text,text,text,boolean,uuid);
create or replace function public.submit_start_payment(
  customer_name text, customer_phone text, selected_plan text, payment_sender_name text,
  uploaded_receipt_path text, with_nfc boolean default false, category_id uuid default null,
  nfc_items jsonb default null
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  v_card public.cards%rowtype;
  v_order public.orders%rowtype;
  v_summary text;
  v_items jsonb := '[]'::jsonb;
  v_qty int := 0;
  it jsonb;
  q int;
begin
  if auth.uid() is null then raise exception 'auth_required'; end if;
  if selected_plan not in ('personal', 'specialist') then raise exception 'Unknown tariff'; end if;

  -- basket: known designs only, 1..20 of each, at most 50 cards in all; repeats are merged
  if coalesce(with_nfc, false) then
    if jsonb_typeof(nfc_items) = 'array' then
      for it in select * from jsonb_array_elements(nfc_items) loop
        q := least(greatest(coalesce((it->>'qty')::int, 0), 0), 20);
        if q > 0 and public.nfc_design_title(it->>'design') is not null then
          if v_items @> jsonb_build_array(jsonb_build_object('design', it->>'design')) then
            select jsonb_agg(case when e->>'design' = it->>'design'
                     then jsonb_set(e, '{qty}', to_jsonb(least((e->>'qty')::int + q, 20))) else e end)
              into v_items from jsonb_array_elements(v_items) e;
          else
            v_items := v_items || jsonb_build_array(jsonb_build_object('design', it->>'design', 'qty', q));
          end if;
        end if;
      end loop;
    end if;
    if jsonb_array_length(v_items) = 0 then
      v_items := '[{"design":"nfc-06","qty":1}]'::jsonb; -- old clients: one classic card
    end if;
    select sum((e->>'qty')::int) into v_qty from jsonb_array_elements(v_items) e;
    if v_qty > 50 then raise exception 'nfc_too_many'; end if;
  end if;

  select * into v_order from public.orders
   where user_id = auth.uid() and organization_id is null
     and plan_code in ('personal', 'specialist', 'pro')
     and status in ('payment_pending', 'payment_review')
   order by created_at desc limit 1;
  if v_order.id is not null then return v_order; end if;

  select * into v_card from public.cards where owner_id = auth.uid() order by updated_at desc limit 1;
  if v_card.id is null then raise exception 'no_card'; end if;

  if selected_plan = 'specialist' then
    if category_id is null then raise exception 'category_required'; end if;
    if not exists (
      select 1 from public.verification_requests vr
       where vr.card_id = v_card.id and vr.status::text = 'pending'
    ) then
      v_summary := coalesce(
        nullif(trim(v_card.specialist_summary), ''),
        nullif(trim(v_card.description), ''),
        v_card.position || case when coalesce(v_card.address, '') <> '' then ' · ' || v_card.address else '' end
      );
      perform public.submit_specialist_profile(
        v_card.id, category_id,
        coalesce(nullif(trim(v_card.specialist_title), ''), v_card.position),
        coalesce(nullif(trim(v_card.specialist_city), ''), nullif(trim(v_card.address), ''), '—'),
        '{}'::text[], '', left(v_summary, 500), 'specialist', '', '', '{}'::text[], '{}'::text[]
      );
    end if;
  end if;

  v_order := public.submit_payment_request(
    customer_name, customer_phone, selected_plan, payment_sender_name, uploaded_receipt_path, null
  );

  if v_qty > 0 and not v_order.nfc_card and v_order.status::text in ('payment_pending', 'payment_review') then
    update public.orders set nfc_card = true, nfc_amount = 45 * v_qty, nfc_items = v_items, updated_at = now()
     where id = v_order.id
     returning * into v_order;
  end if;
  return v_order;
end;
$$;
grant execute on function public.submit_start_payment(text,text,text,text,text,boolean,uuid,jsonb) to authenticated;
revoke execute on function public.submit_start_payment(text,text,text,text,text,boolean,uuid,jsonb) from anon, public;

-- On approval the NFC order lists every chosen design with its picture key and quantity.
create or replace function public.on_order_activated()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_referrer uuid;
  v_ref_email text;
  v_ref_name text;
  v_ref_lang text;
  v_friend text;
  v_lines jsonb;
  v_qty int;
begin
  if new.status::text <> 'active' or old.status::text = 'active' then return new; end if;

  if new.nfc_card and not exists (
    select 1 from public.service_orders so
     where so.user_id = new.user_id and so.manager_comment like '%' || new.order_number || '%'
  ) then
    begin
      select jsonb_agg(jsonb_build_object(
               'id', 'nfc', 'title', 'NFC-карта — ' || coalesce(public.nfc_design_title(e->>'design'), 'Vizora'),
               'category', 'materials', 'imageKey', e->>'design',
               'quantity', (e->>'qty')::int, 'unitPrice', 45)),
             sum((e->>'qty')::int)
        into v_lines, v_qty
        from jsonb_array_elements(coalesce(nullif(new.nfc_items, '[]'::jsonb), '[{"design":"nfc-06","qty":1}]'::jsonb)) e;
      insert into public.service_orders (user_id, customer, items, quantity, materials_total, payment_status, status, manager_comment)
      values (
        new.user_id, coalesce(new.customer_snapshot, '{}'::jsonb), v_lines,
        v_qty, new.nfc_amount, 'paid', 'approved',
        'Оплачена вместе с тарифом, заявка ' || new.order_number
      );
    exception when others then
      insert into public.admin_audit_log (admin_id, action, details)
      values (auth.uid(), 'nfc_service_order_failed',
        jsonb_build_object('orderId', new.id, 'number', new.order_number, 'error', sqlerrm));
    end;
  end if;

  if new.plan_code in ('personal', 'specialist', 'pro') then
    select referred_by into v_referrer from public.profiles where id = new.user_id;
    if v_referrer is not null and v_referrer <> new.user_id then
      insert into public.referral_rewards (referrer_id, referred_id, order_id)
      values (v_referrer, new.user_id, new.id)
      on conflict (referred_id) do nothing;
      if found then
        update public.subscriptions set expires_at = expires_at
         where profile_id = v_referrer and expires_at > now();
        select email, full_name, coalesce(nullif(preferred_language, ''), 'ru')
          into v_ref_email, v_ref_name, v_ref_lang
          from public.profiles where id = v_referrer;
        select coalesce(nullif(full_name, ''), 'Друг') into v_friend from public.profiles where id = new.user_id;
        begin
          insert into public.notifications (user_id, kind, title, body, action_url)
          values (v_referrer, 'referral_reward', '+2 месяца к тарифу',
            v_friend || ' оплатил визитку по вашей ссылке. Вам добавлено 2 месяца.', '/dashboard');
          perform public.queue_transactional_email(
            v_ref_email, 'referral_reward',
            jsonb_build_object(
              'fullName', v_ref_name, 'language', v_ref_lang, 'actionUrl', '/dashboard',
              'title', case v_ref_lang when 'tj' then '+2 моҳ ба тарофаи шумо' when 'en' then '+2 months added to your plan' else '+2 месяца к вашему тарифу' end,
              'note', case v_ref_lang
                when 'tj' then v_friend || ' бо пайванди шумо визитка пардохт кард. Ба тарофаи шумо 2 моҳ илова шуд. Агар тарофа ҳоло фаъол набошад, моҳҳо ҳангоми фаъолсозии навбатӣ илова мешаванд.'
                when 'en' then v_friend || ' paid for a card using your link. 2 months were added to your plan. If your plan is not active right now, the months are added at your next activation.'
                else v_friend || ' оплатил визитку по вашей ссылке. К вашему тарифу добавлено 2 месяца. Если тариф сейчас не активен, месяцы добавятся при следующей активации.' end
            ),
            case v_ref_lang when 'tj' then '+2 моҳ ба тарофаи Vizora' when 'en' then '+2 months on Vizora' else '+2 месяца к тарифу Vizora' end
          );
        exception when others then
          null;
        end;
      end if;
    end if;
  end if;
  return new;
end;
$$;

grant execute on function public.submit_start_payment(text,text,text,text,text,boolean,uuid,jsonb) to service_role;

-- Admin payments list: show the chosen designs and quantities.
do $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p
   where p.proname = 'get_admin_unified_commerce_workspace' and p.pronamespace = 'public'::regnamespace;
  if position('nfcItems' in d) = 0 then
    d := replace(d, '''nfcAmount'', o.nfc_amount,', '''nfcAmount'', o.nfc_amount, ''nfcItems'', o.nfc_items,');
    execute d;
  end if;
end $$;

-- Payment letter to the admin names the cards.
create or replace function public.queue_admin_payment_email()
returns trigger language plpgsql security definer set search_path = public as $$
declare o public.orders; c public.cards; who text; plan text; total numeric; cards_line text;
begin
  select * into o from public.orders where id = new.id;
  if not found or o.status::text <> 'payment_review' then return null; end if;
  select * into c from public.cards where id = o.card_id;
  if c.id is null then
    select * into c from public.cards where owner_id = o.user_id order by created_at desc limit 1;
  end if;
  select coalesce(nullif(trim(c.full_name),''), nullif(trim(p.full_name),''), u.email, 'Клиент')
    into who from auth.users u left join public.profiles p on p.id = u.id where u.id = o.user_id;
  plan := case o.plan_code when 'personal' then 'Личная' when 'specialist' then 'Специалист'
    when 'business' then 'Бизнес' else o.plan_code end;
  total := coalesce(o.amount_somoni,0) + case when coalesce(o.nfc_card,false) then coalesce(o.nfc_amount,0) else 0 end;
  select string_agg(coalesce(public.nfc_design_title(e->>'design'), e->>'design') || ' × ' || (e->>'qty'), ', ')
    into cards_line from jsonb_array_elements(coalesce(o.nfc_items, '[]'::jsonb)) e;
  delete from public.email_outbox where created_at = now() and status = 'queued'
    and template_key in ('admin_mirror','user_notification')
    and recipient in (select public.admin_recipient_emails());
  perform public.queue_transactional_email('vizora.platform.tj@gmail.com','admin_new_payment',
    jsonb_build_object('language','ru','orderId',o.id,
      'title','Новая оплата на проверку',
      'message',concat_ws(' · ',
        'Клиент: ' || who,
        'Тариф: ' || plan || ' ' || coalesce(o.amount_somoni,0)::text || ' с.',
        case when coalesce(o.nfc_card,false) then 'NFC-карты: ' || coalesce(cards_line, '1 шт.') || ' = ' || coalesce(o.nfc_amount,0)::text || ' с.' end,
        'Итого: ' || total::text || ' сомони',
        case when nullif(trim(o.payer_name),'') is not null then 'Отправитель: ' || o.payer_name end,
        case when c.slug is not null then 'Визитка: vizora.tj/' || c.slug end,
        'Заявка: ' || coalesce(o.order_number, o.id::text),
        'Время: ' || to_char(o.created_at at time zone 'Asia/Dushanbe','DD.MM.YYYY HH24:MI')),
      'actionUrl','/admin/payments'),
    'Vizora: новая оплата ' || total::text || ' с. — ' || who);
  return null;
exception when others then return null;
end $$;
