/**
 * Requests to pump.fun with the session of the browser you are signed in with.
 *
 * pump.fun answers its own site only, so the worker's requests carry the site's origin. If that
 * is still refused, the same request runs inside a pump.fun tab you already have open.
 */
import { PUMP_API, PUMP_SITE } from "../config.js";

const ORIGIN_RULE = 1;

export async function wearSiteOrigin() {
  try {
    await chrome.declarativeNetRequest.updateSessionRules({
      removeRuleIds: [ORIGIN_RULE],
      addRules: [
        {
          id: ORIGIN_RULE,
          priority: 1,
          action: {
            type: "modifyHeaders",
            requestHeaders: [
              { header: "origin", operation: "set", value: PUMP_SITE },
              { header: "referer", operation: "set", value: `${PUMP_SITE}/` },
            ],
          },
          // tabId -1: requests made by the worker, not by any page.
          condition: { requestDomains: ["pump.fun"], tabIds: [-1], resourceTypes: ["xmlhttprequest"] },
        },
      ],
    });
  } catch (err) {
    console.warn("[Callout] could not set the request origin; an open pump.fun tab will be used", err);
  }
}

/**
 * One request. `spec` is plain data so it can also be handed to a page:
 *   { method, json }                       a JSON body
 *   { method, form: { fields, file } }     a multipart body; file is { name, type, dataUrl }
 * Runs in the worker and, injected, inside a pump.fun page, so it uses nothing from outside itself.
 */
export async function send(url, spec = {}) {
  const init = { method: spec.method || "GET", credentials: "include" };
  if (spec.json) {
    init.headers = { "content-type": "application/json" };
    init.body = JSON.stringify(spec.json);
  } else if (spec.form) {
    const body = new FormData();
    for (const [name, value] of Object.entries(spec.form.fields || {})) body.append(name, String(value));
    const file = spec.form.file;
    if (file?.dataUrl) {
      const raw = atob(file.dataUrl.slice(file.dataUrl.indexOf(",") + 1));
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      body.append("image", new Blob([bytes], { type: file.type || "application/octet-stream" }), file.name || "image");
    }
    init.body = body;
  }
  try {
    const res = await fetch(url, init);
    const text = await res.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {
      /* not JSON: keep the text */
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: String(err?.message || err) };
  }
}

/** Refused before pump.fun looked at the request itself: unreachable, no session seen, or an origin refusal. */
function turnedAway(res) {
  if (res.ok) return false;
  if (res.status === 0 || res.status === 401) return true;
  return res.status === 403 && /cors/i.test(typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? ""));
}

async function sendFromOpenTab(url, spec) {
  try {
    const [tab] = await chrome.tabs.query({ url: "https://*.pump.fun/*" });
    if (!tab) return null;
    const [run] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: send, args: [url, spec] });
    return run?.result ?? null;
  } catch {
    return null;
  }
}

/** A pump.fun API call. `via` says which route answered: "worker" or "tab". */
export async function pump(path, spec) {
  const url = `${PUMP_API}${path}`;
  const first = await send(url, spec);
  if (!turnedAway(first)) return { ...first, via: "worker" };
  const second = await sendFromOpenTab(url, spec);
  return second ? { ...second, via: "tab" } : { ...first, via: "worker" };
}
