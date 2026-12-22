import { ProviderFailure, record, type HttpTransport } from "./contracts";

// No raw bodies/errors are logged or exposed. Fixed provider origins only;
// redirects are rejected so credentials cannot be forwarded to a different host.
export async function providerRequest(http: HttpTransport, url: string, init: RequestInit = {}) {
  let response: Response;
  try { response = await http(url, { ...init, cache:"no-store", redirect:"error", signal:AbortSignal.timeout(25000) }); }
  catch { throw new ProviderFailure("transport_uncertain", "The provider response was not received. Check external status before retrying.", false, init.method !== "GET"); }
  const raw = await response.text();
  let parsed: unknown;
  try { parsed = raw ? JSON.parse(raw) : {}; } catch { parsed = {}; }
  if (!response.ok) {
    // Error identifiers are provider-controlled too; an upstream service can
    // echo a credential in any field. Persist/return only our fixed status code.
    const code = response.status === 401 ? "authentication_required" : response.status === 403 ? "provider_access_denied" : response.status === 429 ? "rate_limited" : `provider_http_${response.status}`;
    throw new ProviderFailure(code, response.status === 401 ? "Reconnect this marketplace; authorization has expired or was revoked." : response.status === 429 ? "Provider rate limit reached. Retry later." : `Provider rejected the operation (HTTP ${response.status}). Check category, policy, eligibility, and account setup.`, response.status===429 || response.status>=500, response.status>=500 && init.method!=="GET");
  }
  return record(parsed);
}
export function json(body: unknown): Pick<RequestInit,"body"|"headers"> {
  return { body:JSON.stringify(body), headers:{"Content-Type":"application/json"} };
}
