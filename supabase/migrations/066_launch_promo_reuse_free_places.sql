-- Launch promo places are numbered 1..50 (launch_promo_claims_id_check).
-- The id came from an identity sequence, so once a claim row was removed
-- (a deleted account) the sequence ran past 50 while a place was still free,
-- and the 50th approval failed on the check constraint.
-- Each new claim now takes the lowest free place number instead.

create or replace function public.launch_promo_claims_pick_place()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_place bigint;
begin
  -- one claim at a time, so two approvals never pick the same number
  perform pg_advisory_xact_lock(hashtext('launch_promo_claims_place'));

  select x into v_place
    from generate_series(1, 50) as x
   where not exists (select 1 from public.launch_promo_claims c where c.id = x)
   order by x
   limit 1;

  -- no free place: keep the sequence value and let the check constraint refuse it
  if v_place is not null then
    new.id := v_place;
  end if;
  return new;
end;
$$;

drop trigger if exists launch_promo_claims_pick_place on public.launch_promo_claims;
create trigger launch_promo_claims_pick_place
  before insert on public.launch_promo_claims
  for each row execute function public.launch_promo_claims_pick_place();
