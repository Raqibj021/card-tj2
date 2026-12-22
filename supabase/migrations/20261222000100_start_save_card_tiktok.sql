-- TikTok as an optional contact on the start flow. Stored in cards.contacts like instagram.
drop function if exists public.start_save_card(text, text, text, text, text, text, text, text, text, text, text, text, text);

create or replace function public.start_save_card(
  p_full_name text, p_profession text, p_city text, p_about text, p_phone text, p_whatsapp text,
  p_telegram text, p_instagram text, p_language text, p_design text, p_photo text, p_slug text,
  p_ref text default ''::text, p_tiktok text default ''::text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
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
  if v_photo <> '' and v_photo !~ '^https://kzyjkvztucihkbhitrvu\.supabase\.co/storage/v1/object/public/card-assets/' then
    v_photo := '';
  end if;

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
    'instagram', nullif(trim(coalesce(p_instagram, '')), ''),
    'tiktok', nullif(trim(coalesce(p_tiktok, '')), '')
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
      contacts = coalesce(contacts, '{}'::jsonb) - 'telegram' - 'instagram' - 'tiktok' || v_contacts,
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
$function$;
