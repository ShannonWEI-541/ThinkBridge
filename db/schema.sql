-- Run in the project's Supabase SQL editor before enabling the cloud profile.
create table if not exists public.tb_records (
  id text primary key,
  rev uuid not null,
  payload jsonb
);
alter table public.tb_records alter column payload drop not null;
alter table public.tb_records enable row level security;
revoke all on table public.tb_records from anon, authenticated, public;
grant select,insert,update,delete on table public.tb_records to service_role;
-- No browser-side access. Only the authenticated server resolves account keys.
-- Optional daily cleanup job
delete from public.tb_records where
 (id like 'session:%' and (payload->>'expiry')::bigint < extract(epoch from now())*1000)
 or (id like 'limit:%' and (payload->>'until')::bigint < extract(epoch from now())*1000);
