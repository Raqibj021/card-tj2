-- /start: the paid sign-up flow that replaces /free once the launch places are gone.
--   form -> account -> card saved as a draft in the person's own account
--   -> plan (personal 20 / specialist 50 somoni a year) + optional NFC card (45)
--   -> receipt -> the existing single review (admin_approve_publication).
-- Also: "bring a friend" (+2 months), activation reminders, renewal reminders
-- at 14/3/1 days, and the NFC add-on shown to the administrator.

-- ---------------------------------------------------------------- columns
alter table public.orders add column if not exists nfc_card boolean not null default false;
alter table public.orders add column if not exists nfc_amount numeric(10,2) not null default 0;
alter table public.profiles add column if not exists referred_by uuid references public.profiles(id) on delete set null;

create table if not exists public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null unique references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  months integer not null default 2 check (months between 1 and 12),
  applied_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.referral_rewards enable row level security;
drop policy if exists "referral rewards visible to referrer" on public.referral_rewards;
create policy "referral rewards visible to referrer" on public.referral_rewards
  for select to authenticated using (referrer_id = auth.uid());

-- One row per reminder that went out, so none is sent twice.
create table if not exists public.reminder_log (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  ref text not null default '',
  created_at timestamptz not null default now(),
  primary key (profile_id, kind, ref)
);
alter table public.reminder_log enable row level security;

