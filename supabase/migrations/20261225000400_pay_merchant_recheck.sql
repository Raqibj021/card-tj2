create or replace function private.pay_merchant_recheck() returns trigger
language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if old.status='active' and new.status='active' and old.name is distinct from new.name then
  new.status:='pending';
 end if;
 return new;
end $$;
drop trigger if exists pay_merchant_recheck on public.pay_merchants;
create trigger pay_merchant_recheck before update on public.pay_merchants
for each row execute function private.pay_merchant_recheck();