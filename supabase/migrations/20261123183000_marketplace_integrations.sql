-- Review and apply manually. No remote execution, seed tokens, or RLS bypasses
-- for browser clients. Only server service_role can access credential columns.
begin;

create table public.marketplace_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  marketplace text not null check (marketplace in ('ebay','etsy','depop','vinted','facebook_marketplace')),
  environment text not null,
  connection_status text not null default 'disconnected' check (connection_status in ('connected','setup_required','disconnected','reauth_required','error')),
  provider_account_id text,
  encrypted_access_token text,
  encrypted_refresh_token text,
  encrypted_webhook_secret text,
  token_expires_at timestamptz,
  scopes text[] not null default '{}',
  metadata jsonb not null default '{}' check (jsonb_typeof(metadata)='object'),
  refresh_lock uuid,
  refresh_locked_at timestamptz,
  connected_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id,marketplace,environment)
);
alter table public.marketplace_connections enable row level security;
create policy marketplace_connections_owner_read on public.marketplace_connections
  for select to authenticated using (user_id=(select auth.uid()));
revoke all on public.marketplace_connections from public,anon,authenticated;
-- Even SELECT * with the owner's publishable-key client must not retrieve tokens.
grant select(id,user_id,marketplace,environment,connection_status,provider_account_id,
  token_expires_at,scopes,metadata,connected_at,updated_at)
  on public.marketplace_connections to authenticated;
grant select,insert,update,delete on public.marketplace_connections to service_role;
create trigger marketplace_connections_timestamp before update on public.marketplace_connections
  for each row execute function public.set_updated_at();

create table public.marketplace_oauth_states (
  state_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  marketplace text not null,
  environment text not null,
  browser_hash text not null,
  encrypted_verifier text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.marketplace_oauth_states enable row level security;
revoke all on public.marketplace_oauth_states from public,anon,authenticated;
grant select,insert,update,delete on public.marketplace_oauth_states to service_role;

alter table public.marketplace_listings
  add column connection_id uuid references public.marketplace_connections(id) on delete restrict,
  add column external_listing_url text,
  add column provider_references jsonb not null default '{}' check(jsonb_typeof(provider_references)='object'),
  add column last_synced_at timestamptz,
  add column sync_error text,
  add column external_state text;
create index marketplace_listing_external_idx on public.marketplace_listings(connection_id,external_listing_id);

-- A seller cannot attach an owned listing to another seller's connection (or
-- a different provider). A foreign key alone would not enforce this boundary.
create function public.validate_listing_connection() returns trigger
language plpgsql security invoker set search_path='' as $$
declare connection_owner uuid; connection_marketplace text; item_owner uuid;
begin
  if new.connection_id is not null then
    select user_id,marketplace into connection_owner,connection_marketplace
      from public.marketplace_connections where id=new.connection_id;
    if not found then raise exception 'Owned connection unavailable' using errcode='42501';end if;
    select user_id into item_owner from public.inventory_items where id=new.item_id;
    if not found or item_owner is distinct from connection_owner or new.marketplace<>connection_marketplace then
      raise exception 'Listing and connection ownership/provider mismatch' using errcode='42501';end if;
  end if;
  return new;
end; $$;
create trigger listing_connection_owner before insert or update of connection_id,item_id,marketplace on public.marketplace_listings
  for each row execute function public.validate_listing_connection();
revoke all on function public.validate_listing_connection() from public,anon,authenticated;

create table public.marketplace_sync_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid references public.marketplace_connections(id) on delete restrict,
  listing_id uuid references public.marketplace_listings(id) on delete cascade,
  action text not null check(action in ('publish','update','delist','status','sync','webhook')),
  status text not null check(status in ('running','succeeded','pending','error','uncertain')),
  error_code text,
  message text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create unique index marketplace_one_listing_operation on public.marketplace_sync_runs(listing_id)
  where status in ('running','uncertain') and listing_id is not null;
create index marketplace_runs_owner_date on public.marketplace_sync_runs(user_id,created_at desc);
alter table public.marketplace_sync_runs enable row level security;
create policy marketplace_runs_owner on public.marketplace_sync_runs for select to authenticated using(user_id=(select auth.uid()));
revoke all on public.marketplace_sync_runs from public,anon,authenticated;
grant select on public.marketplace_sync_runs to authenticated;
grant select,insert,update,delete on public.marketplace_sync_runs to service_role;