-- ---------------------------------------------------------------- save the card
-- Creates the person's card as a private draft, or refreshes their draft when
-- they come back. A card that is already under review or published is left
-- alone and reported back, so nobody ends up with two cards.
create or replace function public.start_save_card(
  p_full_name text, p_profession text, p_city text, p_about text,
  p_phone text, p_whatsapp text, p_telegram text, p_instagram text,
  p_language text, p_design text, p_photo text, p_slug text, p_ref text default ''
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_card public.cards%rowtype;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_wa text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
  v_lang text := case when p_language in ('ru', 'tj', 'en') then p_language else 'tj' end;
  v_photo text := trim(coalesce(p_photo, ''));
  v_prof text := left(trim(regexp_replace(coalesce(p_profession, ''), '\s+', ' ', 'g')), 100);
  v_city text := left(trim(coalesce(p_city, '')), 80);
  v_about text := left(trim(coalesce(p_about, '')), 500);
  v_summary text;
  v_contacts jsonb;
  v_referrer uuid;
  v_slug text := lower(regexp_replace(coalesce(p_slug, ''), '[^a-z0-9-]', '', 'g'));
  v_try text;
  v_n integer := 1;
begin
  if v_uid is null then raise exception 'auth_required'; end if;
  if v_phone !~ '^992[0-9]{9}$' then raise exception 'bad_phone'; end if;
  if v_wa = '' then v_wa := v_phone; end if;
  if v_wa !~ '^992[0-9]{9}$' then raise exception 'bad_whatsapp'; end if;
  if char_length(v_prof) < 2 then raise exception 'bad_profession'; end if;
  -- only photos this site uploaded itself
  if v_photo <> '' and v_photo !~ '^https://kzyjkvztucihkbhitrvu\.supabase\.co/storage/v1/object/public/card-assets/' then
    v_photo := '';
  end if;

  -- the friend who sent the link, once and never oneself
  if trim(coalesce(p_ref, '')) <> '' then
    select c.owner_id into v_referrer
      from public.cards c
     where c.slug = lower(trim(p_ref)) and c.owner_id is not null
     limit 1;
    if v_referrer is not null and v_referrer <> v_uid then
      update public.profiles set referred_by = v_referrer where id = v_uid and referred_by is null;
    end if;
  end if;

  v_summary := coalesce(nullif(v_about, ''), v_prof || case when v_city <> '' then ' · ' || v_city else '' end);
  v_contacts := jsonb_strip_nulls(jsonb_build_object(
    'phone', '+' || v_phone,
    'whatsapp', '+' || v_wa,
    'telegram', nullif(trim(coalesce(p_telegram, '')), ''),
    'instagram', nullif(trim(coalesce(p_instagram, '')), '')
  ));

  select * into v_card from public.cards where owner_id = v_uid order by updated_at desc limit 1 for update;

  if v_card.id is not null and v_card.review_status::text not in ('draft', 'changes_requested', 'rejected') then
    return jsonb_build_object('card_id', v_card.id, 'slug', v_card.slug, 'state', 'exists', 'status', v_card.review_status::text);
  end if;

  if v_card.id is not null then
    update public.cards set
      full_name = p_full_name,
      position = v_prof,
      description = v_about,
      contacts = coalesce(contacts, '{}'::jsonb) - 'telegram' - 'instagram' || v_contacts,
      address = v_city,
      language = v_lang,
      theme = public.card_invite_theme(p_design),
      specialist_title = v_prof,
      specialist_city = v_city,
      specialist_summary = left(v_summary, 500),
      photo_path = case when v_photo <> '' then v_photo else photo_path end,
      updated_at = now()
    where id = v_card.id
    returning * into v_card;
    return jsonb_build_object('card_id', v_card.id, 'slug', v_card.slug, 'state', 'updated', 'status', v_card.review_status::text);
  end if;

  if v_slug = '' then v_slug := 'card'; end if;
  v_slug := left(v_slug, 42);
  v_try := v_slug;
  while exists (select 1 from public.cards c where c.slug = v_try) loop
    v_n := v_n + 1;
    v_try := v_slug || '-' || v_n;
  end loop;

  insert into public.cards (
    owner_id, slug, full_name, position, organization_name, description, contacts, address,
    language, template, theme, visibility, review_status, photo_path,
    specialist_title, specialist_city, specialist_summary, pending_claim, directory_hidden
  ) values (
    v_uid, v_try, p_full_name, v_prof,
    case v_lang when 'ru' then 'Частный специалист' when 'en' then 'Independent specialist' else 'Мутахассиси хусусӣ' end,
    v_about, v_contacts, v_city,
    v_lang, 'executive', public.card_invite_theme(p_design), 'private', 'draft', nullif(v_photo, ''),
    v_prof, v_city, left(v_summary, 500), false, true
  ) returning * into v_card;

  return jsonb_build_object('card_id', v_card.id, 'slug', v_card.slug, 'state', 'created', 'status', v_card.review_status::text);
end;
$$;
revoke all on function public.start_save_card(text,text,text,text,text,text,text,text,text,text,text,text,text) from public;
grant execute on function public.start_save_card(text,text,text,text,text,text,text,text,text,text,text,text,text) to authenticated;

-- ---------------------------------------------------------------- where the person is
create or replace function public.start_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_card public.cards%rowtype;
  v_order public.orders%rowtype;
  v_months integer;
  v_friends integer;
begin
  if auth.uid() is null then return jsonb_build_object('signedIn', false); end if;
  select * into v_card from public.cards where owner_id = auth.uid() order by updated_at desc limit 1;
  select * into v_order from public.orders
   where user_id = auth.uid() and organization_id is null and plan_code in ('personal', 'specialist', 'pro')
   order by case when status in ('payment_pending', 'payment_review') then 0 when status = 'active' then 1 else 2 end, created_at desc
   limit 1;
  select count(*), coalesce(sum(months), 0) into v_friends, v_months from public.referral_rewards where referrer_id = auth.uid();
  return jsonb_build_object(
    'signedIn', true,
    'card', case when v_card.id is null then null else jsonb_build_object(
      'id', v_card.id, 'slug', v_card.slug, 'fullName', v_card.full_name, 'position', v_card.position,
      'city', v_card.address, 'about', v_card.description, 'photo', coalesce(v_card.photo_path, ''),
      'contacts', v_card.contacts, 'language', v_card.language, 'theme', v_card.theme,
      'status', v_card.review_status::text, 'visibility', v_card.visibility::text
    ) end,
    'order', case when v_order.id is null then null else jsonb_build_object(
      'id', v_order.id, 'number', v_order.order_number, 'status', v_order.status::text, 'plan', v_order.plan_code,
      'amount', v_order.amount_somoni, 'nfc', v_order.nfc_card, 'nfcAmount', v_order.nfc_amount,
      'rejection', v_order.rejection_reason
    ) end,
    'referral', jsonb_build_object('friends', v_friends, 'months', v_months)
  );
end;
$$;
revoke all on function public.start_state() from public;
grant execute on function public.start_state() to authenticated;

-- ---------------------------------------------------------------- pay
-- Wraps the existing payment request: a specialist first gets the directory
-- profile the review needs, then the receipt goes in, then the NFC add-on is
-- written onto the same order. One open application per person.
create or replace function public.submit_start_payment(
  customer_name text, customer_phone text, selected_plan text, payment_sender_name text,
  uploaded_receipt_path text, with_nfc boolean default false, category_id uuid default null
) returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card public.cards%rowtype;
  v_order public.orders%rowtype;
  v_summary text;
begin
  if auth.uid() is null then raise exception 'auth_required'; end if;
  if selected_plan not in ('personal', 'specialist') then raise exception 'Unknown tariff'; end if;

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

  if coalesce(with_nfc, false) and not v_order.nfc_card and v_order.status::text in ('payment_pending', 'payment_review') then
    update public.orders set nfc_card = true, nfc_amount = 45, updated_at = now()
     where id = v_order.id
     returning * into v_order;
  end if;
  return v_order;
end;
$$;
revoke all on function public.submit_start_payment(text,text,text,text,text,boolean,uuid) from public;
grant execute on function public.submit_start_payment(text,text,text,text,text,boolean,uuid) to authenticated;

-- ---------------------------------------------------------------- referral credits
-- Months a person earned for friends are added the moment they hold a live plan:
-- straight away if they already have one, otherwise at their next activation.
create or replace function public.apply_referral_credits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_months integer;
begin
  if new.expires_at is null or new.expires_at <= now() then return new; end if;
  select coalesce(sum(months), 0) into v_months
    from public.referral_rewards where referrer_id = new.profile_id and applied_at is null;
  if v_months > 0 then
    update public.referral_rewards set applied_at = now()
     where referrer_id = new.profile_id and applied_at is null;
    new.expires_at := new.expires_at + make_interval(months => v_months);
    update public.cards set plan_expires_at = new.expires_at
     where owner_id = new.profile_id and plan_expires_at is not null and plan_expires_at < new.expires_at;
  end if;
  return new;
end;
$$;
drop trigger if exists apply_referral_credits on public.subscriptions;
create trigger apply_referral_credits
  before insert or update on public.subscriptions
  for each row execute function public.apply_referral_credits();

-- ---------------------------------------------------------------- when a payment is approved
create or replace function public.on_order_activated()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_referrer uuid;
  v_ref_email text;
  v_ref_name text;
  v_ref_lang text;
  v_friend text;
begin
  if new.status::text <> 'active' or old.status::text = 'active' then return new; end if;

  -- the NFC card goes to production as a paid service order
  if new.nfc_card and not exists (
    select 1 from public.service_orders so
     where so.user_id = new.user_id and so.manager_comment like '%' || new.order_number || '%'
  ) then
    begin
      -- service_orders.total is generated from the parts
      insert into public.service_orders (user_id, customer, items, quantity, extras_total, payment_status, status, manager_comment)
      values (
        new.user_id, coalesce(new.customer_snapshot, '{}'::jsonb),
        jsonb_build_array(jsonb_build_object('title', 'NFC-карта Vizora', 'quantity', 1, 'price', new.nfc_amount)),
        1, new.nfc_amount, 'paid', 'approved',
        'Оплачена вместе с тарифом, заявка ' || new.order_number
      );
    exception when others then
      -- the approval stands; the missing NFC order is left for the admin to see
      insert into public.admin_audit_log (admin_id, action, details)
      values (auth.uid(), 'nfc_service_order_failed',
        jsonb_build_object('orderId', new.id, 'number', new.order_number, 'error', sqlerrm));
    end;
  end if;

  -- the friend who brought this person gets two months
  if new.plan_code in ('personal', 'specialist', 'pro') then
    select referred_by into v_referrer from public.profiles where id = new.user_id;
    if v_referrer is not null and v_referrer <> new.user_id then
      insert into public.referral_rewards (referrer_id, referred_id, order_id)
      values (v_referrer, new.user_id, new.id)
      on conflict (referred_id) do nothing;
      if found then
        -- touching a live plan lets apply_referral_credits add the months now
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
          null; -- a message must never undo the approval
        end;
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists on_order_activated on public.orders;
create trigger on_order_activated
  after update of status on public.orders
  for each row execute function public.on_order_activated();

-- ---------------------------------------------------------------- reminders
-- A card saved through /start but not paid: one letter after a day, one after three.
create or replace function public.queue_activation_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  item record;
  v_kind text;
  v_lang text;
  v_sent integer := 0;
begin
  for item in
    select c.id as card_id, c.owner_id, c.created_at, p.email, p.full_name,
           coalesce(nullif(p.preferred_language, ''), c.language, 'ru') as lang
      from public.cards c
      join public.profiles p on p.id = c.owner_id
     where c.review_status::text = 'draft'
       and c.created_at >= timestamptz '2026-12-16 00:00:00+00'
       and c.created_at <= now() - interval '1 day'
       and c.created_at >= now() - interval '10 days'
       and coalesce(trim(p.email), '') <> ''
       and not exists (
         select 1 from public.orders o
          where o.user_id = c.owner_id and o.status::text in ('payment_pending', 'payment_review', 'active')
       )
  loop
    v_kind := case when item.created_at <= now() - interval '3 days' then 'activation_3d' else 'activation_1d' end;
    insert into public.reminder_log (profile_id, kind, ref) values (item.owner_id, v_kind, item.card_id::text)
      on conflict do nothing;
    if not found then continue; end if;
    v_lang := case when item.lang in ('ru', 'tj', 'en') then item.lang else 'ru' end;
    perform public.queue_transactional_email(
      item.email, 'card_activation_reminder',
      jsonb_build_object(
        'fullName', item.full_name, 'language', v_lang, 'actionUrl', '/start',
        'title', case v_lang
          when 'tj' then 'Визиткаи шумо тайёр аст — танҳо фаъол кардан монд'
          when 'en' then 'Your card is ready — it only needs activating'
          else 'Визитка готова — осталось активировать' end,
        'note', case v_lang
          when 'tj' then 'Шумо дар Vizora визитка сохтед, вале ҳанӯз фаъол накардед. Тарофаро интихоб кунед — Шахсӣ 20 сомонӣ дар як сол ё Мутахассис 50 сомонӣ дар як сол — ва расидро фиристед. Мо дар давоми 3 соат месанҷем.'
          when 'en' then 'You created a card on Vizora but have not activated it yet. Choose a plan — Personal at 20 somoni a year or Specialist at 50 somoni a year — and send the receipt. We review it within 3 hours.'
          else 'Вы создали визитку на Vizora, но ещё не активировали её. Выберите тариф — Личная за 20 сомони в год или Специалист за 50 сомони в год — и отправьте чек. Мы проверим в течение 3 часов.' end
      ),
      case
        when v_kind = 'activation_3d' and v_lang = 'tj' then 'Ёдрас: визиткаи шумо ҳанӯз фаъол нест'
        when v_kind = 'activation_3d' and v_lang = 'en' then 'Reminder: your card is not active yet'
        when v_kind = 'activation_3d' then 'Напоминаем: визитка ещё не активна'
        when v_lang = 'tj' then 'Визиткаи шумо интизори фаъолсозӣ аст'
        when v_lang = 'en' then 'Your card is waiting to be activated'
        else 'Ваша визитка ждёт активации' end
    );
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;
revoke all on function public.queue_activation_reminders() from public;

select cron.unschedule('vizora-activation-reminders')
 where exists (select 1 from cron.job where jobname = 'vizora-activation-reminders');
select cron.schedule('vizora-activation-reminders', '41 * * * *', 'select public.queue_activation_reminders()');

-- Renewal letters now go 14, 3 and 1 days before the plan ends.
create or replace function public.queue_expiring_plan_emails()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare queued integer := 0;
declare item record;
begin
  for item in
    select s.profile_id, s.expires_at, p.email, p.full_name, p.preferred_language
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
        'expiresAt', to_char(item.expires_at, 'DD.MM.YYYY'), 'actionUrl', '/payment'
      )
    );
    queued := queued + 1;
  end loop;
  return queued;
