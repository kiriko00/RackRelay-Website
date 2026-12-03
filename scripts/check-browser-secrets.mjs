// Inspect built public assets without reading any local environment files or
// real secret values. Build with these nonsecret canaries before running this.
import assert from "node:assert/strict";
import { readdir,readFile } from "node:fs/promises";
import { resolve } from "node:path";
const root=resolve(".next/static");
const forbidden=["CROSSLISTING_TEST_ONLY_SECRET_CANARY_20261202","abcdef9876543210".repeat(4),"SUPABASE_SECRET_KEY","MARKETPLACE_TOKEN_ENCRYPTION_KEY"];
let files=0;
async function inspect(directory) {
  for(const entry of await readdir(directory,{withFileTypes:true})) {
    const path=resolve(directory,entry.name);
    if(entry.isDirectory()){await inspect(path);continue;}
    const data=await readFile(path);files++;
    // Never print matched bytes. A future regression must not leak values in CI.
    assert(!forbidden.some(value=>data.includes(Buffer.from(value))),"Server-only secret marker found in a public browser asset");
  }
}
await inspect(root);assert(files>0,"Build browser assets first");
console.log(`Inspected ${files} public build assets: no server secret names or nonsecret canary values.`);
