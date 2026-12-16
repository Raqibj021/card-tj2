-- Admin alerts only for people who paid.
-- A /start visitor gets a draft card right after the code step; until the
-- receipt is sent nothing should reach the admin mail or the admin badge.

-- 1) "New card" mail: skip drafts. Cards created ready (pending/approved) still mail.
create or replace function public.queue_admin_new_card_email()
returns trigger language plpgsql security definer set search_path = public as $$
declare card_name text := coalesce(nullif(trim(new.full_name), ''), 'Без имени'); card_status text;
begin
  if new.review_status::text = 'draft' then
    return new; -- unpaid draft: the payment mail below covers it once the receipt arrives
  end if;
  card_status := case new.review_status::text when 'pending' then 'На проверке' when 'approved' then 'Одобрена'
    when 'changes_requested' then 'Нужны изменения' when 'rejected' then 'Отклонена' when 'suspended' then 'Приостановлена'
    else new.review_status::text end;
  perform public.queue_transactional_email('vizora.platform.tj@gmail.com','admin_new_card',
    jsonb_build_object('language','ru','cardId',new.id,'title','На Vizora создана новая визитка',
      'message',concat_ws(' · ','Имя: ' || card_name,
        case when nullif(trim(new.position),'') is not null then 'Должность: ' || new.position end,
        case when nullif(trim(new.organization_name),'') is not null then 'Организация: ' || new.organization_name end,
        'Статус: ' || card_status,'Адрес: vizora.tj/' || new.slug,
        'Создана: ' || to_char(new.created_at at time zone 'Asia/Dushanbe','DD.MM.YYYY HH24:MI')),
      'actionUrl','/admin/cards'),
    'Новая визитка Vizora: ' || card_name);
  return new;
exception when others then return new;
end $$;

-- 2) Receipt sent → one mail to the admin with the card, plan and total.
-- Deferred to commit so the NFC choice (set right after the insert) is included.
create or replace function public.queue_admin_payment_email()
returns trigger language plpgsql security definer set search_path = public as $$
declare o public.orders; c public.cards; who text; plan text; total numeric;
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
  -- the card of this payment may already have queued "card waiting for review": this letter replaces it
  delete from public.email_outbox where recipient = 'vizora.platform.tj@gmail.com' and created_at = now()
    and template_key = 'admin_mirror' and status = 'queued';
  perform public.queue_transactional_email('vizora.platform.tj@gmail.com','admin_new_payment',
    jsonb_build_object('language','ru','orderId',o.id,
      'title','Новая оплата на проверку',
      'message',concat_ws(' · ',
        'Клиент: ' || who,
        'Тариф: ' || plan || ' ' || coalesce(o.amount_somoni,0)::text || ' с.',
        case when coalesce(o.nfc_card,false) then 'NFC-карта: ' || coalesce(o.nfc_amount,0)::text || ' с.' end,
        'Итого: ' || total::text || ' сомони',
        case when nullif(trim(o.payer_name),'') is not null then 'Отправитель: ' || o.payer_name end,
        case when c.slug is not null then 'Визитка: vizora.tj/' || c.slug end,
        'Заявка: ' || coalesce(o.order_number, o.id::text),
        'Время: ' || to_char(o.created_at at time zone 'Asia/Dushanbe','DD.MM.YYYY HH24:MI')),
      'actionUrl','/admin/payments'),
    'Vizora: новая оплата ' || total::text || ' с. — ' || who);
  return null;
exception when others then return null; -- a mail problem must never block a payment
end $$;

drop trigger if exists admin_new_payment_email on public.orders;
create constraint trigger admin_new_payment_email
  after insert on public.orders
  deferrable initially deferred
  for each row when (new.status::text = 'payment_review')
  execute function public.queue_admin_payment_email();

-- 3) Admin badge for "Визитки": unpaid drafts no longer count as new.
create or replace function public.get_admin_nav_counts()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  accounts_count int; cards_count int; moderation_count int; payments_count int; services_count int; support_count int; invites_count int;
  seen_cards timestamptz;
