import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PHOTO_BUCKET,uuidPattern } from "@/lib/listing/submission";
import { ownedPhotoPath } from "@/lib/connectors/security";
import { orderedPhotoName,photoArchive } from "@/lib/photos/archive";
export const runtime="nodejs";
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const db=await createClient(),identity=await db.auth.getClaims(),owner=identity.data?.claims.sub;
  const fail=(error:string,status:number)=>Response.json({error},{status,headers:{"Cache-Control":"private, no-store"}});
  if(identity.error||!owner)return fail("Sign in to download your photos.",401);
  const {id}=await params;if(!uuidPattern.test(id))return fail("Item not found.",404);
  const {data,error}=await db.from("inventory_items").select("id,item_photos(storage_path,sort_order)").eq("id",id).eq("user_id",owner).maybeSingle();
  if(error)return fail("Photos could not be loaded.",503);if(!data)return fail("Item not found.",404);
  const photos=[...data.item_photos].sort((a,b)=>a.sort_order-b.sort_order);
  if(!photos.length||photos.length>12||photos.some(p=>!ownedPhotoPath(p.storage_path,owner,id)))return fail("No downloadable ordered photos are available.",400);
  const index=request.nextUrl.searchParams.get("photo");
  if(index!==null&&(!/^\d+$/.test(index)||Number(index)>=photos.length))return fail("Photo not found.",404);
  const selected=index===null?photos:photos.filter((_p,i)=>i===Number(index)),files:{name:string;bytes:Uint8Array}[]=[];let total=0;
  for(const photo of selected){
    const file=await db.storage.from(PHOTO_BUCKET).download(photo.storage_path);if(file.error)return fail("A photo could not be downloaded. Retry this download.",503);
    total+=file.data.size;if(file.data.size>10*1024*1024||total>50*1024*1024)return fail("This set exceeds the 50 MB archive limit. Download each photo individually.",413);
    files.push({name:orderedPhotoName(photos.indexOf(photo),photo.storage_path),bytes:new Uint8Array(await file.data.arrayBuffer())});
  }
  const bytes=index===null?photoArchive(files):files[0].bytes;
  return new Response(new Blob([bytes.buffer as ArrayBuffer]),{headers:{"Content-Type":index===null?"application/zip":"application/octet-stream","Content-Disposition":`attachment; filename="${index===null?"ordered-photos.zip":files[0].name}"`,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
