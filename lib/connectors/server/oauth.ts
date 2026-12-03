import "server-only";
import { randomBytes } from "node:crypto";
import { ProviderFailure, id, type Provider, type HttpTransport } from "../contracts";
import { providerRequest } from "../http";
import { digest, encryptToken, decryptToken, pkce, validOAuthState } from "../security";
import { appOrigin,callbackUrl,environment,requireConfiguration } from "./configuration";
import { marketplaceDatabase } from "./database";
import type { MarketplaceActor } from "../authorization";
import { requireMarketplaceActor } from "./authorization";

export function oauthConfig(p:Provider) {
  const env=environment(p);
  if(p==="ebay")return {client:process.env.EBAY_CLIENT_ID!,secret:process.env.EBAY_CLIENT_SECRET!,redirect:process.env.EBAY_RUNAME!,authorize:env==="sandbox"?"https://auth.sandbox.ebay.com/oauth2/authorize":"https://auth.ebay.com/oauth2/authorize",token:env==="sandbox"?"https://api.sandbox.ebay.com/identity/v1/oauth2/token":"https://api.ebay.com/identity/v1/oauth2/token",scopes:["https://api.ebay.com/oauth/api_scope","https://api.ebay.com/oauth/api_scope/sell.inventory","https://api.ebay.com/oauth/api_scope/sell.account","https://api.ebay.com/oauth/api_scope/sell.fulfillment.readonly","https://api.ebay.com/oauth/api_scope/commerce.identity.readonly"]};
  if(p==="etsy")return {client:process.env.ETSY_KEYSTRING!,secret:process.env.ETSY_SHARED_SECRET!,redirect:callbackUrl(p),authorize:"https://www.etsy.com/oauth/connect",token:"https://api.etsy.com/v3/public/oauth/token",scopes:["profile_r","shops_r","listings_r","listings_w","listings_d","transactions_r"]};
  if(p==="depop")return {client:process.env.DEPOP_CLIENT_ID!,secret:process.env.DEPOP_CLIENT_SECRET!,redirect:callbackUrl(p),authorize:"https://www.depop.com/settings/oauth/apps/",token:`https://${env==="staging"?"partnerapi-staging.depop.com":"partnerapi.depop.com"}/api/v1/oauth2/access-token/`,scopes:["products_read","products_write","orders_read","shop_read"]};
  throw new ProviderFailure("authentication_model","This provider uses administrator-provisioned credentials, not OAuth.");
}
export async function beginOAuth(p:Provider,actor:MarketplaceActor) {
  const owner=await requireMarketplaceActor(actor,"manage",p);
  requireConfiguration(p);callbackUrl(p);
  const config=oauthConfig(p),state=randomBytes(32).toString("base64url"),browser=randomBytes(32).toString("base64url"),proof=pkce();
  const {error}=await marketplaceDatabase().from("marketplace_oauth_states").insert({state_hash:digest(state),user_id:owner,marketplace:p,environment:environment(p),browser_hash:digest(browser),encrypted_verifier:encryptToken(proof.verifier,process.env.MARKETPLACE_TOKEN_ENCRYPTION_KEY!,`oauth:${owner}:${p}:${digest(state)}`),expires_at:new Date(Date.now()+600000).toISOString()});
  if(error)throw new ProviderFailure("oauth_storage","OAuth request could not be stored. Check the marketplace migration.");
  const url=new URL(config.authorize);
  for(const[k,v]of Object.entries({client_id:config.client,response_type:"code",redirect_uri:config.redirect,scope:config.scopes.join(" "),state,...(p==="ebay"?{}:{code_challenge:proof.challenge,code_challenge_method:"S256"})}))url.searchParams.set(k,v);
  return {url:url.toString(),browser};
}
export async function exchangeTokens(actor:MarketplaceActor,p:Provider,input:{code:string;verifier:string}|{refresh:string},http:HttpTransport=fetch) {
  await requireMarketplaceActor(actor,"code" in input?"manage":"read",p);
  requireConfiguration(p);const c=oauthConfig(p);
  const body=new URLSearchParams("code" in input?{grant_type:"authorization_code",code:input.code,redirect_uri:c.redirect,...(p==="ebay"?{}:{code_verifier:input.verifier})}:{grant_type:"refresh_token",refresh_token:input.refresh});
  const headers:Record<string,string>={"Content-Type":"application/x-www-form-urlencoded"};
  if(p==="ebay")headers.Authorization=`Basic ${Buffer.from(`${c.client}:${c.secret}`).toString("base64")}`;
  else {body.set("client_id",c.client);if(p==="depop")body.set("client_secret",c.secret);}
  const data=await providerRequest(http,c.token,{method:"POST",headers,body});
  const access=id(data.access_token),expires=Number(data.expires_in);
  if(!Number.isFinite(expires)||expires<=0)throw new ProviderFailure("token_response","Provider did not return a valid token expiration.");
  return {access,refresh:typeof data.refresh_token==="string"?data.refresh_token:undefined,expiresAt:new Date(Date.now()+expires*1000).toISOString(),scopes:typeof data.scope==="string"?data.scope.split(" "):c.scopes};
}
export async function completeOAuth(p:Provider,actor:MarketplaceActor,state:string,browser:string,code:string) {
  const owner=await requireMarketplaceActor(actor,"manage",p);
  requireConfiguration(p);const db=marketplaceDatabase();
  if(state.length>200||code.length>10000||!state||!browser||!code)throw new ProviderFailure("oauth_state","OAuth request is missing or invalid.");
  // DELETE ... RETURNING consumes exactly once even across concurrent callbacks.
  const {data,error}=await db.from("marketplace_oauth_states").delete().eq("state_hash",digest(state)).eq("user_id",owner).eq("marketplace",p).eq("environment",environment(p)).eq("browser_hash",digest(browser)).gt("expires_at",new Date().toISOString()).select().maybeSingle();
  if(error||!data||!validOAuthState({expected:data.state_hash,received:state,owner:data.user_id,signedInOwner:owner,expiresAt:data.expires_at}))throw new ProviderFailure("oauth_state","OAuth state expired, was already used, or does not match this signed-in browser.");
  const verifier=decryptToken(data.encrypted_verifier,process.env.MARKETPLACE_TOKEN_ENCRYPTION_KEY!,`oauth:${owner}:${p}:${data.state_hash}`);
  return exchangeTokens(actor,p,{code,verifier});
}
export const oauthCookie=(p:Provider)=>`crosslisting-oauth-${p}`;
export function oauthCookieOptions(){return {httpOnly:true,secure:appOrigin().startsWith("https:"),sameSite:"lax" as const,path:"/api/marketplaces",maxAge:600};}
