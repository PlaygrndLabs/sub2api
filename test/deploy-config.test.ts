import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deployConfig, stripJsonc } from "../scripts/deploy-config.mjs";
import { githubRepo, repoFromUrl } from "../worker/scripts/build-info.mjs";
import { keepNames } from "../worker/scripts/keep-names.mjs";

const wrangler = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");

describe("deploy-config", () => {
  it("keeps the live install's container app sub2api", () => {
    const config = deployConfig(wrangler);
    expect(config.name).toBe("sub2api");
    expect(config.containers?.map((c) => c.name)).toEqual(["sub2api"]);
    expect(config).toMatchObject({ main: "src/index.ts", r2_buckets: [{ bucket_name: "sub2api" }] });
  });

  it("names the container app after the Worker a Deploy button copy chose", () => {
    const config = deployConfig(wrangler.replace('"name": "sub2api",', '"name": "sub2api-test",'));
    expect(config.name).toBe("sub2api-test");
    expect(config.containers?.[0]?.name).toBe("sub2api-test");
  });

  it("follows the Worker name Workers Builds deploys under", () => {
    const config = deployConfig(wrangler, "sub2api-test");
    expect(config.name).toBe("sub2api-test");
    expect(config.containers?.[0]?.name).toBe("sub2api-test");
  });

  it("reads comments and trailing commas but leaves strings alone", () => {
    const text = '{\n  // note\n  "name": "a//b", /* x */ "url": "http://h/*y*/",\n  "list": [1, 2,],\n  "q": "say \\"hi\\" //",\n}';
    expect(JSON.parse(stripJsonc(text))).toEqual({ name: "a//b", url: "http://h/*y*/", list: [1, 2], q: 'say "hi" //' });
  });
});

describe("install repository", () => {
  it("records the install's own repository for the update button", () => {
    expect(deployConfig(wrangler, undefined, "someone/my-gateway").vars).toEqual({ SUB2API_REPO: "someone/my-gateway" });
    expect(deployConfig(wrangler, undefined, null).vars).toBeUndefined();
  });

  it("takes owner and name from Actions or the clone, never a token", () => {
    expect(githubRepo({ GITHUB_REPOSITORY: "someone/my-gateway" }, () => "")).toBe("someone/my-gateway");
    expect(githubRepo({}, () => "https://x-access-token:secret@github.com/someone/my-gateway.git\n")).toBe("someone/my-gateway");
    expect(githubRepo({}, () => "git@github.com:someone/my-gateway.git")).toBe("someone/my-gateway");
    expect(githubRepo({}, () => "https://gitlab.com/someone/my-gateway.git")).toBeNull();
    expect(githubRepo({}, () => "")).toBeNull();
    expect(repoFromUrl("https://github.com/a/..")).toBeNull();
  });
});

describe("keep-names", () => {
  it("keeps the copy's Worker and bucket names over the new file's", () => {
    const before = wrangler.replace('"name": "sub2api",', '"name": "my-gw",').replace('"bucket_name": "sub2api"', '"bucket_name": "my-bucket"');
    const after = `// new comment\n${wrangler.replace('"compatibility_date"', '"new_key": 1,\n  "compatibility_date"')}`;
    const kept = keepNames(before, after);
    const config = deployConfig(kept);
    expect(config.name).toBe("my-gw");
    expect(config).toMatchObject({ new_key: 1, r2_buckets: [{ bucket_name: "my-bucket" }] });
    expect(kept.startsWith("// new comment\n")).toBe(true);
  });

  it("changes nothing when the names already match", () => {
    expect(keepNames(wrangler, wrangler)).toBe(wrangler);
  });
});
