-- Files of deleted cards: queue them and remove them through the Storage API
-- (direct deletes from storage.objects are blocked and would leave the files behind).
create table if not exists public.storage_cleanup_queue (
  bucket text not null,
  path text not null,
  queued_at timestamptz not null default now(),
  attempts int not null default 0,
  last_error text,
  primary key (bucket, path)
);
alter table public.storage_cleanup_queue enable row level security;

create or replace function public.queue_deleted_card_files()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare item text;
begin
  for item in
    select distinct m[1] from regexp_matches(old::text, '/storage/v1/object/public/card-assets/([^"?\s\\,(){}]+)', 'g') as m
  loop
    -- keep a file that another card, organization or profile still shows
    if exists (select 1 from public.cards c where c.id <> old.id and position(item in c::text) > 0)
       or exists (select 1 from public.organizations o where position(item in o::text) > 0)
       or exists (select 1 from public.profiles p where position(item in p::text) > 0) then
      continue;
    end if;
    insert into public.storage_cleanup_queue(bucket, path) values ('card-assets', item) on conflict do nothing;
  end loop;
  return old;
end;
$$;

drop trigger if exists cards_queue_file_cleanup on public.cards;
create trigger cards_queue_file_cleanup after delete on public.cards
  for each row execute function public.queue_deleted_card_files();

create or replace function public.run_storage_cleanup()
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not exists (select 1 from storage_cleanup_queue where attempts < 5) then return; end if;
  perform net.http_post(
    url := 'https://kzyjkvztucihkbhitrvu.supabase.co/functions/v1/storage-cleanup',
    headers := jsonb_build_object('content-type','application/json','x-mail-worker-secret',
      (select decrypted_secret from vault.decrypted_secrets where name='mail_cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
end $$;
revoke all on function public.run_storage_cleanup() from public, anon, authenticated;

select cron.unschedule('vizora-storage-cleanup') where exists (select 1 from cron.job where jobname = 'vizora-storage-cleanup');
select cron.schedule('vizora-storage-cleanup', '37 2 * * *', 'select public.run_storage_cleanup()');