end;
$$;

-- ---------------------------------------------------------------- admin view
-- The payments list carries the NFC add-on and the total to check on the receipt.
create or replace function public.get_admin_unified_commerce_workspace()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare base jsonb;
begin
  if not public.is_platform_admin() then raise exception 'Administrator access required'; end if;
  base := public.get_admin_commerce_workspace();
  return jsonb_set(base, '{payments}', coalesce((
    select jsonb_agg(payment || jsonb_build_object(
      'cardId', c.id, 'cardName', coalesce(c.full_name, ''), 'cardSlug', coalesce(c.slug, ''),
      'cardStatus', coalesce(c.review_status::text, ''),
      'verificationStatus', coalesce(v.status::text, ''),
      'documentPaths', coalesce(v.document_paths, '{}'::text[]),
      'requiresLicense', coalesce(pc.requires_license, false),
      'categoryName', coalesce(pc.name_ru, ''),
      'nfcCard', o.nfc_card,
      'nfcAmount', o.nfc_amount,
      'total', o.amount_somoni + o.nfc_amount
    ) order by (payment->>'createdAt')::timestamptz desc)
    from jsonb_array_elements(coalesce(base->'payments', '[]'::jsonb)) payment
    join public.orders o on o.id = (payment->>'id')::uuid
    left join public.cards c on c.id = o.card_id
    left join lateral (
      select vr.status, vr.document_paths from public.verification_requests vr
       where vr.card_id = c.id order by vr.created_at desc limit 1
    ) v on true
    left join public.profession_categories pc on pc.id = c.profession_category_id
  ), '[]'::jsonb));
end;
$$;
