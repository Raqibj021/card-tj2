-- 1. The owner cannot delete a card while its payment is being reviewed.
--    Administrators, rejection and account removal are not affected.
create or replace function public.keep_card_during_payment_review()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and old.owner_id = auth.uid() and not public.is_staff()
     and exists (select 1 from public.orders o
       where o.card_id = old.id and o.status in ('payment_pending','payment_review')) then
    raise exception 'card_in_payment_review';
  end if;
  return old;
end;
$$;
revoke all on function public.keep_card_during_payment_review() from public, anon, authenticated;
drop trigger if exists keep_card_during_payment_review on public.cards;
create trigger keep_card_during_payment_review before delete on public.cards
  for each row execute function public.keep_card_during_payment_review();

-- 2. A paid application that lost its card takes the next card its owner saves.
create or replace function public.relink_paid_order_to_card()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is null then return null; end if;
  update public.orders set card_id = new.id, updated_at = now()
   where user_id = new.owner_id and card_id is null and organization_id is null
     and plan_code in ('personal','specialist','pro')
     and status in ('payment_pending','payment_review');
  if found then
    update public.cards set review_status = 'pending', visibility = 'private', updated_at = now()
     where id = new.id and review_status = 'draft';
  end if;
  return null;
end;
$$;
revoke all on function public.relink_paid_order_to_card() from public, anon, authenticated;
drop trigger if exists relink_paid_order_to_card on public.cards;
create trigger relink_paid_order_to_card after insert on public.cards
  for each row execute function public.relink_paid_order_to_card();
