-- One letter per paid application: the payment letter replaces any other
-- letter the same action queued for an administrator (card review, specialist application).
create or replace function public.admin_recipient_emails()
returns setof text language sql stable security definer set search_path = public as $$
  select 'vizora.platform.tj@gmail.com'
  union
  select lower(coalesce(nullif(trim(u.email),''), nullif(trim(p.email),'')))
    from public.profiles p join auth.users u on u.id = p.id
   where p.role::text in ('admin','owner','super_admin');
$$;
revoke all on function public.admin_recipient_emails() from public, anon, authenticated;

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
  delete from public.email_outbox where created_at = now() and status = 'queued'
    and template_key in ('admin_mirror','user_notification')
    and recipient in (select public.admin_recipient_emails());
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
exception when others then return null;
end $$;

create or replace function public.queue_notification_delivery()
returns trigger language plpgsql security definer set search_path = public as $$
declare n public.notifications; addr text; lang text; paid boolean;
begin
  select * into n from public.notifications where id = new.id;
  if not found then return null; end if;
  if n.kind like '%\_failed' then return null; end if;
  paid := exists (select 1 from public.email_outbox where created_at = now() and template_key = 'admin_new_payment');

  if n.kind like 'admin\_%' then
    if paid or exists (select 1 from public.email_outbox where recipient = 'vizora.platform.tj@gmail.com'
               and created_at = now() and template_key = 'admin_mirror') then
      return null;
    end if;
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
  if paid and addr in (select public.admin_recipient_emails()) then return null; end if;
  if exists (select 1 from public.email_outbox where recipient = addr and created_at = now()) then
    return null;
  end if;
  perform public.queue_transactional_email(addr,'user_notification',
    jsonb_build_object('language',lang,'title',coalesce(n.title,'Vizora'),'note',coalesce(n.body,''),
      'actionUrl',coalesce(nullif(n.action_url,''),'/dashboard')),
    coalesce(n.title,'Vizora') || ' — Vizora.tj');
  return null;
exception when others then return null;
end $$;
