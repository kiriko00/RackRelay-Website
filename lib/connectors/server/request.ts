import "server-only";
export async function readBoundedText(request:Request,max:number) {
  if(!request.body)throw new Error("Request body required");
  const reader=request.body.getReader(),chunks:Uint8Array[]=[];let length=0;
  for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();throw new Error("Request too large");}chunks.push(value);}
  return Buffer.concat(chunks).toString("utf8");
}
