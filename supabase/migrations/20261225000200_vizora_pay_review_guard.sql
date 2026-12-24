
drop trigger if exists pay_merchants_log on public.pay_merchants;
create trigger pay_merchants_log after insert or update on public.pay_merchants for each row execute function private.pay_track();
drop trigger if exists pay_registers_log on public.pay_registers;
create trigger pay_registers_log after insert or update on public.pay_registers for each row execute function private.pay_track();
drop trigger if exists pay_wallets_log on public.pay_wallets;
create trigger pay_wallets_log after insert or update or delete on public.pay_wallets for each row execute function private.pay_track();
create or replace function private.pay_register_recheck() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if old.status='active' and new.status='active'
  and (old.enable_payment,old.enable_card,old.enable_reviews,old.card_url,old.reviews_url,old.branch_id)
      is distinct from
      (new.enable_payment,new.enable_card,new.enable_reviews,new.card_url,new.reviews_url,new.branch_id)
 then new.status:='pending';end if;
 return new;
end $$;
drop trigger if exists pay_register_recheck on public.pay_registers;
create trigger pay_register_recheck before update on public.pay_registers
for each row execute function private.pay_register_recheck();
-- User can submit registration and keep history but cannot silently activate changes.
