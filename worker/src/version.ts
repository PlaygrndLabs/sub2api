import packageJson from "../package.json" with { type: "json" };

// One version for both installs. Bump "version" in package.json and worker/package.json together
// (a test checks they match); merging that to main tags a release and shows installs the update.
export const VERSION: string = packageJson.version;

// The newest version is read from main, not from GitHub's API, which limits unsigned calls per IP.
export const LATEST_URL = "https://raw.githubusercontent.com/PlaygrndLabs/sub2api/main/worker/package.json";
export const UPSTREAM_REPO = "PlaygrndLabs/sub2api";
export const UPSTREAM_URL = `https://github.com/${UPSTREAM_REPO}`;
export const UPDATE_GUIDE = {
  container: `${UPSTREAM_URL}#update`,
  worker: `${UPSTREAM_URL}/blob/main/worker/README.md#update`,
} as const;

const PATTERN = /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/;
const MAX_BODY = 16_384;
const TIMEOUT_MS = 2_000;
const FRESH_MS = 6 * 3600_000;
const RETRY_MS = 15 * 60_000;

// Plain release numbers only ("1.2.3"), so whatever main holds can never put markup in a page.
export function validVersion(text: unknown): text is string {
  return typeof text === "string" && PATTERN.test(text);
}

// 1 when a is newer, -1 when older, 0 when equal; null when either is not a release number.
export function compareVersions(a: string, b: string): number | null {
  const left = PATTERN.exec(a);
  const right = PATTERN.exec(b);
  if (left === null || right === null) return null;
  for (let index = 1; index <= 3; index += 1) {
    const diff = Number(left[index]) - Number(right[index]);
    if (diff !== 0) return Math.sign(diff);
  }
  return 0;
}

// Looks the newest version up at most every 6 hours (15 minutes after a failure). A slow or failed
// lookup gives null, so the dashboard then just shows no notice.
export class LatestVersion {
  private value: string | null = null;
  private expiresAt = 0;
  private pending: Promise<string | null> | null = null;

  constructor(
    private readonly fetcher: (request: Request) => Promise<Response>,
    private readonly nowMs: () => number = Date.now,
  ) {}

  get(): Promise<string | null> {
    if (this.nowMs() < this.expiresAt) return Promise.resolve(this.value);
    this.pending ??= this.lookUp().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  private async lookUp(): Promise<string | null> {
    const found = await this.read().catch(() => null);
    this.expiresAt = this.nowMs() + (found === null ? RETRY_MS : FRESH_MS);
    if (found !== null) this.value = found;
    return this.value;
  }

  private async read(): Promise<string | null> {
    const response = await this.fetcher(new Request(LATEST_URL, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) }));
    if (!response.ok) return null;
    const text = await response.text();
    if (text.length > MAX_BODY) return null;
    const body: unknown = JSON.parse(text);
    const version = typeof body === "object" && body !== null && "version" in body ? body.version : null;
    return validVersion(version) ? version : null;
  }
}

// A GitHub "owner/name", as the build found it for the install's own repository.
export function validRepo(text: unknown): text is string {
  return typeof text === "string" && /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/.test(text) && !/\/\.\.?$/.test(text);
}

// The newer version when an install should update, else null.
export function updateFor(latest: string | null, current: string = VERSION): string | null {
  return latest !== null && compareVersions(latest, current) === 1 ? latest : null;
}
