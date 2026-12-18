// Used by the update workflow (.github/workflows/update.yml). After sub2api's newest files replace a
// copy's own, this puts back the copy's Worker name and R2 bucket names in wrangler.jsonc, which the
// Deploy button may have changed. Comments and everything else stay as the new file has them.
// Usage: node keep-names.mjs <wrangler.jsonc before the update> <wrangler.jsonc now>
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const NAME = /^(\s*"name"\s*:\s*")([A-Za-z0-9._-]+)(")/m;
const BUCKET = /("bucket_name"\s*:\s*")([A-Za-z0-9._-]+)(")/g;

export function keepNames(before, after) {
  let text = after;
  const name = NAME.exec(before)?.[2];
  if (name !== undefined) text = text.replace(NAME, (_, start, _old, end) => `${start}${name}${end}`);
  const buckets = [...before.matchAll(BUCKET)].map((match) => match[2]);
  if (buckets.length > 0 && buckets.length === [...text.matchAll(BUCKET)].length) {
    let index = 0;
    text = text.replace(BUCKET, (_, start, _old, end) => `${start}${buckets[index++]}${end}`);
  }
  return text;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [beforePath, afterPath] = process.argv.slice(2);
  if (beforePath === undefined || afterPath === undefined) throw new Error("usage: keep-names.mjs <before> <after>");
  writeFileSync(afterPath, keepNames(readFileSync(beforePath, "utf8"), readFileSync(afterPath, "utf8")));
}
