import { cookies } from "next/headers";
import { NextResponse,type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { appOrigin,isProvider } from "@/lib/connectors/server/configuration";
import { completeOAuth,oauthCookie,oauthCookieOptions } from "@/lib/connectors/server/oauth";
import { saveConnection,setupConnection } from "@/lib/connectors/server/connections";
import { authorizeMarketplaceUser } from "@/lib/connectors/server/authorization";

export const runtime="nodejs";
export async function GET(request:NextRequest,{params}:{params:Promise<{provider:string}>}) {
  const {provider}=await params;
  if(!isProvider(provider))return new Response("Not found",{status:404});
  try {
    const store=await cookies(),browser=store.get(oauthCookie(provider))?.value||"";
    store.set(oauthCookie(provider),"",{...oauthCookieOptions(),maxAge:0});
    const identity=await (await createClient()).auth.getClaims();
    if(identity.error||!identity.data?.claims.sub)throw new Error();
    const actor=await authorizeMarketplaceUser();
    const token=await completeOAuth(provider,actor,request.nextUrl.searchParams.get("state")||"",browser,request.nextUrl.searchParams.get("code")||"");
    await saveConnection(actor,provider,token);
    let status="connected";
    try{const setup=await setupConnection(actor,provider);status=setup.state;}catch{status="setup_required";}
    const response=NextResponse.redirect(`${appOrigin()}/marketplaces?connection=${status}`);response.headers.set("Cache-Control","private, no-store");response.headers.set("Referrer-Policy","no-referrer");return response;
  } catch {
    // Never echo the URL, authorization code, or provider token response.
    const response=NextResponse.redirect(new URL("/marketplaces?connection=failed",request.nextUrl.origin));response.headers.set("Cache-Control","private, no-store");response.headers.set("Referrer-Policy","no-referrer");return response;
  }
}
