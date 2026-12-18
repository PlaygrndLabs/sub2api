import type { Cpa } from "./cpa.ts";

export interface Env {
  readonly CPA: DurableObjectNamespace<Cpa>;
  readonly STATE: R2Bucket;
  readonly LOGIN_LIMIT: RateLimit;
  readonly MANAGEMENT_KEY?: string;
  readonly DASHBOARD_PASSWORD?: string;
  // Set by scripts/deploy-config.mjs: the install's own GitHub repository ("owner/name").
  readonly SUB2API_REPO?: string;
}
