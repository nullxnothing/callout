/**
 * pump.fun callouts: who is signed in, where you stand on a coin, and posting.
 *
 * One callout per account per coin. Posting again on the same coin adds an update, which
 * pump.fun stores as your own reply on that callout.
 */
import { ADDRESS } from "../config.js";
import { pump } from "./net.js";

const count = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

/** pump.fun's callout record, reduced to what the panel shows. */
function shape(raw) {
  const c = raw?.callout ?? raw;
  if (!c?.calloutId) return null;
  return {
    id: c.calloutId,
    note: c.thesis || "",
    at: c.createdAt || null,
    updates: count(c.updateCount),
    likes: count(c.likes ?? c.likeCount),
    views: count(c.viewCount),
    replies: count(c.replyCount),
    shares: count(c.repostCount),
    quotes: count(c.quoteCount),
  };
}

/** A refusal in plain words. */
function explain(res) {
  const body = typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? "");
  if (res.status === 0) return "Could not reach pump.fun. Check your connection and try again.";
  if (res.status === 401) return "Sign in to pump.fun, then try again.";
  if (/INSUFFICIENT_BALANCE/i.test(body)) return "pump.fun needs $1 or more of this coin in the wallet you signed in with.";
  const said = res.data && typeof res.data === "object" ? res.data.message || res.data.error : "";
  return typeof said === "string" && said ? `pump.fun said: ${said}` : `pump.fun answered ${res.status}.`;
}

export async function session() {
  const res = await pump("/auth/my-profile");
  if (!res.ok) return { ok: true, signedIn: false, reachable: res.status !== 0 };
  const me = res.data || {};
  return { ok: true, signedIn: true, reachable: true, name: me.username || me.name || "", wallet: me.address || me.wallet || "" };
}

/** Latest numbers for a callout. */
export async function fresh(id) {
  if (!id) return { ok: false };
  const res = await pump(`/callout/${id}`);
  const mine = res.ok ? shape(res.data) : null;
  return mine ? { ok: true, mine } : { ok: false };
}

/** Where you stand on a coin: your callout if you made one, else whether pump.fun will take one. */
export async function standing(mint) {
  if (!ADDRESS.test(mint || "")) return { ok: false, message: "That is not a mint address." };
  const res = await pump(`/callout/eligibility/${mint}`);
  if (!res.ok) return { ok: false, status: res.status, message: explain(res) };
  if (res.data?.eligible !== false) return { ok: true, open: true, mine: null };
  const why = res.data.reason?.type || "NOT_ELIGIBLE";
  let mine = why === "EXISTING_CALLOUT" ? shape(res.data.reason.existingCallout) : null;
  if (mine) {
    const live = await fresh(mine.id);
    if (live.ok) mine = { ...live.mine, note: mine.note || live.mine.note };
  }
  return { ok: true, open: false, why, mine };
}

async function update(mine, note, image) {
  const text = (note || "").trim();
  if (!text) return { ok: false, kind: "update", mine, message: "Write a note to post an update." };
  const path = `/callout/${mine.id}/replies`;
  let res = image
    ? await pump(path, { method: "POST", form: { fields: { content: text }, file: image } })
    : await pump(path, { method: "POST", json: { content: text } });
  // Some deployments take replies as a form only.
  if (!image && (res.status === 400 || res.status === 415)) {
    res = await pump(path, { method: "POST", form: { fields: { content: text } } });
  }
  if (!res.ok) return { ok: false, kind: "update", mine, status: res.status, message: explain(res) };
  return { ok: true, kind: "update", via: res.via, mine: { ...mine, updates: mine.updates + 1, replies: mine.replies + 1 } };
}

async function create(mint, note, image) {
  const text = (note || "").trim();
  const fields = { coinMint: mint, version: 2 };
  if (text) fields.thesis = text;
  let res = image
    ? await pump("/callout/create", { method: "POST", form: { fields, file: image } })
    : await pump("/callout/create", { method: "POST", json: { ...fields, thesis: text } });
  // The form route has refused the version field before; try once without it.
  if (image && res.status === 400) {
    const { version, ...plain } = fields;
    res = await pump("/callout/create", { method: "POST", form: { fields: plain, file: image } });
  }

  // You already have one (posted elsewhere a moment ago): add this as an update.
  if (res.status === 409 && /DUPLICATE_CALLOUT/i.test(JSON.stringify(res.data ?? ""))) {
    const me = await session();
    const found = me.wallet ? await pump(`/callout/user/${me.wallet}/mint/${mint}`) : null;
    const mine = found?.ok ? shape(found.data) : null;
    if (mine) return update(mine, note, image);
  }
  if (!res.ok) return { ok: false, kind: "create", status: res.status, message: explain(res) };
  const mine = shape(res.data) || { id: null, note: text, at: Date.now(), updates: 0, likes: 0, views: 0, replies: 0, shares: 0, quotes: 0 };
  return { ok: true, kind: "create", via: res.via, mine };
}

/** Post for a coin: a new callout, or an update when you already have one. */
export async function publish(mint, note, image) {
  if (!ADDRESS.test(mint || "")) return { ok: false, message: "That is not a mint address." };
  const now = await standing(mint);
  if (now.ok && now.mine) return update(now.mine, note, image);
  if (!now.ok && now.status === 401) return { ok: false, kind: "create", status: 401, message: now.message };
  return create(mint, note, image);
}
