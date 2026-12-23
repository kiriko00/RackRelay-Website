import "server-only";

export const portfolioOnly = () => process.env.RACKRELAY_PORTFOLIO_ONLY === "1";

export function publicSupportEmail() {
  const value = process.env.RACKRELAY_PRIVACY_EMAIL?.trim();
  return value && /^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(value) ? value : undefined;
}

export function siteOrigin() {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "");
    if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) return undefined;
    if (url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return url.origin;
  } catch { /* Missing or invalid deployment configuration. */ }
}

export function captchaSiteKey() {
  return !portfolioOnly() ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || undefined : undefined;
}

export const recoveryEnabled = () => Boolean(captchaSiteKey() && siteOrigin());
export const registrationEnabled = () =>
  process.env.RACKRELAY_ENABLE_REGISTRATION === "1" && recoveryEnabled() &&
  (process.env.RACKRELAY_PRIVATE_REQUESTS === "1" || Boolean(publicSupportEmail()));
