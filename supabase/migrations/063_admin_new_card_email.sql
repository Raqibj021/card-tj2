-- Email the administrator for each newly created card, including drafts.
-- Existing cards and subsequent edits do not generate creation notifications.
begin;

create or replace function public.queue_admin_new_card_email()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  card_name text := coalesce(nullif(trim(new.full_name), ''), 'Без имени');
  card_status text;
begin
  card_status := case new.review_status::text
    when 'draft' then 'Черновик'
    when 'pending' then 'На проверке'
    when 'approved' then 'Одобрена'
    when 'changes_requested' then 'Нужны изменения'
    when 'rejected' then 'Отклонена'
    when 'suspended' then 'Приостановлена'
    else new.review_status::text end;
  perform public.queue_transactional_email(
    'vizora.platform.tj@gmail.com',
    'admin_new_card',
    jsonb_build_object(
      'language', 'ru',
      'cardId', new.id,
      'title', 'На Vizora создана новая визитка',
      'message', concat_ws(' · ',
        'Имя: ' || card_name,
        case when nullif(trim(new.position), '') is not null then 'Должность: ' || new.position end,
        case when nullif(trim(new.organization_name), '') is not null then 'Организация: ' || new.organization_name end,
        'Статус: ' || card_status,
        'Адрес: vizora.tj/' || new.slug,
        'Создана: ' || to_char(new.created_at at time zone 'Asia/Dushanbe', 'DD.MM.YYYY HH24:MI')
      ),
      'actionUrl', '/admin/cards'
    ),
    'Новая визитка Vizora: ' || card_name
  );
  return new;
end;
$$;

revoke all on function public.queue_admin_new_card_email() from public, anon, authenticated;
drop trigger if exists admin_new_card_email on public.cards;
create trigger admin_new_card_email after insert on public.cards
for each row execute function public.queue_admin_new_card_email();

-- One setup confirmation, without creating a fake user or business card.
do $$
begin
  if not exists (
    select 1 from public.email_outbox
    where recipient = 'vizora.platform.tj@gmail.com'
      and template_key = 'admin_card_notifications_enabled'
      and payload->>'setupVersion' = '063'
  ) then
    perform public.queue_transactional_email(
      'vizora.platform.tj@gmail.com',
      'admin_card_notifications_enabled',
      jsonb_build_object(
        'language', 'ru', 'setupVersion', '063',
        'title', 'Уведомления о новых визитках включены',
        'message', 'На этот адрес будут приходить письма при создании новых визиток на Vizora. Письма отправляются автоматически через существующую почтовую очередь, даже когда кабинет администратора закрыт. Редактирование существующей визитки не вызывает повторное письмо о её создании.',
        'actionUrl', '/admin/cards'
      ),
      'Vizora: уведомления о новых визитках включены'
    );
  end if;
end;
$$;
commit;