create table public.marketplace_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references public.marketplace_connections(id) on delete restrict,
  event_key text not null,
  status text not null check(status in ('received','processed','unmatched','conflict','error')),
  listing_id uuid references public.marketplace_listings(id) on delete set null,
  message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(connection_id,event_key)
);
alter table public.marketplace_events enable row level security;
create policy marketplace_events_owner on public.marketplace_events for select to authenticated using(user_id=(select auth.uid()));
revoke all on public.marketplace_events from public,anon,authenticated;
grant select on public.marketplace_events to authenticated;
grant select,insert,update,delete on public.marketplace_events to service_role;
create index marketplace_events_owner_date on public.marketplace_events(user_id,created_at desc);
alter table public.sales add column currency text not null default 'USD' check(currency ~ '^[A-Z]{3}$'),
  add column source_connection_id uuid references public.marketplace_connections(id) on delete restrict,
  add column source_event_id text;
create unique index marketplace_sale_event on public.sales(source_connection_id,source_event_id)
  where source_connection_id is not null and source_event_id is not null;

create function public.guard_marketplace_sale_source() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.source_connection_id is not null then
    if current_user<>'service_role' and (tg_op='INSERT' or
      new.source_connection_id is distinct from old.source_connection_id or
      new.source_event_id is distinct from old.source_event_id or
      new.item_id is distinct from old.item_id or
      new.marketplace_listing_id is distinct from old.marketplace_listing_id) then
      raise exception 'Verified provider attribution is server-only' using errcode='42501';
    end if;
  elsif tg_op='UPDATE' and old.source_connection_id is not null and current_user<>'service_role' then
    raise exception 'Verified provider attribution cannot be removed by a browser client' using errcode='42501';
  end if;
  return new;
end; $$;
create trigger sales_provider_source_guard before insert or update of source_connection_id,source_event_id,item_id,marketplace_listing_id on public.sales
  for each row execute function public.guard_marketplace_sale_source();
revoke all on function public.guard_marketplace_sale_source() from public,anon,authenticated;

