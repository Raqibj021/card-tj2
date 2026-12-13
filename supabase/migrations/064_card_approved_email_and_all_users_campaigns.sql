-- Beautiful email to the card owner after approval + campaigns to all users.
create or replace function public.queue_card_approved_email()
returns trigger language plpgsql security definer set search_path=public as $$
declare person record; card record;
begin
  if new.kind not in ('card_approved','application_approved') then return new; end if;
  select p.email, p.full_name, coalesce(p.preferred_language,'ru') lang into person
    from profiles p where p.id=new.user_id;
  if person.email is null or person.email='' then return new; end if;
  select c.full_name, c.slug into card from cards c
    where c.owner_id=new.user_id and c.review_status='approved'
    order by c.updated_at desc nulls last limit 1;
  perform public.queue_transactional_email(person.email,'card_approved',
    jsonb_build_object('language',person.lang,
      'fullName',coalesce(nullif(trim(card.full_name),''),person.full_name),
      'slug',card.slug,
      'actionUrl',case when card.slug is not null then '/'||card.slug else '/dashboard' end),
    null);
  return new;
exception when others then return new;
end $$;
revoke all on function public.queue_card_approved_email() from public, anon, authenticated;
drop trigger if exists card_approved_email on public.notifications;
create trigger card_approved_email after insert on public.notifications
for each row execute function public.queue_card_approved_email();

alter table public.admin_campaigns drop constraint if exists admin_campaigns_audience_check;
alter table public.admin_campaigns add constraint admin_campaigns_audience_check
  check (audience in ('all','card_owners','marketing','active','organizations'));

create or replace function public.admin_send_campaign(
  campaign_title text,campaign_subject text,campaign_message text,campaign_audience text,campaign_language text
) returns integer language plpgsql security definer set search_path=public as $$
declare person record; total integer:=0; campaign_id uuid;
begin
  if not public.is_platform_admin() then raise exception 'Admin access required'; end if;
  if campaign_audience not in ('all','card_owners','marketing','active','organizations') then raise exception 'Invalid audience'; end if;
  if campaign_language not in ('all','ru','tj','en') then raise exception 'Invalid language'; end if;
  if length(trim(campaign_title))<3 or length(trim(campaign_subject))<3 or length(trim(campaign_message))<10 then raise exception 'Campaign fields are too short'; end if;
  if length(campaign_message)>8000 then raise exception 'Message is too long'; end if;
  insert into admin_campaigns(title,subject,message,audience,language,status,created_by,queued_at)
    values(trim(campaign_title),trim(campaign_subject),trim(campaign_message),campaign_audience,campaign_language,'queued',auth.uid(),now()) returning id into campaign_id;
  for person in
    select distinct on (lower(p.email)) p.id,p.email,p.full_name,coalesce(p.preferred_language,'ru') lang
    from profiles p
    where nullif(p.email,'') is not null
      and (campaign_language='all' or coalesce(p.preferred_language,'ru')=campaign_language)
      and (campaign_audience='all'
        or (campaign_audience='card_owners' and exists(select 1 from cards c where c.owner_id=p.id))
        or (campaign_audience='marketing' and p.marketing_consent is true)
        or (campaign_audience='active' and exists(select 1 from subscriptions s where s.profile_id=p.id and s.expires_at>now()))
        or (campaign_audience='organizations' and exists(select 1 from organizations o where o.owner_id=p.id)))
  loop
    perform public.queue_transactional_email(person.email,'news_campaign',
      jsonb_build_object('fullName',person.full_name,'language',person.lang,'title',trim(campaign_subject),'message',trim(campaign_message),'actionUrl','/'),'Vizora.tj — '||trim(campaign_subject),now());
    total:=total+1;
  end loop;
  update admin_campaigns set recipient_count=total,status=case when total>0 then 'queued' else 'cancelled' end where id=campaign_id;
  insert into admin_audit_log(admin_id,action,details) values(auth.uid(),'campaign_queued',
    jsonb_build_object('campaignId',campaign_id,'title',trim(campaign_title),'audience',campaign_audience,'recipients',total));
  return total;
end $$;
revoke all on function public.admin_send_campaign(text,text,text,text,text) from public,anon;
grant execute on function public.admin_send_campaign(text,text,text,text,text) to authenticated;
