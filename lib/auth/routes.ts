export function isIsolatedPublicRoute(path: string) {
  return ["/", "/local", "/rack.webp", "/resale.webp", "/listing-view.webp", "/listing-mobile.webp", "/privacy", "/terms", "/robots.txt", "/opengraph-image", "/icon.svg"].includes(path)
    || path === "/demo" || path.startsWith("/demo/");
}
