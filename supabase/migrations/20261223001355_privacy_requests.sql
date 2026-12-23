-- Requests are visible only to the owner and project operators. Nothing here
-- performs a deletion, exports inventory, or allows a seller to change status.
create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('export','delete','question')),
  details text not null default '' check (length(details) <= 1500),
  created_at timestamptz not null default now(),
  status text not null default 'submitted' check (status in ('submitted','reviewing','closed')),
  response text check (length(response) <= 4000)
);
alter table public.privacy_requests enable row level security;
revoke all on public.privacy_requests from public, anon, authenticated;
grant select, insert (kind, details) on public.privacy_requests to authenticated;
grant all on public.privacy_requests to service_role;
create policy privacy_requests_read_own on public.privacy_requests for select to authenticated
  using (user_id = (select auth.uid()));
create policy privacy_requests_submit_own on public.privacy_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'submitted' and response is null);
create unique index privacy_requests_one_open on public.privacy_requests (user_id,kind) where status <> 'closed';
create index privacy_requests_owner_recent on public.privacy_requests (user_id,created_at desc);
