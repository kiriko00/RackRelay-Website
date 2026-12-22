-- Review/apply manually after all six existing migrations. No remote execution.
begin;
alter table public.marketplace_listings
  add column manual_listing_url text,
  add column manual_published_at timestamptz,
  add column manual_removed_at timestamptz;

-- Separate user declarations from protected API identities and confirmations.
update public.marketplace_listings set manual_listing_url=external_listing_url,
  manual_published_at=coalesce(published_at,updated_at)
  where external_state='manually_confirmed_live' and connection_id is null;

create function public.valid_manual_marketplace_url(p_marketplace text,p_url text)
returns boolean language sql immutable security invoker set search_path='' as $$
  select p_url is not null and length(p_url)<=2000 and p_url ~ case p_marketplace
    when 'ebay' then '^https://((www\.)?ebay\.(com|co\.uk)|www\.sandbox\.ebay\.com|www\.ebay\.(de|fr))/itm/[^[:space:]]+'
    when 'etsy' then '^https://(www\.)?etsy\.com/listing/[^[:space:]]+'
    when 'depop' then '^https://(www\.)?depop\.com/products/[^[:space:]]+'
    when 'vinted' then '^https://((www\.)?vinted\.(com|co\.uk)|www\.vinted\.(fr|de|it|es|nl|pt|be|pl))/items/[^[:space:]]+'
    when 'poshmark' then '^https://(www\.)?poshmark\.com/listing/[^[:space:]]+'
    when 'grailed' then '^https://(www\.)?grailed\.com/listings/[^[:space:]]+'
    when 'facebook_marketplace' then '^https://(www\.|m\.)?facebook\.com/marketplace/item/[^[:space:]]+'
    else 'a^' end;
$$;
revoke all on function public.valid_manual_marketplace_url(text,text) from public,anon;
grant execute on function public.valid_manual_marketplace_url(text,text) to authenticated,service_role;

create or replace function public.record_manual_listing(p_listing uuid,p_url text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare i public.inventory_items;l public.marketplace_listings;
begin
  select item.* into i from public.inventory_items item join public.marketplace_listings listing on listing.item_id=item.id
    where listing.id=p_listing and item.user_id=auth.uid() for update of item;
  if not found or i.sold_at is not null or i.status in ('sold','archived') or i.deletion_pending then
    raise exception 'Owned eligible item unavailable' using errcode='42501';end if;
  select * into l from public.marketplace_listings where id=p_listing for update;
  if l.connection_id is not null or l.external_listing_id is not null or l.provider_references<>'{}'::jsonb
    or exists(select 1 from public.marketplace_sync_runs where listing_id=l.id and status in ('running','uncertain')) then
    raise exception 'Resolve the API-managed listing before using manual confirmation' using errcode='40001';end if;
  if not public.valid_manual_marketplace_url(l.marketplace,p_url) then raise exception 'Invalid manual destination URL' using errcode='22023';end if;
  update public.marketplace_listings set status='live',manual_listing_url=p_url,
    manual_published_at=now(),manual_removed_at=null,published_at=coalesce(published_at,now()),
    delisting_status='none',delisting_error=null where id=l.id;
  if i.status='draft' then update public.inventory_items set status='active' where id=i.id;end if;
  return jsonb_build_object('id',l.id,'confirmation','user');
end; $$;
revoke all on function public.record_manual_listing(uuid,text) from public,anon,authenticated;
grant execute on function public.record_manual_listing(uuid,text) to authenticated;

create function public.confirm_manual_removal(p_listing uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare i public.inventory_items;l public.marketplace_listings;
begin
  select item.* into i from public.inventory_items item join public.marketplace_listings listing on listing.item_id=item.id
    where listing.id=p_listing and item.user_id=auth.uid() for update of item;
  if not found or i.deletion_pending then raise exception 'Owned item unavailable' using errcode='42501';end if;
  select * into l from public.marketplace_listings where id=p_listing for update;
  if l.connection_id is not null or exists(select 1 from public.marketplace_sync_runs where listing_id=l.id and status in ('running','uncertain')) then
    raise exception 'Only manually managed listings can be manually confirmed removed' using errcode='42501';end if;
  if l.manual_removed_at is not null then return jsonb_build_object('id',l.id,'confirmation','user');end if;
  if l.delisting_status not in ('required','pending','error') then raise exception 'No pending manual removal' using errcode='40001';end if;
  update public.marketplace_listings set status='delisted',manual_removed_at=now(),
    delisting_status='succeeded',delisting_error=null where id=l.id;
  return jsonb_build_object('id',l.id,'confirmation','user');
end; $$;
revoke all on function public.confirm_manual_removal(uuid) from public,anon,authenticated;
grant execute on function public.confirm_manual_removal(uuid) to authenticated;
create index marketplace_pending_removal_idx on public.marketplace_listings(item_id)
  where delisting_status in ('required','pending','error');

create function public.retain_manual_listing_history() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if old.manual_published_at is not null and exists(select 1 from public.inventory_items where id=old.item_id) then
    raise exception 'Manual listing history must be retained until safe item deletion' using errcode='42501';end if;
  return old;
end; $$;
create trigger manual_listing_history_guard before delete on public.marketplace_listings
  for each row execute function public.retain_manual_listing_history();
revoke all on function public.retain_manual_listing_history() from public,anon,authenticated;
commit;
