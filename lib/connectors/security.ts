import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual, verify } from "node:crypto";

// Only import from server modules or isolated tests. The server entry point is
// protected with server-only. Bind ciphertext to its owner/provider/purpose.
function key(value: string) {
  if (!/^[a-f\d]{64}$/i.test(value)) throw new Error("Marketplace encryption key must be 32 bytes encoded as hexadecimal.");
  return Buffer.from(value, "hex");
}
export function encryptToken(value: string, secret: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}
export function decryptToken(value: string, secret: string, context: string) {
  try {
    const [version, iv, tag, data, extra] = value.split(".");
    if (version !== "v1" || !iv || !tag || !data || extra) throw new Error();
    const decipher = createDecipheriv("aes-256-gcm", key(secret), Buffer.from(iv, "base64url"));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch { throw new Error("Stored marketplace credential could not be decrypted."); }
}
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export function ownedPhotoPath(path:string,owner:string,itemId:string) {
  const prefix=`${owner}/${itemId}/`;
  // A prefix alone is insufficient: Storage signing URLs can normalize '..',
  // encoded separators and URL metacharacters before the privileged request.
  const filename=path.slice(prefix.length);
  return path.startsWith(prefix)&&/^[A-Za-z0-9]/.test(filename)&&!/[^A-Za-z0-9._-]/.test(filename);
}
export function pkce() {
  const verifier = randomBytes(48).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
}
export function secureEqual(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function validOAuthState(input: { expected: string; received: string; owner: string; signedInOwner: string; expiresAt: string }, now = Date.now()) {
  return input.owner === input.signedInOwner && Date.parse(input.expiresAt) > now && secureEqual(input.expected, digest(input.received));
}
export function vintedSignature(method: string, path: string, body: string, access: string, signing: string, timestamp = Math.floor(Date.now()/1000)) {
  const hash = createHmac("sha256", signing).update(`${timestamp}.${method.toUpperCase()}.${path}.${access}.${body}`).digest("hex");
  return `t=${timestamp},v1=${hash}`;
}
export function verifyWebhook(body: string, timestamp: string | null, signature: string | null, secret: string, now = Date.now()) {
  if (!timestamp || !/^\d{10}$/.test(timestamp) || !signature || !/^[a-f\d]{64}$/i.test(signature)) return false;
  if (Math.abs(now/1000 - Number(timestamp)) > 300) return false;
  return secureEqual(createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex"), signature.toLowerCase());
}
export function verifyEtsyWebhook(body:string,headers:Headers,secret:string,now=Date.now()) {
  const event=headers.get("webhook-id"),timestamp=headers.get("webhook-timestamp"),signatures=headers.get("webhook-signature");
  if(!event||!timestamp||!/^\d{10}$/.test(timestamp)||!signatures||Math.abs(now/1000-Number(timestamp))>300||!secret.startsWith("whsec_"))return false;
  const expected=createHmac("sha256",Buffer.from(secret.slice(6),"base64")).update(`${event}.${timestamp}.${body}`).digest("base64");
  return signatures.split(" ").some(entry=>entry.startsWith("v1,")&&secureEqual(entry.slice(3),expected));
}
export function verifyEbayWebhook(body:string,signature:string,publicKey:{key:string;digest:string;algorithm:string}) {
  try {
    const header:unknown=JSON.parse(Buffer.from(signature,"base64").toString("utf8"));
    if(!header||typeof header!=="object"||!("signature" in header)||typeof header.signature!=="string")return false;
    // Use the algorithm/digest from the trusted official key response, not an
    // algorithm chosen by an untrusted incoming request.
    if(!["ECDSA","ecdsa"].includes(publicKey.algorithm)||!["SHA1","SHA256"].includes(publicKey.digest.toUpperCase()))return false;
    const base64=publicKey.key.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g,"");
    const key=`-----BEGIN PUBLIC KEY-----\n${base64.match(/.{1,64}/g)?.join("\n")}\n-----END PUBLIC KEY-----`;
    return verify(publicKey.digest.toLowerCase(),Buffer.from(body),key,Buffer.from(header.signature,"base64"));
  } catch{return false;}
}
