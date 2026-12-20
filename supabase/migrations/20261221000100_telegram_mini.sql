begin;
create table if not exists public.telegram_mini_accounts (
 telegram_id bigint primary key check (telegram_id>0),
 user_id uuid unique not null references auth.users(id) on delete cascade,
 link_code text,
 link_until timestamptz,
 contact_phone text,
 contact_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.telegram_mini_accounts enable row level security;
revoke all on public.telegram_mini_accounts from public,anon,authenticated;
grant select,insert,update,delete on public.telegram_mini_accounts to service_role;
notify pgrst, 'reload schema';
commit;
