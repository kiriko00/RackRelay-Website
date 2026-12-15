export function isIsolatedPublicRoute(path: string) {
  return ["/", "/privacy", "/terms", "/robots.txt", "/opengraph-image", "/icon.svg"].includes(path)
    || path === "/demo" || path.startsWith("/demo/");
}
