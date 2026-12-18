import { EdgeCache, handle } from "./app.ts";
import type { Env } from "./env.ts";
import { LatestVersion, validRepo } from "./version.ts";

export { Store } from "./store.ts";

const cache = new EdgeCache();
const latest = new LatestVersion((request) => fetch(request));
let repo: Promise<string | null> | null = null;

// public/build-info.json, written at build time by scripts/fetch-panel.mjs.
async function buildRepo(env: Env, url: string): Promise<string | null> {
  const response = await env.ASSETS.fetch(new Request(new URL("/build-info.json", url)));
  if (!response.ok) return null;
  const body: unknown = await response.json().catch(() => null);
  const value = typeof body === "object" && body !== null && "repo" in body ? body.repo : null;
  return validRepo(value) ? value : null;
}
const nowSeconds = () => Math.floor(Date.now() / 1000);

export default {
  fetch(request, env, ctx) {
    return handle(request, {
      backend: env.STORE.getByName("main"),
      dashboardPassword: env.DASHBOARD_PASSWORD ?? "",
      nowSeconds,
      upstream: (upstream) => fetch(upstream),
      panel: (panelRequest) => env.ASSETS.fetch(new Request(new URL("/management.html", panelRequest.url))),
      cache,
      latestVersion: () => latest.get(),
      repo: () => (repo ??= buildRepo(env, request.url).catch(() => null)),
      waitUntil: (promise) => ctx.waitUntil(promise),
    });
  },
} satisfies ExportedHandler<Env>;
