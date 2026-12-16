-- Admin links Telegram once; new payments then arrive in @vizora_tj_bot with the
-- receipt and «Одобрить / Отклонить» buttons (edge function telegram-bot).
create table if not exists public.admin_telegram (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  chat_id bigint not null unique,
  username text,
  linked_at timestamptz not null default now()
);
alter table public.admin_telegram enable row level security;

create table if not exists public.admin_telegram_codes (
  code text primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '15 minutes'
);
alter table public.admin_telegram_codes enable row level security;

create table if not exists public.bot_setup_codes (
  code text primary key,
  expires_at timestamptz not null default now() + interval '10 minutes'
);
alter table public.bot_setup_codes enable row level security;

create or replace function public.admin_telegram_link()
returns jsonb language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.is_platform_admin() then raise exception 'Administrator access required'; end if;
  delete from public.admin_telegram_codes where profile_id = auth.uid() or expires_at < now();
  c := replace(gen_random_uuid()::text, '-', '');
  insert into public.admin_telegram_codes (code, profile_id) values (c, auth.uid());
  return jsonb_build_object('url', 'https://t.me/vizora_tj_bot?start=admin_' || c,
    'linked', exists (select 1 from public.admin_telegram where profile_id = auth.uid()));
end $$;
revoke execute on function public.admin_telegram_link() from public, anon;
grant execute on function public.admin_telegram_link() to authenticated;

create or replace function public.admin_telegram_status()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.is_platform_admin() then
    coalesce((select jsonb_build_object('linked', true, 'username', username, 'linkedAt', linked_at)
                from public.admin_telegram where profile_id = auth.uid()), '{"linked": false}'::jsonb)
  else '{"linked": false}'::jsonb end;
$$;
grant execute on function public.admin_telegram_status() to authenticated;

create or replace function public.admin_telegram_unlink()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Administrator access required'; end if;
  delete from public.admin_telegram where profile_id = auth.uid();
end $$;
grant execute on function public.admin_telegram_unlink() to authenticated;

create or replace function public.bot_link_admin(p_code text, p_chat bigint, p_username text)
returns boolean language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select profile_id into pid from public.admin_telegram_codes where code = p_code and expires_at > now();
  if pid is null then return false; end if;
  if not exists (select 1 from public.profiles where id = pid and role = 'admin') then return false; end if;
  delete from public.admin_telegram where chat_id = p_chat or profile_id = pid;
  insert into public.admin_telegram (profile_id, chat_id, username) values (pid, p_chat, nullif(p_username, ''));
  delete from public.admin_telegram_codes where code = p_code;
  return true;
end $$;
revoke execute on function public.bot_link_admin(text, bigint, text) from public, anon, authenticated;
grant execute on function public.bot_link_admin(text, bigint, text) to service_role;

create or replace function public.bot_admin_decide(p_chat bigint, p_order uuid, p_action text, p_reason text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare pid uuid; o public.orders;
begin
  select a.profile_id into pid from public.admin_telegram a join public.profiles p on p.id = a.profile_id
   where a.chat_id = p_chat and p.role = 'admin';
  if pid is null then return jsonb_build_object('ok', false, 'message', 'Этот Telegram не подключён к админке Vizora.'); end if;
  select * into o from public.orders where id = p_order;
  if o.id is null then return jsonb_build_object('ok', false, 'message', 'Заявка не найдена.'); end if;
  if o.status::text not in ('payment_pending', 'payment_review') then
    return jsonb_build_object('ok', false, 'already', true, 'status', o.status::text,
      'message', case o.status::text when 'active' then 'Эта оплата уже подтверждена.' when 'rejected' then 'Эта оплата уже отклонена.' else 'Решение по этой заявке уже принято.' end);
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', pid, 'role', 'authenticated')::text, true);
  if p_action = 'approve' then
    perform public.admin_approve_publication(p_order, 'Одобрено в Telegram');
    return jsonb_build_object('ok', true, 'status', 'active', 'message', 'Оплата подтверждена, визитка опубликована.');
  elsif p_action = 'reject' then
    if length(trim(coalesce(p_reason, ''))) < 3 then return jsonb_build_object('ok', false, 'message', 'Нужна причина.'); end if;
    perform public.admin_reject_payment(p_order, trim(p_reason));
    return jsonb_build_object('ok', true, 'status', 'rejected', 'message', 'Оплата отклонена. Причина отправлена клиенту.');
  end if;
  return jsonb_build_object('ok', false, 'message', 'Неизвестное действие.');
exception when others then
  return jsonb_build_object('ok', false, 'message', sqlerrm);
end $$;
revoke execute on function public.bot_admin_decide(bigint, uuid, text, text) from public, anon, authenticated;
grant execute on function public.bot_admin_decide(bigint, uuid, text, text) to service_role;

create or replace function public.bot_use_setup_code(p_code text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.bot_setup_codes where code = p_code and expires_at > now();
  return found;
end $$;
revoke execute on function public.bot_use_setup_code(text) from public, anon, authenticated;
grant execute on function public.bot_use_setup_code(text) to service_role;

-- queue_admin_payment_email: also queues the alert to every linked admin Telegram
-- (see the applied version in the database; same as 070 plus the loop over admin_telegram).
