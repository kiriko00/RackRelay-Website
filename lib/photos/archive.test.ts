import test from "node:test";
import assert from "node:assert/strict";
import { photoArchive,orderedPhotoName } from "./archive";
test("ordered photo ZIP stores valid CRCs, filenames and central directory offsets",()=>{
  const zip=photoArchive([{name:"01-preview.jpg",bytes:new TextEncoder().encode("123456789")},{name:"02-photo.png",bytes:new Uint8Array([1,2,3])}]),v=new DataView(zip.buffer);
  assert.equal(v.getUint32(0,true),0x04034b50);assert.equal(v.getUint32(14,true),0xcbf43926);
  const end=zip.length-22;assert.equal(v.getUint32(end,true),0x06054b50);assert.equal(v.getUint16(end+8,true),2);
  const directory=v.getUint32(end+16,true);assert.equal(v.getUint32(directory,true),0x02014b50);assert.equal(v.getUint32(directory+42,true),0);
  const text=new TextDecoder().decode(zip);assert(text.indexOf("01-preview.jpg")<text.indexOf("02-photo.png"));
  assert.equal(orderedPhotoName(0,"owner/item/a.webp"),"01-preview.webp");assert.equal(orderedPhotoName(4,"owner/item/a.jpg"),"05-photo.jpg");
  assert.equal(orderedPhotoName(0,"data:image/png;base64,TEST_ONLY"),"01-preview.png");
  assert.throws(()=>photoArchive([{name:"../private.jpg",bytes:new Uint8Array()}]),/Unsafe/);
});
