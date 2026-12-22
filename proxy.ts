import { NextResponse, type NextRequest } from "next/server";
import { isIsolatedPublicRoute } from "@/lib/auth/routes";
import { captchaSiteKey, portfolioOnly } from "@/lib/release";
import { updateSession } from "@/lib/supabase/proxy";

function storageImageSource() {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return url.protocol === "https:" && !url.username && !url.password ? " " + url.origin : "";
  } catch {
    return "";
  }
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const headers = new Headers(request.headers);
  const production = process.env.NODE_ENV === "production";
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const authPath = ["/sign-in", "/sign-up", "/forgot-password", "/reset-password"].includes(path);
  const turnstile = !portfolioOnly() && captchaSiteKey() ? " https://challenges.cloudflare.com" : "";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${turnstile}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${storageImageSource()}`,
    "font-src 'self'",
    `connect-src 'self'${turnstile}`,
    `frame-src ${turnstile.trim() || "'none'"}`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
  // Next consumes this request header to apply the nonce to framework scripts.
  // Development uses React's debugging runtime and has no production CSP.
  if (production) headers.set("Content-Security-Policy", policy);
  const publicPath = isIsolatedPublicRoute(path);
  const blocked = portfolioOnly() && !publicPath && !authPath;
  let response: NextResponse;
  if (!portfolioOnly() && (path === "/demo" || path.startsWith("/demo/")) && path !== "/demo/README.md") {
    response = NextResponse.redirect(new URL("/", request.url));
  } else if (blocked && (path.startsWith("/api/") || request.method !== "GET")) {
    response = new NextResponse(null, { status: 401 });
  } else if (blocked) {
    response = NextResponse.redirect(new URL("/sign-in", request.url));
  } else if (publicPath || portfolioOnly()) {
    response = NextResponse.next({ request: { headers } });
  } else {
    response = await updateSession(request, headers);
  }

  if (production) response.headers.set("Content-Security-Policy", policy);
  if (production && request.nextUrl.protocol === "https:") {
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  }
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  if (path !== "/" && path !== "/privacy" && path !== "/terms" && path !== "/robots.txt") {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico$|icon\\.svg$|opengraph-image\\.png$|demo/[^/]+\\.jpg$|marketplaces/[^/]+\\.(?:svg|png)$).*)"],
};