create function public.record_manual_listing(p_listing uuid,p_url text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare i public.inventory_items;l public.marketplace_listings;
begin
  select item.* into i from public.inventory_items item join public.marketplace_listings listing on listing.item_id=item.id
    where listing.id=p_listing and item.user_id=auth.uid() for update of item;
  if not found or i.sold_at is not null or i.status in ('sold','archived') or i.deletion_pending then raise exception 'Owned eligible item unavailable' using errcode='42501';end if;
  select * into l from public.marketplace_listings where id=p_listing for update;
  if l.marketplace not in ('poshmark','grailed') or p_url is null or length(p_url)>2000 or
    p_url !~ ('^https://(www\.)?'||l.marketplace||'\.com/') then raise exception 'Invalid manual destination' using errcode='22023';end if;
  update public.marketplace_listings set status='live',external_listing_url=p_url,external_state='manually_confirmed_live',published_at=now() where id=l.id;
  return jsonb_build_object('id',l.id);
end; $$;
revoke all on function public.record_manual_listing(uuid,text) from public,anon,authenticated;
grant execute on function public.record_manual_listing(uuid,text) to authenticated;

-- These RPCs are callable ONLY by the server role. The application verifies
-- identity before using them; webhook owner comes from its stored connection,
-- never from the webhook body. Explicit owner checks remain authoritative.
grant select,update on public.inventory_items,public.marketplace_listings to service_role;
grant select,insert,update on public.sales to service_role;
grant select on public.item_photos to service_role;

create function public.record_pending_marketplace_sale(p_connection uuid,p_listing uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.marketplace_connections;i public.inventory_items;l public.marketplace_listings;
begin
  select * into c from public.marketplace_connections where id=p_connection and marketplace='vinted' and connection_status in ('connected','setup_required');
  if not found then raise exception 'Authorized Vinted connection required' using errcode='42501';end if;
  select item.* into i from public.inventory_items item join public.marketplace_listings listing on listing.item_id=item.id
    where listing.id=p_listing and listing.connection_id=c.id and item.user_id=c.user_id for update of item;
  if not found or i.deletion_pending then raise exception 'Owned listing unavailable' using errcode='42501';end if;
  select * into l from public.marketplace_listings where id=p_listing for update;
  if i.sold_at is null then
    update public.inventory_items set status='sold',sold_at=now() where id=i.id;
    update public.marketplace_listings set status='sold',sold_at=now(),external_state='sold',sync_error='Verified Vinted sale; price/date details await the order endpoint.',delisting_status='none',delisting_error=null where id=l.id;
    update public.marketplace_listings set delisting_status='required',delisting_error='Verified sale; removal is not yet confirmed.'
      where item_id=i.id and id<>l.id and status in ('live','ready','publishing');
  end if;
  return jsonb_build_object('item_id',i.id);
end; $$;
revoke all on function public.record_pending_marketplace_sale(uuid,uuid) from public,anon,authenticated;
grant execute on function public.record_pending_marketplace_sale(uuid,uuid) to service_role;
create function public.claim_marketplace_operation(p_owner uuid,p_listing uuid,p_run uuid,p_connection uuid,p_action text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare i public.inventory_items; l public.marketplace_listings; c public.marketplace_connections;
begin
  select item.* into i from public.inventory_items item join public.marketplace_listings listing on listing.item_id=item.id
    where listing.id=p_listing and item.user_id=p_owner for update of item;
  if not found then raise exception 'Owned listing unavailable' using errcode='42501'; end if;
  select * into l from public.marketplace_listings where id=p_listing for update;
  select * into c from public.marketplace_connections where id=p_connection and user_id=p_owner and marketplace=l.marketplace;
  if not found or c.connection_status not in ('connected','setup_required') then raise exception 'Authorized connection unavailable' using errcode='42501'; end if;
  if l.connection_id is not null and l.connection_id<>p_connection then raise exception 'Listing belongs to another connection/environment' using errcode='40001'; end if;
  if i.deletion_pending or (p_action in ('publish','update') and (i.status in ('sold','archived') or i.sold_at is not null or i.quantity<>1)) then raise exception 'Item cannot be published' using errcode='40001'; end if;
  if p_action='publish' and l.status='live' then raise exception 'Use update for live listings' using errcode='40001'; end if;
  if p_action='update' and l.external_listing_id is null then raise exception 'No external listing to update' using errcode='40001'; end if;
  if p_action='status' then
    -- A caught uncertain operation can be reconciled, not blindly republished.
    update public.marketplace_sync_runs set status='error',message='Reconciliation requested',finished_at=now()
      where listing_id=p_listing and status='uncertain';
  end if;
  insert into public.marketplace_sync_runs(id,user_id,connection_id,listing_id,action,status)
    values(p_run,p_owner,p_connection,p_listing,p_action,'running');
  update public.marketplace_listings set connection_id=p_connection,
    status=case when p_action='publish' then 'publishing' else status end,
    delisting_status=case when p_action='delist' then 'pending' else delisting_status end
    where id=p_listing;
  return jsonb_build_object('item_id',i.id,'revision',i.revision);
end; $$;

create function public.finish_marketplace_operation(p_owner uuid,p_run uuid,p_result jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.marketplace_sync_runs; i public.inventory_items; l public.marketplace_listings; state text:=p_result->>'state'; needs_delist boolean;
begin
  select * into r from public.marketplace_sync_runs where id=p_run and user_id=p_owner;
  if not found then raise exception 'Owned operation unavailable' using errcode='42501'; end if;
  select item.* into i from public.inventory_items item join public.marketplace_listings listing on listing.item_id=item.id
    where listing.id=r.listing_id and item.user_id=p_owner for update of item;
  if not found then raise exception 'Owned item unavailable' using errcode='42501'; end if;
  select * into r from public.marketplace_sync_runs where id=p_run and user_id=p_owner for update;
  select * into l from public.marketplace_listings where id=r.listing_id and connection_id=r.connection_id for update;
  if not found or r.status<>'running' or state not in ('live','draft','publishing','delisted','sold','error') or nullif(p_result->>'externalId','') is null then
    raise exception 'Invalid operation completion' using errcode='40001'; end if;
  needs_delist := (i.sold_at is not null or i.status in ('sold','archived')) and state='live' and l.status<>'sold';
  update public.marketplace_listings set external_listing_id=p_result->>'externalId',
    external_listing_url=coalesce(p_result->>'url',external_listing_url),provider_references=provider_references||coalesce(p_result->'refs','{}'::jsonb),
    external_state=state,status=case when l.status='sold' or state='sold' then l.status else state end,
    published_at=case when state='live' then coalesce(published_at,now()) else published_at end,
    last_synced_at=now(),sync_error=case when state='error' then 'Provider reports a listing error.' when state='sold' and l.status<>'sold' then 'Provider reports sold; Sync to retrieve its sale record.' else null end,error_message=null,
    delisting_status=case when state='delisted' then 'succeeded' when r.action='delist' then 'pending' when needs_delist then 'required' else delisting_status end,
    delisting_error=case when state='delisted' then null when r.action='delist' then 'Removal requested, not yet confirmed.' when needs_delist then 'Sale/archive raced publication; remove external listing.' else delisting_error end
    where id=l.id;
  update public.marketplace_sync_runs set status=case when state='publishing' then 'pending' when state='error' then 'error' else 'succeeded' end,finished_at=now() where id=r.id;
  if state='live' and i.status='draft' and i.sold_at is null then update public.inventory_items set status='active' where id=i.id; end if;
  return jsonb_build_object('listing_id',l.id,'needs_delist',needs_delist);
end; $$;

create function public.record_marketplace_sale(p_connection uuid,p_event text,p_listing uuid,p_amount numeric,p_currency text,p_sold_at timestamptz)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.marketplace_connections; l public.marketplace_listings; i public.inventory_items; s public.sales; e uuid;
begin
  select * into c from public.marketplace_connections where id=p_connection and connection_status in ('connected','setup_required');
  if not found then raise exception 'Connection unavailable' using errcode='42501'; end if;
  select item.* into i from public.inventory_items item join public.marketplace_listings listing on listing.item_id=item.id
    where listing.id=p_listing and item.user_id=c.user_id and listing.connection_id=c.id for update of item;
  if not found or i.deletion_pending then raise exception 'Owned listing unavailable' using errcode='42501'; end if;
  select * into l from public.marketplace_listings where id=p_listing and marketplace=c.marketplace;
  if not found then raise exception 'Provider mismatch' using errcode='42501'; end if;
  if p_event is null or length(p_event)>500 or p_event='' or p_amount is null or p_amount<0 or p_amount>9999999999.99
    or p_currency is null or p_currency !~ '^[A-Z]{3}$' or p_sold_at is null or p_sold_at<'1900-01-01' or p_sold_at>now()+interval '5 minutes'
    then raise exception 'Invalid normalized sale' using errcode='22023'; end if;
  insert into public.marketplace_events(user_id,connection_id,event_key,status,listing_id)
    values(c.user_id,c.id,p_event,'received',l.id) on conflict(connection_id,event_key) do nothing;
  select id into e from public.marketplace_events where connection_id=c.id and event_key=p_event;
  select * into s from public.sales where item_id=i.id order by created_at limit 1;
  if found then
    if (s.source_connection_id=c.id and s.source_event_id=p_event) or (s.source_connection_id is null and s.marketplace_listing_id=l.id and s.currency=p_currency and s.sale_price=p_amount) then
      update public.sales set source_connection_id=c.id,source_event_id=p_event where id=s.id and source_connection_id is null;
      update public.marketplace_events set status='processed',updated_at=now() where id=e;
      return jsonb_build_object('sale_id',s.id,'duplicate',true,'item_id',i.id);
    end if;
    update public.marketplace_events set status='conflict',message='Another sale is already recorded for this item. Review possible double sale.',updated_at=now() where id=e;
    update public.marketplace_listings set sync_error='Another sale already exists. Resolve this external sale manually.' where id=l.id;
    return jsonb_build_object('conflict',true,'item_id',i.id);
  end if;
  if exists(select 1 from public.marketplace_listings where item_id=i.id and id<>l.id and status='sold') then
    update public.marketplace_events set status='conflict',message='Another marketplace already reported this item sold; review the double sale.',updated_at=now() where id=e;
    return jsonb_build_object('conflict',true,'item_id',i.id);
  end if;
  insert into public.sales(item_id,marketplace_listing_id,sale_channel,sale_price,currency,sold_at,source_connection_id,source_event_id)
    values(i.id,l.id,l.marketplace,p_amount,p_currency,p_sold_at,c.id,p_event) returning * into s;
  update public.inventory_items set status='sold',sold_at=p_sold_at where id=i.id;
  update public.marketplace_listings set status='sold',sold_at=p_sold_at,external_state='sold',sync_error=null,delisting_status='none',delisting_error=null where id=l.id;
  update public.marketplace_listings set delisting_status='required',delisting_error='Sale recorded; external removal is not yet confirmed.'
    where item_id=i.id and id<>l.id and status in ('live','ready','publishing');
  update public.marketplace_events set status='processed',updated_at=now() where id=e;
  return jsonb_build_object('sale_id',s.id,'item_id',i.id);
end; $$;

revoke all on function public.claim_marketplace_operation(uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.record_marketplace_sale(uuid,text,uuid,numeric,text,timestamptz) from public,anon,authenticated;
revoke all on function public.finish_marketplace_operation(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.claim_marketplace_operation(uuid,uuid,uuid,uuid,text) to service_role;
grant execute on function public.record_marketplace_sale(uuid,text,uuid,numeric,text,timestamptz) to service_role;
grant execute on function public.finish_marketplace_operation(uuid,uuid,jsonb) to service_role;

-- Reject inventory edits while a provider is using its snapshot, but let sales
-- change lifecycle status. A sale racing publication causes delisting work.
create function public.guard_marketplace_item_mutation() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if (to_jsonb(new)-array['status','sold_at','revision','updated_at','selected_marketplaces'])
    is distinct from (to_jsonb(old)-array['status','sold_at','revision','updated_at','selected_marketplaces'])
    and exists(select 1 from public.marketplace_sync_runs r join public.marketplace_listings l on l.id=r.listing_id
      where l.item_id=old.id and r.status in ('running','uncertain')) then
    raise exception 'Resolve the in-progress or uncertain marketplace operation before editing' using errcode='40001';
  end if;
  return new;
end; $$;
create trigger inventory_marketplace_guard before update on public.inventory_items
  for each row execute function public.guard_marketplace_item_mutation();
revoke all on function public.guard_marketplace_item_mutation() from public,anon,authenticated;

-- Preserve the existing owner/revision/idempotency checks while allowing the
-- seller to record the actual currency and describing current delisting work.
create or replace function public.record_inventory_sale(p_id uuid,p_sale_id uuid,p_revision bigint,p_sale jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item public.inventory_items; listing_id uuid:=(p_sale->>'marketplace_listing_id')::uuid;
  channel text; sold_time timestamptz:=(p_sale->>'sold_at')::timestamptz; sale_currency text:=coalesce(p_sale->>'currency','USD');
begin
  select * into item from public.inventory_items where id=p_id and user_id=auth.uid() for update;
  if not found then raise exception 'Item unavailable' using errcode='42501';end if;
  if exists(select 1 from public.sales where id=p_sale_id and item_id=p_id) then return jsonb_build_object('id',p_sale_id);end if;
  if item.deletion_pending or item.revision is distinct from p_revision or item.status='sold' or exists(select 1 from public.sales where item_id=p_id) then
    raise exception 'Item changed, is being deleted, or already has a sale. Reload first.' using errcode='40001';end if;
  if sold_time is null or sold_time<'1900-01-01'::timestamptz or sold_time>now()+interval '5 minutes' or sale_currency not in ('USD','EUR','GBP') then raise exception 'Invalid sold date/currency' using errcode='22023';end if;
  if listing_id is not null then select marketplace into channel from public.marketplace_listings where id=listing_id and item_id=p_id;
    if not found then raise exception 'Sale listing does not belong to item' using errcode='42501';end if;
  else channel:=btrim(p_sale->>'sale_channel');end if;
  if channel is null or length(channel)=0 or length(channel)>120 then raise exception 'Invalid sale channel' using errcode='22023';end if;
  insert into public.sales(id,item_id,marketplace_listing_id,sale_channel,sale_price,marketplace_fees,shipping_cost,sold_at,currency)
    values(p_sale_id,p_id,listing_id,channel,(p_sale->>'sale_price')::numeric,(p_sale->>'marketplace_fees')::numeric,(p_sale->>'shipping_cost')::numeric,sold_time,sale_currency);
  update public.inventory_items set status='sold',sold_at=sold_time where id=p_id;
  update public.marketplace_listings set status='sold',sold_at=sold_time,delisting_status='none',delisting_error=null where id=listing_id and item_id=p_id;
  update public.marketplace_listings set delisting_status='required',delisting_error='Sale recorded; external removal is not yet confirmed.' where item_id=p_id and id is distinct from listing_id and status in ('live','ready','publishing');
  return jsonb_build_object('id',p_sale_id);
end; $$;
revoke all on function public.record_inventory_sale(uuid,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.record_inventory_sale(uuid,uuid,bigint,jsonb) to authenticated;

commit;
