import { EdgeCache, handle } from "./app.ts";
import type { Env } from "./env.ts";
import { LatestVersion } from "./version.ts";

export { Store } from "./store.ts";

const cache = new EdgeCache();
const latest = new LatestVersion((request) => fetch(request));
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
      waitUntil: (promise) => ctx.waitUntil(promise),
    });
  },
} satisfies ExportedHandler<Env>;
