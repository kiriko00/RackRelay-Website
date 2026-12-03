import "server-only";
import { getIdentity } from "@/lib/auth/server";
import { createMarketplaceAuthority,assertConfiguredOwner } from "../authorization";
import { requireConfiguration } from "./configuration";
import { verifyIncomingWebhook } from "./webhook-identity";

const authority=createMarketplaceAuthority({
  userIdentity:async()=> (await getIdentity())?.id,
  webhookIdentity:verifyIncomingWebhook,
  providerAccess(provider,ownerId){
    requireConfiguration(provider);
    assertConfiguredOwner(provider,ownerId,{vinted:process.env.VINTED_OWNER_USER_ID,meta:process.env.META_OWNER_USER_ID});
  },
});
export const authorizeMarketplaceUser=authority.user;
export const authorizeMarketplaceWebhook=authority.webhook;
export const requireMarketplaceActor=authority.requireActor;
