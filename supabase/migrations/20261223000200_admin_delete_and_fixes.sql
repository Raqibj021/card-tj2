-- Applied to production via MCP on 2026-12-23. Full definitions live in the database:
--   admin_delete_payment(uuid), admin_delete_account(uuid), admin_delete_service_order(uuid)
--   storage policies "admin deletes payment receipts", "admin deletes verification documents"
-- Fixes:
alter function public.submit_support_ticket(text,text,text,text,text,text) set search_path = public, extensions;
alter function public.accept_organization_invitation(text) set search_path = public, auth, extensions;
alter function public.nfc_unit_price(integer) set search_path = public;
alter function public.service_unit_price(text, integer) set search_path = public;
