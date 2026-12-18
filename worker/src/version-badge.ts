import { UPDATE_GUIDE, UPSTREAM_REPO, UPSTREAM_URL, VERSION, updateFor, validRepo, validVersion } from "./version.ts";

export type Install = keyof typeof UPDATE_GUIDE;

// The workflow each install's own repository runs to update itself (.github/workflows/update.yml,
// and worker/.github/workflows/update.yml for Workers-only copies, whose root is worker/).
export const UPDATE_WORKFLOW = "update.yml";

export interface BadgeLinks {
  readonly current: string;
  readonly next: string | null;
  readonly update: string;
  readonly notes: string;
  readonly github: string;
}

// Where each link goes. "Update now" opens the update workflow in the install's own repository when
// the build found it, else the written update steps. The upstream repository updates by merging.
export function badgeLinks(latest: string | null, install: Install, repo: string | null, current: string = VERSION): BadgeLinks | null {
  if (!validVersion(current)) return null;
  const next = updateFor(latest, current);
  const own = validRepo(repo) && repo.toLowerCase() !== UPSTREAM_REPO.toLowerCase() ? repo : null;
  return {
    current,
    next,
    update: own === null ? UPDATE_GUIDE[install] : `https://github.com/${own}/actions/workflows/${UPDATE_WORKFLOW}`,
    notes: next === null ? `${UPSTREAM_URL}/releases` : `${UPSTREAM_URL}/releases/tag/v${next}`,
    github: UPSTREAM_URL,
  };
}

const GITHUB_ICON =
  "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z";

const CSS = `#sub2api-badge{position:fixed;left:12px;bottom:12px;z-index:2147483000;font:12px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;color:inherit}
#sub2api-badge a{color:inherit}
#sub2api-badge .s2a-pill{display:flex;align-items:center;gap:8px;width:192px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(127,127,127,.25);background:linear-gradient(rgba(127,127,127,.08),rgba(127,127,127,.08)),var(--s2a-bg,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#sub2api-badge .s2a-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
#sub2api-badge .s2a-muted{opacity:.7}
#sub2api-badge .s2a-gh{margin-left:auto;display:flex;align-items:center;gap:4px;opacity:.75;text-decoration:none;white-space:nowrap}
#sub2api-badge .s2a-gh:hover,#sub2api-badge .s2a-muted:hover{opacity:1}
#sub2api-badge .s2a-dot{width:8px;height:8px;border-radius:50%;background:#2f9e6e;flex:none}
#sub2api-badge .s2a-open{border:0;background:none;color:inherit;font:inherit;padding:0;cursor:pointer;display:flex;align-items:center;gap:6px}
#sub2api-badge .s2a-card{width:240px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:14px;border-radius:12px;border:1px solid rgba(127,127,127,.3);background:linear-gradient(rgba(127,127,127,.1),rgba(127,127,127,.1)),var(--s2a-bg,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 8px 24px rgba(0,0,0,.18)}
#sub2api-badge .s2a-row{display:flex;align-items:center;gap:8px}
#sub2api-badge .s2a-title{font-weight:600;font-size:13px}
#sub2api-badge .s2a-versions{margin:10px 0 12px;font-size:13px}
#sub2api-badge .s2a-new{font-weight:600}
#sub2api-badge .s2a-btn{display:inline-flex;align-items:center;padding:7px 12px;border-radius:999px;background:#1f6feb;color:#fff;text-decoration:none;font-weight:600}
#sub2api-badge .s2a-foot{margin-top:12px;padding-top:10px;border-top:1px solid rgba(127,127,127,.2)}
#sub2api-badge .s2a-x{margin-left:auto;border:0;background:none;color:inherit;opacity:.6;cursor:pointer;font-size:16px;line-height:1;padding:0}`;

// Runs in the signed-in dashboard only: the sign-in page names no product or version. Every value
// is a checked version, repository or fixed URL, passed as JSON and set through textContent and
// href, never parsed as markup. Hiding the card keeps the badge, with a dot, until the next version.
export function versionBadgeScript(latest: string | null, install: Install, repo: string | null = null, current: string = VERSION): string {
  const links = badgeLinks(latest, install, repo, current);
  if (links === null) return "";
  return `(() => {
  try {
    const d = ${JSON.stringify({ ...links, css: CSS, icon: GITHUB_ICON })};
    const KEY = "sub2api-update-hidden";
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
    const link = (cls, text, href) => { const a = el("a", cls, text); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; return a; };
    const github = () => {
      const a = link("s2a-gh", "", d.github);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("width", "14"); svg.setAttribute("height", "14"); svg.setAttribute("viewBox", "0 0 16 16"); svg.setAttribute("fill", "currentColor"); svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d.icon);
      svg.append(path);
      a.append(svg, document.createTextNode("GitHub"));
      return a;
    };
    const box = el("div");
    box.id = "sub2api-badge";
    const pill = () => {
      const p = el("div", "s2a-pill");
      if (d.next) {
        const open = el("button", "s2a-open");
        open.type = "button";
        open.title = "Update available";
        open.append(el("span", "s2a-dot"), el("span", "", "sub2api"), el("span", "s2a-mono s2a-muted", "v" + d.current));
        open.onclick = () => { localStorage.removeItem(KEY); render(); };
        p.append(open);
      } else {
        p.append(el("span", "", "sub2api"), el("span", "s2a-mono s2a-muted", "v" + d.current));
      }
      p.append(github());
      return p;
    };
    const card = () => {
      const c = el("div", "s2a-card");
      c.setAttribute("role", "status");
      const head = el("div", "s2a-row");
      const hide = el("button", "s2a-x", "\\u00d7");
      hide.type = "button";
      hide.setAttribute("aria-label", "Hide");
      hide.onclick = () => { localStorage.setItem(KEY, d.next); render(); };
      head.append(el("span", "s2a-dot"), el("span", "s2a-title", "Update available"), hide);
      const versions = el("div", "s2a-versions s2a-mono");
      versions.append(el("span", "s2a-muted", "v" + d.current), document.createTextNode("  \\u2192  "), el("span", "s2a-new", "v" + d.next));
      const actions = el("div", "s2a-row");
      actions.append(link("s2a-btn", "Update now", d.update), link("s2a-muted", "What\\u2019s new", d.notes));
      const foot = el("div", "s2a-row s2a-foot");
      foot.append(el("span", "s2a-muted", "sub2api"), github());
      c.append(head, versions, actions, foot);
      return c;
    };
    // Solid like the page behind it, whichever theme the dashboard is in.
    const paint = () => {
      const page = [document.body, document.documentElement].map((n) => getComputedStyle(n).backgroundColor).find((c) => c && c !== "transparent" && !/rgba\\(.*,\\s*0\\)$/.test(c));
      box.style.setProperty("--s2a-bg", page || "transparent");
    };
    const render = () => { box.replaceChildren(d.next && localStorage.getItem(KEY) !== d.next ? card() : pill()); paint(); };
    const show = () => {
      const style = el("style", "", d.css);
      document.head.append(style);
      document.body.append(box);
      render();
      new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    };
    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
  } catch {}
})();`;
}
