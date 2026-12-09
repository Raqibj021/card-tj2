-- Two housekeeping changes, applied together.
--
-- 1. The free wizard now puts the applicant's photo in the card-assets bucket
--    and keeps only its address in the request. A row with base64 inside is
--    some twenty times heavier, and the free plan counts the database, not the
--    bucket. The inline form still passes for anything already in flight, and
--    only an address inside this project's own public bucket is accepted.
--
-- 2. An account whose address was never confirmed cannot sign in and will
--    never own anything, so after a week it goes. Anyone who confirmed, signed
--    in, owns a card, an organization or a linked request is left alone, and
--    so is everyone who registered before the rule was introduced.

create or replace function public.submit_card_invite(
  p_full_name text, p_profession text, p_city text, p_about text, p_phone text,
  p_whatsapp text, p_telegram text, p_instagram text, p_language text, p_source text,
  p_consent boolean, p_design text default ''::text, p_photo text default ''::text)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_wa text := regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g');
  v_photo text := coalesce(p_photo, '');
  v_id uuid;
begin
  if length(v_phone) = 9 then v_phone := '992' || v_phone; end if;
  if length(v_wa) = 9 then v_wa := '992' || v_wa; end if;
  if v_wa = '' then v_wa := v_phone; end if;
  if v_phone !~ '^992[0-9]{9}$' then raise exception 'bad_phone'; end if;
  if v_wa !~ '^992[0-9]{9}$' then raise exception 'bad_whatsapp'; end if;
  if btrim(coalesce(p_full_name, '')) !~ '[[:alpha:]]{2,}[[:space:]]+[[:alpha:]]{2,}' then raise exception 'bad_name'; end if;
  if not coalesce(p_consent, false) then raise exception 'consent_required'; end if;

  if v_photo <> '' then
    if v_photo ~ '^https://kzyjkvztucihkbhitrvu\.supabase\.co/storage/v1/object/public/card-assets/' then
      if length(v_photo) > 500 then raise exception 'bad_photo'; end if;
    elsif v_photo ~ '^data:image/(jpeg|png|webp);base64,' then
      if length(v_photo) > 400000 then raise exception 'bad_photo'; end if;
    else
      raise exception 'bad_photo';
    end if;
  end if;

  if (select count(*) from public.card_invites
      where phone = v_phone and created_at > now() - interval '1 day') >= 3 then
    raise exception 'too_many_requests';
  end if;

  insert into public.card_invites (
    full_name, profession, city, about, phone, whatsapp, telegram, instagram, language, source, consent, design, photo_data
  ) values (
    btrim(p_full_name), btrim(p_profession), btrim(coalesce(p_city, '')), btrim(coalesce(p_about, '')),
    v_phone, v_wa,
    btrim(coalesce(p_telegram, '')), btrim(coalesce(p_instagram, '')),
    case when p_language in ('ru', 'tj', 'en') then p_language else 'tj' end,
    left(coalesce(p_source, ''), 40),
    true,
    left(regexp_replace(coalesce(p_design, ''), '[^a-z0-9-]', '', 'g'), 40),
    v_photo
  ) returning id into v_id;
  return v_id;
end;
$function$;

create or replace function public.purge_unconfirmed_signups(p_days integer default 7)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  -- Nothing registered before this moment is ever removed by this job: the
  -- accounts that were already there include real people whose confirmation
  -- letter may never have arrived, which is worth looking into, not deleting.
  c_rule_start constant timestamptz := timestamptz '2026-12-09 22:00:00+00';
  v_count integer;
begin
  with removed as (
    delete from auth.users u
     where u.created_at > c_rule_start
       and u.email_confirmed_at is null
       and u.phone_confirmed_at is null
       and u.last_sign_in_at is null
       and u.created_at < now() - make_interval(days => greatest(p_days, 1))
       and not exists (select 1 from public.cards c where c.owner_id = u.id)
       and not exists (select 1 from public.card_invites i where i.claimed_by = u.id)
       and not exists (select 1 from public.organizations o where o.owner_id = u.id)
    returning 1
  )
  select count(*) into v_count from removed;
  return v_count;
end;
$$;

revoke all on function public.purge_unconfirmed_signups(integer) from public, anon, authenticated;

-- Nightly at 04:23 UTC, next to the other housekeeping jobs.
select cron.schedule(
  'purge-unconfirmed-signups',
  '23 4 * * *',
  $cron$select public.purge_unconfirmed_signups(7);$cron$
);
