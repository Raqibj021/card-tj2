-- Weekly owner report: every Monday each owner whose card was opened in the last 7 days
-- gets a short summary (views, saved contacts, calls/messages) by email or Telegram.
create or replace function public.queue_weekly_card_reports()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare queued integer := 0;
declare item record;
begin
  for item in
    with stats as (
      select c.owner_id,
             count(*) filter (where e.kind = 'view') as views,
             count(*) filter (where e.kind = 'save') as saves,
             count(*) filter (where e.kind in ('call','whatsapp','telegram')) as contacts,
             (array_agg(c.slug order by c.views desc nulls last))[1] as slug
        from public.card_events e
        join public.cards c on c.id = e.card_id
       where e.created_at > now() - interval '7 days'
         and c.review_status = 'approved'
       group by c.owner_id
    )
    select s.*, p.email, p.full_name, p.preferred_language
      from stats s join public.profiles p on p.id = s.owner_id
     where s.views > 0 and coalesce(p.email, '') <> ''
       and not exists (
         select 1 from public.email_outbox o
          where o.recipient = lower(trim(p.email)) and o.template_key = 'weekly_report'
            and o.created_at > now() - interval '6 days')
  loop
    perform public.queue_transactional_email(
      item.email, 'weekly_report',
      jsonb_build_object(
        'fullName', item.full_name, 'language', item.preferred_language,
        'views', item.views, 'saves', item.saves, 'contacts', item.contacts,
        'slug', item.slug, 'actionUrl', '/dashboard'));
    queued := queued + 1;
  end loop;
  return queued;
end;
$$;

revoke all on function public.queue_weekly_card_reports() from public, anon, authenticated;

-- Monday 05:13 UTC = 10:13 in Dushanbe
select cron.unschedule('vizora-weekly-card-report') where exists (select 1 from cron.job where jobname = 'vizora-weekly-card-report');
select cron.schedule('vizora-weekly-card-report', '13 5 * * 1', 'select public.queue_weekly_card_reports()');
