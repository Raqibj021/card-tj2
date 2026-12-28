-- Anonymous session-level conversion events; authenticated drafts are separate.
create table public.pay_funnel_events (
 session_id uuid not null, step text not null check(step in ('visit','started','product','banks','contact','account','pay')),
 source text not null default 'direct', order_id uuid references public.pay_orders(id) on delete set null,
 created_at timestamptz not null default now(), primary key(session_id,step)
);
create index pay_funnel_events_created_idx on public.pay_funnel_events(created_at);
alter table public.pay_funnel_events enable row level security;
revoke all on public.pay_funnel_events from anon, authenticated, public;

create table public.pay_checkout_drafts (
 id uuid primary key, owner_id uuid not null references auth.users(id) on delete cascade,
 payload jsonb not null default '{}'::jsonb, language text not null default 'ru' check(language in ('ru','tj','en')),
 consent boolean not null default false, order_id uuid references public.pay_orders(id) on delete cascade,
 updated_at timestamptz not null default now(), reminders_sent integer not null default 0 check(reminders_sent between 0 and 3),
 last_reminder_at timestamptz
);
create index pay_checkout_drafts_owner_idx on public.pay_checkout_drafts(owner_id,updated_at desc);
create index pay_checkout_drafts_due_idx on public.pay_checkout_drafts(updated_at) where consent and reminders_sent<3;
create unique index pay_checkout_drafts_order_idx on public.pay_checkout_drafts(order_id) where order_id is not null;
alter table public.pay_checkout_drafts enable row level security;
revoke all on public.pay_checkout_drafts from anon, authenticated, public;

