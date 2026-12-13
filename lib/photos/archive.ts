// ZIP "store" format: browser/server compatible, no compression dependency.
function crc32(bytes:Uint8Array){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
export function photoArchive(files:{name:string;bytes:Uint8Array}[]) {
  if(files.length>12)throw new Error("Keep at most 12 photos.");
  return zipArchive(files);
}
// Bounded multi-item archives reuse the exact ZIP format used by photo exports.
export function zipArchive(files:{name:string;bytes:Uint8Array}[]) {
  if(files.length>288||new Set(files.map(f=>f.name.toLowerCase())).size!==files.length)throw new Error("Too many files or duplicate archive filenames.");
  const chunks:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0;
  for(const file of files){
    if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(file.name)||/[\r\n]/.test(file.name))throw new Error("Unsafe archive filename");
    const name=new TextEncoder().encode(file.name),crc=crc32(file.bytes),header=new Uint8Array(30+name.length),h=new DataView(header.buffer);
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,33,true);h.setUint32(14,crc,true);h.setUint32(18,file.bytes.length,true);h.setUint32(22,file.bytes.length,true);h.setUint16(26,name.length,true);header.set(name,30);
    const directory=new Uint8Array(46+name.length),d=new DataView(directory.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,file.bytes.length,true);d.setUint32(24,file.bytes.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);directory.set(name,46);
    chunks.push(header,file.bytes);central.push(directory);offset+=header.length+file.bytes.length;
  }
  const directoryLength=central.reduce((n,c)=>n+c.length,0),end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,directoryLength,true);e.setUint32(16,offset,true);
  chunks.push(...central,end);const result=new Uint8Array(offset+directoryLength+22);let position=0;for(const chunk of chunks){result.set(chunk,position);position+=chunk.length;}return result;
}
export function orderedPhotoName(index:number,path:string) {const extension=path.match(/\.(jpe?g|png|webp)$/i)?.[1].toLowerCase()??path.match(/^data:image\/(png|webp);/i)?.[1].toLowerCase()??"jpg";return `${String(index+1).padStart(2,"0")}-${index===0?"preview":"photo"}.${extension}`;}
