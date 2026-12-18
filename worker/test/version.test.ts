import { describe, expect, it } from "vitest";
import rootPackage from "../../package.json" with { type: "json" };
import workerPackage from "../package.json" with { type: "json" };
import { badgeLinks, versionBadgeScript } from "../src/version-badge.ts";
import { LATEST_URL, LatestVersion, VERSION, compareVersions, updateFor, validRepo, validVersion } from "../src/version.ts";


describe("version", () => {
  it("is one release number shared by both installs", () => {
    expect(validVersion(VERSION)).toBe(true);
    expect(workerPackage.version).toBe(VERSION);
    expect(rootPackage.version).toBe(VERSION);
  });

  it("accepts only plain release numbers", () => {
    for (const good of ["0.0.1", "1.2.3", "10.20.30"]) expect(validVersion(good)).toBe(true);
    for (const bad of ["1.2", "v1.2.3", "1.2.3-beta", "1.2.3<script>", " 1.2.3", 123, null]) expect(validVersion(bad)).toBe(false);
  });

  it("compares numerically, not as text", () => {
    expect(compareVersions("1.10.0", "1.9.9")).toBe(1);
    expect(compareVersions("1.0.0", "1.0.1")).toBe(-1);
    expect(compareVersions("2.0.0", "2.0.0")).toBe(0);
    expect(compareVersions("x", "1.0.0")).toBeNull();
    expect(updateFor("1.0.1", "1.0.0")).toBe("1.0.1");
    expect(updateFor("1.0.0", "1.0.0")).toBeNull();
    expect(updateFor("0.9.0", "1.0.0")).toBeNull();
    expect(updateFor(null, "1.0.0")).toBeNull();
  });
});

describe("LatestVersion", () => {
  function setup(answers: (() => Response | Promise<Response>)[]) {
    let now = 0;
    const seen: Request[] = [];
    const latest = new LatestVersion(
      async (request) => {
        seen.push(request);
        const answer = answers.shift();
        if (answer === undefined) throw new Error("no more answers");
        return answer();
      },
      () => now,
    );
    return { latest, seen, advance: (ms: number) => (now += ms) };
  }

  it("reads main once every 6 hours and shares a lookup in flight", async () => {
    const { latest, seen, advance } = setup([() => Response.json({ version: "1.2.0" }), () => Response.json({ version: "1.3.0" })]);
    expect(await Promise.all([latest.get(), latest.get()])).toEqual(["1.2.0", "1.2.0"]);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.url).toBe(LATEST_URL);
    advance(6 * 3600_000 - 1);
    expect(await latest.get()).toBe("1.2.0");
    advance(1);
    expect(await latest.get()).toBe("1.3.0");
    expect(seen).toHaveLength(2);
  });

  it("keeps the last answer when GitHub fails, and retries after 15 minutes", async () => {
    const { latest, seen, advance } = setup([
      () => Response.json({ version: "1.2.0" }),
      () => new Response("down", { status: 503 }),
      () => Promise.reject(new Error("timeout")),
      () => Response.json({ version: "1.2.1" }),
    ]);
    expect(await latest.get()).toBe("1.2.0");
    advance(6 * 3600_000);
    expect(await latest.get()).toBe("1.2.0");
    advance(15 * 60_000);
    expect(await latest.get()).toBe("1.2.0");
    advance(15 * 60_000);
    expect(await latest.get()).toBe("1.2.1");
    expect(seen).toHaveLength(4);
  });

  it("ignores bodies that are not a plain release number", async () => {
    for (const body of [{ version: "<img src=x onerror=alert(1)>" }, { version: 2 }, {}, null]) {
      expect(await setup([() => Response.json(body)]).latest.get()).toBeNull();
    }
    expect(await setup([() => new Response("not json")]).latest.get()).toBeNull();
    expect(await setup([() => new Response(`{"version":"9.9.9","pad":"${"a".repeat(20_000)}"}`)]).latest.get()).toBeNull();
  });
});

describe("version badge", () => {
  it("always shows the version and our GitHub, and the update only when main is newer", () => {
    expect(badgeLinks(null, "container", null, "1.0.0")).toMatchObject({ current: "1.0.0", next: null, github: "https://github.com/PlaygrndLabs/sub2api" });
    expect(badgeLinks("1.0.0", "container", null, "1.0.0")?.next).toBeNull();
    expect(badgeLinks("0.9.0", "worker", null, "1.0.0")?.next).toBeNull();
    expect(badgeLinks("1.1.0", "worker", null, "1.0.0")).toMatchObject({ next: "1.1.0", notes: "https://github.com/PlaygrndLabs/sub2api/releases/tag/v1.1.0" });
    expect(versionBadgeScript(null, "container", null, "1.0.0")).toContain('"current":"1.0.0","next":null');
    expect(versionBadgeScript("1.1.0", "container", null, "bad")).toBe("");
  });

  it("sends Update now to the install's own update workflow, else to the written steps", () => {
    expect(badgeLinks("1.1.0", "container", "someone/my-gateway", "1.0.0")?.update).toBe("https://github.com/someone/my-gateway/actions/workflows/update.yml");
    expect(badgeLinks("1.1.0", "container", null, "1.0.0")?.update).toBe("https://github.com/PlaygrndLabs/sub2api#update");
    expect(badgeLinks("1.1.0", "worker", null, "1.0.0")?.update).toContain("/worker/README.md#update");
    expect(badgeLinks("1.1.0", "worker", "PlaygrndLabs/sub2api", "1.0.0")?.update).toContain("/worker/README.md#update");
    expect(badgeLinks("1.1.0", "worker", "evil/x\"><script>", "1.0.0")?.update).toContain("/worker/README.md#update");
  });

  it("builds the badge from text nodes, never from markup", () => {
    const script = versionBadgeScript("1.1.0", "container", "someone/my-gateway", "1.0.0");
    expect(script).toContain("textContent");
    expect(script).not.toContain("innerHTML");
    expect(script).not.toContain("</");
  });

  it("accepts only GitHub owner/name pairs", () => {
    for (const good of ["someone/my-gateway", "Some-Org/sub2api.fork", "a/b_c"]) expect(validRepo(good)).toBe(true);
    for (const bad of ["someone", "a/b/c", "-x/y", "a/..", "a/b c", "a/<b>", null]) expect(validRepo(bad)).toBe(false);
  });
});
