import { ProviderFailure, type Provider } from "./contracts";

declare const actorBrand: unique symbol;
export interface MarketplaceActor {
  readonly [actorBrand]: true;
  readonly ownerId: string;
  readonly kind: "user" | "webhook";
  readonly provider?: Provider;
  readonly connectionId?: string;
}
export interface WebhookInput { provider: Provider; connectionId: string; raw: string; headers: Headers }
export type MarketplacePermission = "read" | "manage" | "publish" | "update" | "delist" | "status" | "sync";

export function assertConfiguredOwner(provider:Provider,ownerId:string,owners:{vinted?:string;meta?:string}) {
  const expected=provider==="vinted"?owners.vinted:provider==="facebook_marketplace"?owners.meta:ownerId;
  if(!expected||ownerId!==expected)throw new ProviderFailure("provider_owner","This provider's credentials are not assigned to this account.");
}

// Each server authority has its own unexported registry. A copied/serialized
// owner ID (or an actor minted by another registry) is not authorization.
export function createMarketplaceAuthority(dependencies:{
  userIdentity:()=>Promise<string|undefined>;
  webhookIdentity:(input:WebhookInput)=>Promise<{ownerId:string;provider:Provider;connectionId:string}>;
  providerAccess:(provider:Provider,ownerId:string)=>void;
}) {
  const verified=new WeakSet<object>();
  function issue(value:Omit<MarketplaceActor,typeof actorBrand>):MarketplaceActor {
    const actor=Object.freeze(value) as MarketplaceActor;
    verified.add(actor);return actor;
  }
  async function user() {
    const ownerId=await dependencies.userIdentity();
    if(!ownerId)throw new ProviderFailure("authentication_required","Sign in before using marketplace services.");
    return issue({kind:"user",ownerId});
  }
  async function webhook(input:WebhookInput) {
    const identity=await dependencies.webhookIdentity(input);
    if(identity.provider!==input.provider||identity.connectionId!==input.connectionId||!identity.ownerId)throw new ProviderFailure("webhook_account","Webhook connection identity mismatch.");
    dependencies.providerAccess(identity.provider,identity.ownerId);
    return issue({kind:"webhook",...identity});
  }
  async function requireActor(actor:MarketplaceActor,permission:MarketplacePermission="read",provider?:Provider) {
    if(!actor||typeof actor!=="object"||!verified.has(actor))throw new ProviderFailure("authentication_required","Verified marketplace authorization is required.");
    if(actor.kind==="user") {
      const current=await dependencies.userIdentity();
      if(current!==actor.ownerId)throw new ProviderFailure("authentication_required","Marketplace identity changed. Sign in again.");
    } else {
      if(["manage","publish","update"].includes(permission))throw new ProviderFailure("webhook_permission","A webhook cannot manage credentials or publish/update listings.");
      if(permission==="sync"&&provider&&actor.provider!==provider)throw new ProviderFailure("webhook_permission","Webhook sale synchronization is restricted to its source provider.");
    }
    if(provider)dependencies.providerAccess(provider,actor.ownerId);
    return actor.ownerId;
  }
  return {user,webhook,requireActor};
}
