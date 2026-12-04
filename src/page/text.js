/** Small text helpers for the panel. */

export function money(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}

export function tally(value) {
  const n = Number(value) || 0;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

export function ago(when, now = Date.now()) {
  const at = typeof when === "number" ? when : Date.parse(when);
  if (!Number.isFinite(at)) return "";
  const mins = Math.floor((now - at) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 24) return `${Math.floor(mins / 60)}h ago`;
  return `${Math.floor(mins / 1440)}d ago`;
}

export const short = (address) => (address ? `${address.slice(0, 4)}...${address.slice(-4)}` : "");

/** Ask the worker. Resolves { ok: false, gone: true } once the extension has been reloaded under the page. */
export function ask(what, payload = {}) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage({ ask: what, ...payload }, (answer) => {
        if (chrome.runtime.lastError || !answer) resolve({ ok: false, gone: !chrome.runtime?.id, message: "No answer from Callout." });
        else resolve(answer);
      });
    } catch {
      resolve({ ok: false, gone: true, message: "Callout was updated. Refresh this page." });
    }
  });
}
