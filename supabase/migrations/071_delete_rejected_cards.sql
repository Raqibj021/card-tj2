-- A card the admin rejects is removed completely: the card row and everything
-- that hangs on it (verification requests, reports, leads, group membership,
-- access log — all ON DELETE CASCADE). Orders and invites keep their own record
-- with card_id set to null (payments are accounting records).
-- Runs at commit, so the rejection notice to the user (with the reason) is
-- written first and still reaches them by e-mail / Telegram.
create or replace function public.delete_rejected_card()
returns trigger language plpgsql security definer set search_path = public as $$
declare c public.cards;
begin
  select * into c from public.cards where id = new.id;
  if not found or c.review_status::text <> 'rejected' then return null; end if;
  delete from public.cards where id = c.id;
  insert into public.admin_audit_log (admin_id, action, details)
  values (auth.uid(), 'card_deleted_after_rejection', jsonb_build_object('cardId', c.id, 'slug', c.slug));
  return null;
end $$;

drop trigger if exists delete_rejected_card on public.cards;
create constraint trigger delete_rejected_card
  after update of review_status on public.cards
  deferrable initially deferred
  for each row when (new.review_status::text = 'rejected' and old.review_status is distinct from new.review_status)
  execute function public.delete_rejected_card();
