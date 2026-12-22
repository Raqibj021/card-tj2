-- Keep the configured email recipient and receipt template in the existing trigger.
-- Remove only the old Telegram fan-out. Do not delete accounts, links or history.
do $migration$
declare
  original text := pg_get_functiondef('public.queue_admin_payment_email()'::regprocedure);
  revised text;
  telegram_loop text := $block$  for t in select chat_id from public.admin_telegram loop
    perform public.queue_transactional_email('tg' || t.chat_id || '@telegram.vizora.tj', 'admin_new_payment', payload, subj);
  end loop;$block$;
begin
  if strpos(original, 'public.admin_telegram') > 0 then
    revised := replace(replace(original, telegram_loop, ''), 'subj text; t record;', 'subj text;');
    if strpos(revised, 'public.admin_telegram') > 0 or strpos(revised, '@telegram.vizora.tj') > 0
       or strpos(revised, 'perform public.queue_transactional_email(') = 0 then
      raise exception 'Unexpected payment notification trigger. Existing configuration was preserved.';
    end if;
    execute revised;
  end if;
end
$migration$;

revoke execute on function public.bot_admin_decide(bigint, uuid, text, text),
  public.bot_link_admin(text, bigint, text), public.bot_use_setup_code(text),
  public.admin_telegram_link(), public.admin_telegram_status(), public.admin_telegram_unlink()
  from public, anon, authenticated, service_role;
notify pgrst, 'reload schema';