create or replace function public.track_pay_step(p_session uuid,p_step text,p_source text default 'direct',p_order uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_source text:=case when coalesce(p_source,'') ~ '^[A-Za-z0-9_.-]{1,40}$' then lower(p_source) else 'direct' end;
begin
 if p_session is null or p_step not in ('visit','started','product','banks','contact','account','pay') then return; end if;
 if p_step='account' and auth.uid() is null then return; end if;
 if p_step='pay' and (auth.uid() is null or p_order is null or not exists(select 1 from public.pay_orders where id=p_order and owner_id=auth.uid() and kind<>'bank')) then return; end if;
 insert into public.pay_funnel_events(session_id,step,source) values(p_session,'visit',v_source) on conflict do nothing;
 if p_step<>'visit' then
 insert into public.pay_funnel_events(session_id,step,source,order_id) values(p_session,p_step,v_source,case when p_step='pay' then p_order end) on conflict do nothing;
 end if;
end $$;
revoke all on function public.track_pay_step(uuid,text,text,uuid) from public;
grant execute on function public.track_pay_step(uuid,text,text,uuid) to anon,authenticated;

create or replace function public.get_pay_funnel(p_days integer default 7)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; src jsonb;
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 with cohort as (select session_id from public.pay_funnel_events where step='visit' and created_at>=now()-make_interval(days=>greatest(1,least(coalesce(p_days,7),90)))),
 counts as (select e.step,count(*) as n from public.pay_funnel_events e join cohort c using(session_id) group by e.step
 union all select 'receipt',count(*) from public.pay_funnel_events e join cohort c using(session_id) join public.pay_orders o on o.id=e.order_id where e.step='pay' and (o.receipt_submitted_at is not null or o.payment_status in ('review','paid','rejected'))
 union all select 'active',count(*) from public.pay_funnel_events e join cohort c using(session_id) join public.pay_orders o on o.id=e.order_id where e.step='pay' and o.payment_status='paid')
 select jsonb_object_agg(step,n) into result from counts;
 select coalesce(jsonb_agg(q),'[]'::jsonb) into src from (select source,count(*) as n from public.pay_funnel_events where step='visit' and created_at>=now()-make_interval(days=>greatest(1,least(coalesce(p_days,7),90))) group by source order by count(*) desc limit 10) q;
 return jsonb_build_object('counts',coalesce(result,'{}'::jsonb),'sources',src);
end $$;
revoke all on function public.get_pay_funnel(integer) from public,anon;
grant execute on function public.get_pay_funnel(integer) to authenticated;

create or replace function public.get_pay_draft()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v jsonb;
begin
 if auth.uid() is null then raise exception 'Not authorized'; end if;
 select jsonb_build_object('id',id,'payload',payload,'consent',consent) into v from public.pay_checkout_drafts
 where owner_id=auth.uid() and order_id is null and updated_at>now()-interval '30 days' order by updated_at desc limit 1;
 return v;
end $$;
revoke all on function public.get_pay_draft() from public,anon;
grant execute on function public.get_pay_draft() to authenticated;

create or replace function private.cancel_pay_reminder(p_draft uuid)
returns void language sql security definer set search_path='' as $$
 update public.email_outbox set status='cancelled',locked_at=null,last_error='Pay checkout resumed or reminders stopped'
 where template_key='pay_checkout_reminder' and payload->>'draftId'=p_draft::text and status in ('queued','failed');
$$;
revoke all on function private.cancel_pay_reminder(uuid) from public,anon,authenticated;

create or replace function public.save_pay_draft(p_id uuid,p_payload jsonb,p_consent boolean,p_language text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or p_id is null then raise exception 'Not authorized'; end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>12000 then raise exception 'Invalid draft'; end if;
 if exists(select 1 from jsonb_object_keys(p_payload) k where k not in ('business','merchantId','items','banks','wallets','contact','address','notes')) then raise exception 'Invalid draft fields'; end if;
 insert into public.pay_checkout_drafts(id,owner_id,payload,consent,language) values(p_id,uid,p_payload,coalesce(p_consent,false),case when p_language in ('ru','tj','en') then p_language else 'ru' end)
 on conflict(id) do update set payload=excluded.payload,consent=excluded.consent,language=excluded.language,updated_at=now()
 where pay_checkout_drafts.owner_id=uid and pay_checkout_drafts.order_id is null;
 if found then perform private.cancel_pay_reminder(p_id); end if;
end $$;
revoke all on function public.save_pay_draft(uuid,jsonb,boolean,text) from public,anon;
grant execute on function public.save_pay_draft(uuid,jsonb,boolean,text) to authenticated;

create or replace function public.complete_pay_draft(p_id uuid,p_order uuid,p_consent boolean,p_language text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or p_id is null or not exists(select 1 from public.pay_orders where id=p_order and owner_id=uid and kind<>'bank') then raise exception 'Not authorized'; end if;
 insert into public.pay_checkout_drafts(id,owner_id,payload,consent,language,order_id) values(p_id,uid,'{}',coalesce(p_consent,false),case when p_language in ('ru','tj','en') then p_language else 'ru' end,p_order)
 on conflict(id) do update set payload='{}',consent=excluded.consent,language=excluded.language,order_id=excluded.order_id,updated_at=now(),reminders_sent=0,last_reminder_at=null
 where pay_checkout_drafts.owner_id=uid and pay_checkout_drafts.order_id is null;
 if found then perform private.cancel_pay_reminder(p_id); end if;
end $$;
revoke all on function public.complete_pay_draft(uuid,uuid,boolean,text) from public,anon;
grant execute on function public.complete_pay_draft(uuid,uuid,boolean,text) to authenticated;

create or replace function public.stop_pay_reminders()
returns void language plpgsql security definer set search_path='' as $$
declare d record;
begin
 if auth.uid() is null then raise exception 'Not authorized'; end if;
 for d in update public.pay_checkout_drafts set consent=false where owner_id=auth.uid() and consent returning id loop
 perform private.cancel_pay_reminder(d.id);
 end loop;
end $$;
revoke all on function public.stop_pay_reminders() from public,anon;
grant execute on function public.stop_pay_reminders() to authenticated;

create or replace function public.get_pay_draft_leads()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v jsonb;
begin
 if auth.uid() is null or not public.is_platform_admin() then raise exception 'Not authorized'; end if;
 select coalesce(jsonb_agg(q),'[]'::jsonb) into v from (
 select d.id,d.owner_id,left(coalesce(d.payload->>'business',m.name,''),100) as business,d.order_id,d.updated_at,d.consent,d.reminders_sent
 from public.pay_checkout_drafts d left join public.pay_orders o on o.id=d.order_id left join public.pay_merchants m on m.id=o.merchant_id
 where d.updated_at>now()-interval '30 days'
 and ((d.order_id is null and not exists(select 1 from public.pay_orders x where x.owner_id=d.owner_id and x.kind<>'bank' and x.created_at>d.updated_at)) or (o.status='new' and o.payment_status='awaiting' and o.receipt_path is null))
 order by d.updated_at desc limit 200) q;
 return v;
end $$;
revoke all on function public.get_pay_draft_leads() from public,anon;
grant execute on function public.get_pay_draft_leads() to authenticated;

create or replace function private.pay_stop_reminders_on_order() returns trigger
language plpgsql security definer set search_path='' as $$
declare d record;
begin
 if new.status<>'new' or new.payment_status<>'awaiting' or new.receipt_path is not null then
  for d in update public.pay_checkout_drafts set consent=false where order_id=new.id and consent returning id loop
   perform private.cancel_pay_reminder(d.id);
  end loop;
 end if;
 return new;
end $$;
create trigger pay_stop_reminders_on_order after update of status,payment_status,receipt_path on public.pay_orders for each row execute function private.pay_stop_reminders_on_order();

-- Opt-in only, verified auth contact, one/24/72 hour schedule, at most 3 per draft.
-- Uses the existing delivery worker, which routes verified Telegram-login mailboxes to the bot.
create or replace function private.queue_pay_reminders()
returns integer language plpgsql security definer set search_path='' as $$
declare d record; n int:=0; v_title text; v_body text; v_url text;
begin
 for d in
  select p.*,u.email as recipient from public.pay_checkout_drafts p join auth.users u on u.id=p.owner_id
  left join public.pay_orders o on o.id=p.order_id
  where p.consent and p.reminders_sent<3 and u.email_confirmed_at is not null and nullif(u.email,'') is not null
   and p.updated_at>now()-interval '7 days'
   and ((p.order_id is null and not exists(select 1 from public.pay_orders x where x.owner_id=p.owner_id and x.kind<>'bank' and x.created_at>p.updated_at)) or (o.status='new' and o.payment_status='awaiting' and o.receipt_path is null and o.price_tjs is not null))
   and p.updated_at<=now()-case p.reminders_sent when 0 then interval '1 hour' when 1 then interval '24 hours' else interval '72 hours' end
   and (p.last_reminder_at is null or p.last_reminder_at<=now()-interval '20 hours')
   and not exists(select 1 from public.pay_checkout_drafts x where x.owner_id=p.owner_id and x.last_reminder_at>now()-interval '20 hours')
  order by p.updated_at desc limit 50 for update of p skip locked
 loop
  -- recheck per account after each queued item in this transaction
  if exists(select 1 from public.pay_checkout_drafts x where x.owner_id=d.owner_id and x.last_reminder_at>now()-interval '20 hours') then continue; end if;
  v_title:=case d.language when 'tj' then 'Фармоиши Vizora Pay-и худро идома диҳед' when 'en' then 'Continue your Vizora Pay order' else 'Продолжите заказ Vizora Pay' end;
  v_body:=case d.language when 'tj' then 'Шумо фармоиши лавҳаи NFC-ро оғоз кардед. Маълумот ҳифз шудааст. Барои идома додан пайвандро кушоед. Агар дигар ёдрасӣ нахоҳед, онро дар бахши «Дархостҳои ман» хомӯш кунед.' when 'en' then 'You started ordering an NFC sign. Your details are saved. Open the link to continue. You can turn reminders off in My orders.' else 'Вы начали заказ NFC-таблички. Ваши данные сохранены. Откройте ссылку, чтобы продолжить. Напоминания можно отключить в разделе «Мои заявки».' end;
  v_url:=case when d.order_id is null then '/pay/order?resume=1' else '/pay/orders?order='||d.order_id::text end;
  perform public.queue_transactional_email(d.recipient,'pay_checkout_reminder',jsonb_build_object('language',d.language,'title',v_title,'message',v_body,'actionUrl',v_url,'draftId',d.id::text),v_title,now());
  update public.pay_checkout_drafts set reminders_sent=reminders_sent+1,last_reminder_at=now() where id=d.id;
  n:=n+1;
 end loop;
 -- Expired drafts contain private details; retain only recent drafts and anonymous statistics.
 delete from public.pay_checkout_drafts where updated_at<now()-interval '30 days';
 delete from public.pay_funnel_events where created_at<now()-interval '180 days';
 return n;
end $$;
revoke all on function private.queue_pay_reminders() from public,anon,authenticated;
select cron.schedule('vizora-pay-reminders','*/15 * * * *','select private.queue_pay_reminders()');
