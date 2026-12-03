import { type NextRequest } from "next/server";
import { isProvider } from "@/lib/connectors/server/configuration";
import { handleWebhook,ebayChallenge } from "@/lib/connectors/server/webhooks";
import { readBoundedText } from "@/lib/connectors/server/request";
import { ProviderFailure } from "@/lib/connectors/contracts";
import { uuidPattern } from "@/lib/listing/submission";

export const runtime="nodejs";
type Context={params:Promise<{provider:string;connection:string}>};
export async function GET(request:NextRequest,context:Context) {
  const {provider,connection}=await context.params;
  if(provider!=="ebay"||!uuidPattern.test(connection))return new Response(null,{status:404});
  try{return Response.json({challengeResponse:ebayChallenge(connection,request.nextUrl.searchParams.get("challenge_code")||"")},{headers:{"Cache-Control":"no-store"}});}
  catch{return new Response(null,{status:404});}
}
export async function POST(request:NextRequest,context:Context) {
  const {provider,connection}=await context.params;
  if(!isProvider(provider)||!uuidPattern.test(connection))return new Response(null,{status:404});
  try {await handleWebhook(provider,connection,await readBoundedText(request,1048576),request.headers);return new Response(null,{status:204});}
  catch(error){return new Response(null,{status:error instanceof ProviderFailure&&error.code==="invalid_signature"?401:503,headers:{"Cache-Control":"no-store"}});}
}
