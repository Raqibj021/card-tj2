-- The free card wizard now creates the personal account together with the card
-- request. An invite made by a signed-in person is linked to that account, and
-- approval hands the card straight to its owner — no separate claim link, and
-- no risk of expire_unclaimed_card_invites deleting a card nobody claimed.

-- Claim an invite on behalf of a known profile. Mirrors claim_card_invite,
-- which can only ever act for auth.uid().
create or replace function public.grant_card_invite(p_invite uuid, p_profile uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_invite public.card_invites%rowtype;
  v_has_promo boolean;
  v_limit integer;
  v_expiry timestamptz := now() + interval '1 year';
begin
  if p_profile is null then return; end if;
  select * into v_invite from public.card_invites where id = p_invite for update;
  if not found or v_invite.card_id is null then return; end if;
  if v_invite.status = 'claimed' and v_invite.claimed_by = p_profile then return; end if;

  update public.cards
     set owner_id = p_profile, pending_claim = false, directory_hidden = false, updated_at = now()
   where id = v_invite.card_id;

  -- The launch offer follows the same rule as the claim link.
  v_has_promo := exists (select 1 from public.launch_promo_claims where profile_id = p_profile);
  if not v_has_promo then
    select promotion_limit into v_limit
      from public.platform_settings where id = true and launch_status = 'live';
    if v_limit is not null
       and not exists (select 1 from public.organizations where owner_id = p_profile)
       and (select count(*) from public.launch_promo_claims) < v_limit then
      insert into public.launch_promo_claims(profile_id) values (p_profile);
      insert into public.subscriptions(profile_id, plan_code, source, starts_at, expires_at)
      values (p_profile, 'personal', 'launch_promo', now(), v_expiry)
      on conflict (profile_id) do update set
        plan_code = 'personal', source = 'launch_promo', starts_at = now(), expires_at = v_expiry;
      v_has_promo := true;
    end if;
  end if;

  if not v_has_promo then
    update public.cards
       set review_status = 'draft', visibility = 'private', updated_at = now()
     where id = v_invite.card_id;
  end if;

  update public.card_invites
     set status = 'claimed', claimed_by = p_profile, claimed_at = now(),
         needs_payment = not v_has_promo, updated_at = now()
   where id = v_invite.id;
end;
$$;

revoke all on function public.grant_card_invite(uuid, uuid) from public, anon, authenticated;

-- Called by the free wizard right after the account is confirmed.
create or replace function public.link_card_invite(p_invite uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_invite public.card_invites%rowtype;
begin
  if auth.uid() is null then raise exception 'auth_required'; end if;
  select * into v_invite from public.card_invites where id = p_invite for update;
  if not found then return; end if;
  -- Only a request that has not been approved yet can be linked: once a card
  -- exists, ownership passes through the claim token alone.
  if v_invite.status <> 'new' or v_invite.claimed_by is not null then return; end if;

  update public.card_invites
     set claimed_by = auth.uid(), updated_at = now()
   where id = p_invite;
end;
$$;

revoke all on function public.link_card_invite(uuid) from public;
grant execute on function public.link_card_invite(uuid) to authenticated;

-- Approval gives the card to the account that was created with the request.
create or replace function public.admin_approve_card_invite(p_invite_id uuid, p_slug text, p_category uuid default null)
returns table(card_id uuid, slug text, claim_token text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_invite public.card_invites%rowtype;
  v_slug text := lower(regexp_replace(coalesce(p_slug, ''), '[^a-z0-9-]', '', 'g'));
  v_try text;
  v_n int := 1;
  v_card uuid;
begin
  if not public.is_platform_admin() then raise exception 'forbidden'; end if;

  select * into v_invite from public.card_invites where id = p_invite_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_invite.status not in ('new', 'rejected') and v_invite.card_id is not null then raise exception 'already_processed'; end if;

  if v_slug = '' then v_slug := 'card'; end if;
  v_try := v_slug;
  while exists (select 1 from public.cards c where c.slug = v_try) loop
    v_n := v_n + 1;
    v_try := v_slug || '-' || v_n;
  end loop;

  insert into public.cards (
    owner_id, slug, full_name, position, organization_name, description, contacts, address,
    language, template, theme, visibility, review_status, published_at,
    specialist_title, specialist_city, specialist_summary, profession_category_id, pending_claim, directory_hidden
  ) values (
    auth.uid(), v_try, v_invite.full_name, v_invite.profession,
    case v_invite.language when 'ru' then 'Частный специалист' when 'en' then 'Independent specialist' else 'Мутахассиси хусусӣ' end,
    v_invite.about,
    jsonb_build_object('phone', '+' || v_invite.phone, 'whatsapp', '+' || v_invite.whatsapp, 'telegram', v_invite.telegram, 'instagram', v_invite.instagram),
    v_invite.city, v_invite.language, 'executive', public.card_invite_theme(v_invite.design), 'public', 'approved', now(),
    v_invite.profession, v_invite.city,
    coalesce(nullif(btrim(v_invite.about), ''), v_invite.profession || case when v_invite.city <> '' then ' · ' || v_invite.city else '' end),
    p_category, true, true
  ) returning id into v_card;

  update public.card_invites set status = 'approved', card_id = v_card, updated_at = now() where id = p_invite_id;

  if v_invite.claimed_by is not null then
    perform public.grant_card_invite(p_invite_id, v_invite.claimed_by);
  end if;

  return query select v_card, v_try, v_invite.claim_token;
end;
$$;

revoke all on function public.admin_approve_card_invite(uuid, text, uuid) from public;
grant execute on function public.admin_approve_card_invite(uuid, text, uuid) to authenticated;
