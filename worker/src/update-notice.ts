import { UPDATE_GUIDE, VERSION, updateFor, validVersion } from "./version.ts";

export type Install = keyof typeof UPDATE_GUIDE;

// A small note in the dashboard's corner when main has a newer version. Only signed-in owners see
// it: the sign-in page names no product or version. Closing it hides it until the next version.
// The versions are plain release numbers (validVersion) and go in through JSON and textContent.
export function updateNoticeScript(latest: string | null, install: Install, current: string = VERSION): string {
  const next = updateFor(latest, current);
  if (next === null || !validVersion(current)) return "";
  const data = JSON.stringify({ next, current, guide: UPDATE_GUIDE[install] });
  return `(() => {
  try {
    const { next, current, guide } = ${data};
    const KEY = "sub2api-update-dismissed";
    if (localStorage.getItem(KEY) === next) return;
    const show = () => {
      const box = document.createElement("div");
      box.setAttribute("role", "status");
      box.style.cssText = "position:fixed;left:16px;bottom:16px;z-index:2147483000;max-width:calc(100vw - 32px);display:flex;align-items:center;gap:12px;padding:10px 12px 10px 14px;border-radius:10px;background:#1f2328;color:#f6f8fa;border:1px solid rgba(255,255,255,.14);font:13px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.25)";
      const text = document.createElement("span");
      text.textContent = "sub2api " + next + " is available. You run " + current + ".";
      const link = document.createElement("a");
      link.href = guide;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "How to update";
      link.style.cssText = "color:#7cc4ff;text-decoration:underline;white-space:nowrap";
      const close = document.createElement("button");
      close.type = "button";
      close.setAttribute("aria-label", "Dismiss");
      close.textContent = "\\u00d7";
      close.style.cssText = "border:0;background:none;color:inherit;font-size:18px;line-height:1;cursor:pointer;padding:0 2px";
      close.onclick = () => { localStorage.setItem(KEY, next); box.remove(); };
      box.append(text, link, close);
      document.body.append(box);
    };
    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
  } catch {}
})();`;
}
