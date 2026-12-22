-- Local security review follow-up. Review/apply manually after the integration
-- migration. No existing migration history is rewritten.
begin;

create unique index marketplace_connection_external_identity
  on public.marketplace_listings(connection_id,external_listing_id)
  where connection_id is not null and external_listing_id is not null;

-- An owner's browser client can edit product inputs, but cannot discard or
-- substitute the checkpoint that prevents a retried publish from creating a
-- second external listing. Manual-only marketplaces retain their existing flow.
create function public.guard_marketplace_listing_identity() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if current_user='service_role' then
    if tg_op='DELETE' then return old;end if;
    return new;
  end if;
  if tg_op='DELETE' then
    if (old.connection_id is not null or old.provider_references<>'{}'::jsonb)
      and exists(select 1 from public.inventory_items where id=old.item_id) then
      raise exception 'Provider listing history must be retained until the item is deleted safely' using errcode='42501';
    end if;
    return old; -- Parent-item cascades retain the existing safe-delete workflow.
  end if;
  if new.marketplace in ('ebay','etsy','depop','vinted','facebook_marketplace')
    or (tg_op='UPDATE' and old.marketplace in ('ebay','etsy','depop','vinted','facebook_marketplace')) then
    if tg_op='INSERT' then
      if new.connection_id is not null or new.external_listing_id is not null or new.provider_references<>'{}'::jsonb
        or new.external_listing_url is not null or new.external_state is not null or new.last_synced_at is not null then
        raise exception 'Provider identity is server-only' using errcode='42501';
      end if;
    elsif (new.connection_id,new.external_listing_id,new.provider_references,new.external_listing_url,new.external_state,new.last_synced_at)
      is distinct from (old.connection_id,old.external_listing_id,old.provider_references,old.external_listing_url,old.external_state,old.last_synced_at) then
      raise exception 'Provider identity is server-only' using errcode='42501';
    end if;
    if tg_op='UPDATE' and old.connection_id is not null and new.status is distinct from old.status and new.status<>'sold' then
      -- Owner manual-sale RPCs may mark Sold; provider reconciliation controls
      -- other external lifecycle transitions. Readiness remains editable before
      -- a connection is claimed for the listing.
      raise exception 'Connected provider status is server-only' using errcode='42501';
    end if;
  end if;
  if tg_op='UPDATE' and (new.title_override,new.description_override,new.price_override,new.marketplace_specifics)
    is distinct from (old.title_override,old.description_override,old.price_override,old.marketplace_specifics)
    and exists(select 1 from public.marketplace_sync_runs where listing_id=old.id and status in ('running','uncertain')) then
    raise exception 'Resolve the marketplace operation before editing listing inputs' using errcode='40001';
  end if;
  return new;
end; $$;
create trigger marketplace_listing_identity_guard before insert or update or delete on public.marketplace_listings
  for each row execute function public.guard_marketplace_listing_identity();
revoke all on function public.guard_marketplace_listing_identity() from public,anon,authenticated;

-- Keep the existing lifecycle deletion fence effective for direct Data API
-- deletes as well as the lifecycle RPC. Do not erase unresolved external work.
create function public.guard_marketplace_item_delete() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if exists(select 1 from public.marketplace_listings l where l.item_id=old.id and (
    l.status in ('live','publishing') or
    (l.external_listing_id is not null and l.delisting_status in ('required','pending','error')) or
    exists(select 1 from public.marketplace_sync_runs r where r.listing_id=l.id and r.status in ('running','uncertain'))
  )) then
    raise exception 'Resolve external marketplace operations before permanent deletion' using errcode='40001';
  end if;
  return old;
end; $$;
create trigger inventory_marketplace_delete_guard before delete on public.inventory_items
  for each row execute function public.guard_marketplace_item_delete();
revoke all on function public.guard_marketplace_item_delete() from public,anon,authenticated;

create or replace function public.claim_marketplace_operation(p_owner uuid,p_listing uuid,p_run uuid,p_connection uuid,p_action text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare i public.inventory_items; l public.marketplace_listings; c public.marketplace_connections;
begin
  if p_action is null or p_action not in ('publish','update','delist','status') then
    raise exception 'Invalid listing operation' using errcode='22023';end if;
  select item.* into i from public.inventory_items item join public.marketplace_listings listing on listing.item_id=item.id
    where listing.id=p_listing and item.user_id=p_owner for update of item;
  if not found then raise exception 'Owned listing unavailable' using errcode='42501'; end if;
  select * into l from public.marketplace_listings where id=p_listing for update;
  select * into c from public.marketplace_connections where id=p_connection and user_id=p_owner and marketplace=l.marketplace;
  if not found or c.connection_status not in ('connected','setup_required') then raise exception 'Authorized connection unavailable' using errcode='42501'; end if;
  if l.connection_id is not null and l.connection_id<>p_connection then raise exception 'Listing belongs to another connection/environment' using errcode='40001'; end if;
  if i.deletion_pending or (p_action in ('publish','update') and (i.status in ('sold','archived') or i.sold_at is not null or i.quantity<>1)) then raise exception 'Item cannot be published' using errcode='40001'; end if;
  if p_action='publish' and l.status in ('live','publishing','sold') then
    raise exception 'Publication is already live, pending or sold; reconcile its status instead' using errcode='40001'; end if;
  if p_action='update' and l.external_listing_id is null then raise exception 'No external listing to update' using errcode='40001'; end if;
  if p_action='status' then
    update public.marketplace_sync_runs set status='error',message='Reconciliation requested',finished_at=now()
      where listing_id=p_listing and status='uncertain';
  end if;
  insert into public.marketplace_sync_runs(id,user_id,connection_id,listing_id,action,status)
    values(p_run,p_owner,p_connection,p_listing,p_action,'running');
  update public.marketplace_listings set connection_id=p_connection,
    status=case when p_action='publish' then 'publishing' else status end,
    delisting_status=case when p_action='delist' then 'pending' else delisting_status end where id=p_listing;
  return jsonb_build_object('item_id',i.id,'revision',i.revision);
end; $$;
revoke all on function public.claim_marketplace_operation(uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_marketplace_operation(uuid,uuid,uuid,uuid,text) to service_role;

commit;
