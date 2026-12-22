import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ProviderFailure,record,strings } from "@/lib/connectors/contracts";
import { isProvider,appOrigin } from "@/lib/connectors/server/configuration";
import { beginOAuth,oauthCookie,oauthCookieOptions } from "@/lib/connectors/server/oauth";
import { adapter,loadConnection,provision,disconnect,setupConnection,saveWebhookSecret } from "@/lib/connectors/server/connections";
import { operateListing,providerReview,publishItem,syncAll,drainDelisting } from "@/lib/connectors/server/operations";
import { readBoundedText } from "@/lib/connectors/server/request";
import { uuidPattern } from "@/lib/listing/submission";
import { authorizeMarketplaceUser } from "@/lib/connectors/server/authorization";
import { validManualUrl } from "@/lib/manual/marketplaces";

export const runtime="nodejs";
export async function POST(request:NextRequest) {
  const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
  if(request.headers.get("origin")!==request.nextUrl.origin)return reply({error:"Same-origin request required"},403);
  const user=await (await createClient()).auth.getClaims();
  if(user.error||!user.data?.claims.sub)return reply({error:"Sign in before changing marketplace settings."},401);
  const owner=user.data.claims.sub;
  try {
    const actor=await authorizeMarketplaceUser();
    const input=record(JSON.parse(await readBoundedText(request,20000)));
    const action=input.action,p=typeof input.provider==="string"&&isProvider(input.provider)?input.provider:null;
    let result:unknown;
    if(action==="manualListed"&&typeof input.listingId==="string"&&uuidPattern.test(input.listingId)&&input.confirmed===true&&typeof input.url==="string") {
      const db=await createClient();
      const found=await db.from("marketplace_listings").select("id,marketplace,inventory_items!inner(user_id)").eq("id",input.listingId).eq("inventory_items.user_id",owner).single();
      if(found.error)throw new ProviderFailure("ownership","Owned manual listing unavailable");
      const p=found.data.marketplace;
      const url=new URL(input.url);
      if(!validManualUrl(p,input.url))throw new ProviderFailure("manual_confirmation","Enter this marketplace’s official HTTPS listing URL.");
      const updated=await db.rpc("record_manual_listing",{p_listing:found.data.id,p_url:url.toString()});
      if(updated.error)throw new ProviderFailure("manual_save","Manual listing confirmation could not be saved");result={state:"Live — user confirmed, not API verified"};
    }
    else if(action==="manualRemoved"&&typeof input.listingId==="string"&&uuidPattern.test(input.listingId)&&input.confirmed===true){
      const db=await createClient();
      const removed=await db.rpc("confirm_manual_removal",{p_listing:input.listingId});
      if(removed.error)throw new ProviderFailure("manual_removal","Removal could not be saved. Confirm this is a pending manually managed listing and apply the manual-workflow migration.");
      result={state:"Removed — user confirmed, not API verified"};
    }
    else if(action==="sync")result=await syncAll(actor);
    else if(action==="retryDelisting"){
      if(input.listingId!==undefined&&(typeof input.listingId!=="string"||!uuidPattern.test(input.listingId)))throw new ProviderFailure("input","Invalid listing identifier");
      result=await drainDelisting(actor,undefined,input.listingId as string|undefined);
    }
    else if(["publishItem","updateItem","statusItem"].includes(String(action))&&typeof input.itemId==="string"&&uuidPattern.test(input.itemId))result=await publishItem(actor,input.itemId,action==="publishItem"?"publish":action==="updateItem"?"update":"status");
    else if(["review","publish","update","delist","status"].includes(String(action))&&typeof input.listingId==="string"&&uuidPattern.test(input.listingId))result=action==="review"?await providerReview(actor,input.listingId):await operateListing(actor,input.listingId,action as "publish"|"update"|"delist"|"status");
    else if(p&&action==="connect") {
      const oauth=await beginOAuth(p,actor);(await cookies()).set(oauthCookie(p),oauth.browser,oauthCookieOptions());result={authorizationUrl:oauth.url};
    } else if(p&&action==="disconnect"){await disconnect(actor,p);result={disconnected:true};}
    else if(p&&action==="provision")result=await provision(actor,p);
    else if(p&&action==="setup")result=await setupConnection(actor,p,strings(input.settings));
    else if(p&&action==="webhook") {
      const c=await loadConnection(actor,p),a=adapter(p);
      if(!a.registerWebhook)throw new ProviderFailure("manual_webhook","Configure this provider's webhook subscription in its official developer dashboard. See integration documentation.");
      const url=`${appOrigin()}/api/marketplaces/webhooks/${p}/${c.id}`;
      const hook=await a.registerWebhook(c,url);await saveWebhookSecret(actor,p,hook.id,hook.secret);result={registered:true,url};
    } else if(p&&action==="ontology") {
      const c=await loadConnection(actor,p),a=adapter(p);if(!a.ontology)throw new ProviderFailure("unsupported","Ontology is not available for this provider");
      result=await a.ontology(c);
    } else throw new ProviderFailure("input","Invalid marketplace action");
    revalidatePath("/","layout");return reply({result});
  } catch(error) {return reply({error:error instanceof ProviderFailure?error.message:"The marketplace operation could not be confirmed. Check its status before retrying."},400);}
}
