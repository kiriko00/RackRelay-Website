// Local visual review only. Invokes the reviewed, unchanged Taste Skill shooter
// sequentially with an empty credential environment and disposable Chrome profile.
import { spawnSync } from "node:child_process";
import { resolve, join } from "node:path";
import { mkdirSync } from "node:fs";

const [originArg, outputArg, chromeArg] = process.argv.slice(2);
const origin = new URL(originArg || "http://localhost:3000");
if (origin.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)) throw new Error("Use a local HTTP application origin.");
if (!outputArg || !chromeArg) throw new Error("Provide output directory and an isolated Chrome executable path.");
const output = resolve(outputArg);
mkdirSync(output, { recursive: true });
const pages = [
  ["landing", "/", [1440, 1024, 768, 390]],
  ["dashboard", "/demo", [1440, 1024, 768, 390]],
  ["inventory", "/demo/inventory", [1440, 1024, 768, 390]],
  ["editor", "/demo/inventory/bag/edit", [1440, 1024, 768, 390]],
  ["marketplaces", "/demo/marketplaces", [1440, 390]],
  ["sales", "/demo/sales", [1440, 390]],
  ["settings", "/demo/settings", [1440, 390]],
  ["listing", "/demo/inventory/bag", [1440, 390]],
  ["sign-in", "/sign-in", [1440, 390]],
];
for (const [name, path, widths] of pages) for (const width of widths) {
  const result = spawnSync(process.execPath, [
    resolve(".agents/skills/design-taste-frontend/scripts/shoot.mjs"),
    "--url", new URL(path, origin).href, "--w", String(width), "--no-tiles",
    "--out", join(output, `${name}-${width}.png`), "--profile", `/tmp/crosslisting-taste-${process.pid}-${name}-${width}`,
  ], { stdio: "inherit", env: { PATH: process.env.PATH || "/usr/bin:/bin", TMPDIR: "/tmp", CHROME_PATH: resolve(chromeArg) }, timeout: 120000 });
  if (result.status !== 0) {
    console.error(`Capture failed: ${name} at ${width}px (${result.error?.message || result.signal || result.status}).`);
    process.exit(result.status || 1);
  }
}
