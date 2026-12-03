import test from "node:test";
import assert from "node:assert/strict";
import { assertConfiguredOwner,createMarketplaceAuthority,type MarketplaceActor } from "./authorization";
import { ProviderFailure } from "./contracts";

test("privileged authorization rejects owner strings, forged actors and actors from another registry",async()=>{
  const dependencies={userIdentity:async()=>"owner",webhookIdentity:async()=>({ownerId:"owner",provider:"ebay" as const,connectionId:"connection"}),providerAccess:()=>{}};
  const authority=createMarketplaceAuthority(dependencies),actor=await authority.user();
  assert.equal(await authority.requireActor(actor,"publish"),"owner");
  for(const forged of ["owner",{ownerId:"owner",kind:"user"},{...actor},await createMarketplaceAuthority(dependencies).user()]) {
    await assert.rejects(authority.requireActor(forged as MarketplaceActor,"publish"),/Verified marketplace authorization/);
  }
});
test("each privileged entry rechecks the authenticated user",async()=>{
  let identity:string|undefined="owner";
  const authority=createMarketplaceAuthority({userIdentity:async()=>identity,webhookIdentity:async()=>{throw new Error();},providerAccess:()=>{}});
  const actor=await authority.user();identity="other";
  await assert.rejects(authority.requireActor(actor,"manage"),/identity changed/);
  identity=undefined;
  await assert.rejects(authority.user(),/Sign in/);
  await assert.rejects(authority.requireActor(actor,"read"),/identity changed/);
});
test("webhook authorization requires verified identity and limits its permissions and source",async()=>{
  let signatureValid=false;
  const authority=createMarketplaceAuthority({userIdentity:async()=>undefined,webhookIdentity:async input=>{
    if(!signatureValid)throw new ProviderFailure("invalid_signature","Invalid signature");
    return {ownerId:"owner",provider:input.provider,connectionId:input.connectionId};
  },providerAccess:()=>{}});
  const input={provider:"ebay" as const,connectionId:"connection",raw:"{}",headers:new Headers()};
  await assert.rejects(authority.webhook(input),/Invalid signature/);signatureValid=true;
  const actor=await authority.webhook(input);
  assert.equal(await authority.requireActor(actor,"sync","ebay"),"owner");
  assert.equal(await authority.requireActor(actor,"delist","etsy"),"owner","signed sales can remove the same seller's peer listings");
  for(const permission of ["manage","publish","update"] as const)await assert.rejects(authority.requireActor(actor,permission),/webhook cannot/);
  await assert.rejects(authority.requireActor(actor,"sync","etsy"),/source provider/);
});
test("Vinted and Meta credentials stay owner-gated after configuration changes",async()=>{
  const owners={vinted:"owner",meta:"owner"};
  const authority=createMarketplaceAuthority({userIdentity:async()=>"owner",webhookIdentity:async()=>{throw new Error();},providerAccess:(provider,owner)=>assertConfiguredOwner(provider,owner,owners)});
  const actor=await authority.user();
  for(const provider of ["vinted","facebook_marketplace"] as const) {
    assert.equal(await authority.requireActor(actor,"read",provider),"owner");
    assert.throws(()=>assertConfiguredOwner(provider,"other",owners),/not assigned/);
    assert.throws(()=>assertConfiguredOwner(provider,"owner",{}),/not assigned/);
  }
  owners.vinted="new-owner";owners.meta="new-owner";
  for(const provider of ["vinted","facebook_marketplace"] as const)await assert.rejects(authority.requireActor(actor,"read",provider),/not assigned/);
});