begin
  if not public.is_platform_admin() then raise exception 'Administrator access required'; end if;
  select seen_at into seen_cards from public.admin_nav_seen where profile_id = auth.uid() and section = 'cards';
  seen_cards := coalesce(seen_cards, now() - interval '3 days');
  select count(*) into accounts_count from public.organizations where review_status in ('pending','changes_requested');
  select count(*) into cards_count from public.cards
    where review_status = 'pending'
       or (created_at > seen_cards and owner_id <> auth.uid() and review_status::text <> 'draft');
  select (select count(*) from public.verification_requests where status in ('pending','changes_requested'))+
    (select count(*) from public.reports where status in ('new','reviewing')) into moderation_count;
  select (select count(*) from public.orders where status in ('payment_pending','payment_review'))+
    (select count(*) from public.contracts where status='submitted') into payments_count;
  select count(*) into services_count from public.service_orders where admin_seen_at is null and archived_at is null;
  select count(*) into support_count from public.support_tickets where status in ('new','open','in_progress');
  select count(*) into invites_count from public.card_invites where status = 'new';
  return jsonb_build_object(
    'accounts',accounts_count,'cards',cards_count,'moderation',moderation_count,
    'payments',payments_count,'services',services_count,'support',support_count,'invites',invites_count,
    'total',accounts_count+cards_count+moderation_count+payments_count+services_count+support_count+invites_count);
end $$;

-- 4) Notifications go to the person they are about, not to the admin mailbox.
-- Before: every notification of every user was mirrored to vizora.platform.tj@gmail.com,
-- so approving or rejecting something mailed the admin about his own action.
-- Now:
--   * admin_* notifications (work for the admin, e.g. a card waiting for review) → admin mailbox;
--   * every other notification → the user's own e-mail (a Telegram-only account has a
--     tg<id>@telegram.vizora.tj address; the outbox worker delivers those through the bot);
--   * if the same action already queued its own letter to that user (card approved,
--     payment confirmed, support reply…), nothing extra is sent.
-- Runs at commit, so letters queued later in the same action are seen.
create or replace function public.queue_notification_delivery()
returns trigger language plpgsql security definer set search_path = public as $$
declare n public.notifications; who text; addr text; lang text;
begin
  select * into n from public.notifications where id = new.id;
  if not found then return null; end if;
  if n.kind like '%\_failed' then return null; end if;          -- internal error logs

  if n.kind like 'admin\_%' then
    -- one letter per action: the payment letter already covers a paid card
    if exists (select 1 from public.email_outbox where recipient = 'vizora.platform.tj@gmail.com'
               and created_at = now() and template_key in ('admin_new_payment','admin_mirror')) then
      return null;
    end if;
    select coalesce(nullif(trim(p.full_name),''), u.email, 'пользователь') into who
      from auth.users u left join public.profiles p on p.id = u.id where u.id = n.user_id;
    perform public.queue_transactional_email('vizora.platform.tj@gmail.com','admin_mirror',
      jsonb_build_object('language','ru','title',coalesce(n.title,'Уведомление Vizora'),
        'message',concat_ws(' · ',n.body,'Время: '||to_char(n.created_at at time zone 'Asia/Dushanbe','DD.MM.YYYY HH24:MI')),
        'actionUrl',coalesce(n.action_url,'/admin')),
      'Vizora: '||coalesce(n.title,'уведомление'));
    return null;
  end if;

  select lower(coalesce(nullif(trim(u.email),''), nullif(trim(p.email),''))), coalesce(p.preferred_language,'ru')
    into addr, lang
    from auth.users u left join public.profiles p on p.id = u.id where u.id = n.user_id;
  if addr is null then return null; end if;
  -- this action already wrote to the user (dedicated letter or an earlier notification)
  if exists (select 1 from public.email_outbox where recipient = addr and created_at = now()) then
    return null;
  end if;
  perform public.queue_transactional_email(addr,'user_notification',
    jsonb_build_object('language',lang,'title',coalesce(n.title,'Vizora'),'note',coalesce(n.body,''),
      'actionUrl',coalesce(nullif(n.action_url,''),'/dashboard')),
    coalesce(n.title,'Vizora') || ' — Vizora.tj');
  return null;
exception when others then return null; -- never block the action that made the notification
end $$;

drop trigger if exists admin_notification_mirror_email on public.notifications;
drop trigger if exists notification_delivery_email on public.notifications;
create constraint trigger notification_delivery_email
  after insert on public.notifications
  deferrable initially deferred
  for each row execute function public.queue_notification_delivery();
