// Checks commits before they go public: commit dates must be UTC, commit messages carry no
// co-author or AI session lines, and no added line or message matches a private term.
//
//   node scripts/privacy-check.mjs <git rev-list args>     e.g. origin/main..HEAD
//
// PRIVACY_TERMS_FILE names a file outside the repo with one term per line (`regex:` prefix for
// a pattern, `#` for a comment). Without it only the date and trailer checks run.
// PRIVACY_PR_TEXT, when set, is checked too (a pull request's title and body).
// PRIVACY_DATES=warn reports non-UTC dates without failing (pull requests from forks).
// Output names the file, line and term number, never the matched text.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const TRAILER = /^(co-authored-by|claude-session):/im;
const SESSION_LINK = /claude\.ai\/code\/(session_|project\/)/i;

export function loadTerms(text) {
  const terms = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) return;
    // Every term is case-insensitive, so a leading (?i) from other regex dialects is dropped.
    const source = line.startsWith("regex:") ? line.slice(6).replace(/^\(\?i\)/, "") : line.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let pattern;
    try {
      pattern = new RegExp(source, "i");
    } catch {
      throw new Error(`private term #${index + 1} is not a valid regular expression`);
    }
    terms.push({ number: index + 1, pattern });
  });
  return terms;
}

export function matchTerms(text, terms) {
  return terms.filter((term) => term.pattern.test(text)).map((term) => term.number);
}

export function checkText(label, text, terms) {
  const problems = [];
  if (SESSION_LINK.test(text)) problems.push(`${label}: has an AI session or project link`);
  for (const number of matchTerms(text, terms)) problems.push(`${label}: matches private term #${number}`);
  return problems;
}

// `date` is git's raw format: "<unix seconds> <offset>".
export function checkCommit({ sha, authorDate, committerDate, message }, terms) {
  const id = sha.slice(0, 7);
  const dates = [];
  if (!/ \+0000$/.test(authorDate)) dates.push(`commit ${id}: author date is not UTC (commit with TZ=UTC)`);
  if (!/ \+0000$/.test(committerDate)) dates.push(`commit ${id}: committer date is not UTC (commit with TZ=UTC)`);
  const problems = [];
  if (TRAILER.test(message)) problems.push(`commit ${id}: message has a co-author or session trailer`);
  problems.push(...checkText(`commit ${id} message`, message, terms));
  return { dates, problems };
}

// Added lines of a unified diff (git diff -U0), checked line by line against the terms.
export function checkAddedLines(diff, terms, label = "") {
  const problems = [];
  let file = "";
  let line = 0;
  for (const text of diff.split("\n")) {
    if (text.startsWith("+++ ")) {
      const name = text.slice(4).replace(/^b\//, "");
      // A path that matches a term is reported without the path, so the log never shows it.
      const hits = matchTerms(name, terms);
      for (const number of hits) problems.push(`${label}a file or folder name matches private term #${number}`);
      file = hits.length > 0 ? "(file name hidden)" : name;
    } else if (text.startsWith("@@")) {
      line = Number(/\+(\d+)/.exec(text)?.[1] ?? 0);
    } else if (text.startsWith("+")) {
      for (const number of matchTerms(text.slice(1), terms)) problems.push(`${label}${file}:${line} matches private term #${number}`);
      line++;
    }
  }
  return problems;
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

function run(revArgs) {
  const termsFile = process.env.PRIVACY_TERMS_FILE;
  const terms = termsFile ? loadTerms(readFileSync(termsFile, "utf8")) : [];
  if (!termsFile) console.log("PRIVACY_TERMS_FILE is not set: checking dates and trailers only.");

  const problems = [];
  const dateProblems = [];
  const log = git(["log", "--format=%H%x00%ad%x00%cd%x00%B%x1e", "--date=raw", ...revArgs]);
  for (const record of log.split("\x1e")) {
    const [sha, authorDate, committerDate, message] = record.replace(/^\n/, "").split("\x00");
    if (sha === undefined || sha === "" || message === undefined) continue;
    const result = checkCommit({ sha, authorDate: authorDate ?? "", committerDate: committerDate ?? "", message }, terms);
    dateProblems.push(...result.dates);
    problems.push(...result.problems);
    if (terms.length > 0) {
      const diff = git(["diff-tree", "-p", "-U0", "--no-color", "--no-ext-diff", "--root", "--no-commit-id", "-r", sha]);
      problems.push(...checkAddedLines(diff, terms, `commit ${sha.slice(0, 7)} `));
    }
  }
  if (process.env.PRIVACY_PR_TEXT) problems.push(...checkText("pull request text", process.env.PRIVACY_PR_TEXT, terms));

  const warnDates = process.env.PRIVACY_DATES === "warn";
  for (const problem of dateProblems) console.log(`${warnDates ? "warning" : "error"}: ${problem}`);
  for (const problem of problems) console.log(`error: ${problem}`);
  const failed = problems.length + (warnDates ? 0 : dateProblems.length);
  if (failed > 0) {
    console.log(`\n${failed} privacy problem(s). Fix them before pushing.`);
    process.exit(1);
  }
  console.log("Privacy check passed.");
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const revArgs = process.argv.slice(2);
  if (revArgs.length === 0) {
    console.error("usage: node scripts/privacy-check.mjs <git rev-list args>, e.g. origin/main..HEAD");
    process.exit(2);
  }
  run(revArgs);
}
