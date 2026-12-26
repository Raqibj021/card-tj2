-- New Year promo: a new personal card costs 5 somoni on every page until 31 December (Dushanbe time).
-- From 1 January the regular price applies again without any change. Renewals keep their own discount.
do $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p
   where p.proname = 'submit_payment_request' and p.pronamespace = 'public'::regnamespace;
  if position('New Year promo' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, '-- the receipt must be uploaded by this account', ''))) = 0 then
    raise exception 'submit_payment_request changed: patch point not found';
  end if;
  d := replace(d, '-- the receipt must be uploaded by this account',
    '-- New Year promo' || chr(10) ||
    '  if selected_plan = ''personal'' and not is_renewal and now() < timestamptz ''2027-01-01 00:00:00+05'' then' || chr(10) ||
    '    expected_amount := 5;' || chr(10) ||
    '  end if;' || chr(10) || chr(10) ||
    '  -- the receipt must be uploaded by this account');
  execute d;
end $$;
