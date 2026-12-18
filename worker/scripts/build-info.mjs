// Finds the GitHub repository an install is built from ("owner/name"), so the dashboard's
// "Update now" button can open that repository's update workflow. GitHub Actions names it in
// GITHUB_REPOSITORY; Workers Builds builds a clone whose origin points at it. Only owner and name
// are kept: a clone URL can carry a token, which is never stored or printed.
import { execFileSync } from "node:child_process";

const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;

export function repoFromUrl(url) {
  const match = /github\.com[/:]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec((url ?? "").trim());
  if (match === null) return null;
  const repo = `${match[1]}/${match[2]}`;
  return REPO.test(repo) && !/\/\.\.?$/.test(repo) ? repo : null;
}

export function githubRepo(env = process.env, originUrl = readOrigin) {
  const fromActions = env.GITHUB_REPOSITORY ?? "";
  if (REPO.test(fromActions)) return fromActions;
  return repoFromUrl(originUrl());
}

function readOrigin() {
  try {
    return execFileSync("git", ["config", "--get", "remote.origin.url"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
}
