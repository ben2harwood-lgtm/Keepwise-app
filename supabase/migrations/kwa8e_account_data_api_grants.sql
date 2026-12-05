-- Fresh hosted projects no longer grant Data API table privileges by default.
begin;

grant select, insert on public.users to service_role;
-- Billing RPCs lock the user row. PostgreSQL requires UPDATE on one column for the lock.
grant update (created_at) on public.users to service_role;
grant select, insert, update on public.purchases, public.subscriptions to service_role;

commit;
