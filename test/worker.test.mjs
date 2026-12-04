// node --test test/
// The worker's pump.fun logic against a pretend pump.fun: no network, nothing posted.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const MINT = "So11111111111111111111111111111111111111112";
const PAIR = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
let calls;
let server;

globalThis.chrome = {
  tabs: { query: async () => [] },
  scripting: { executeScript: async () => [] },
  declarativeNetRequest: { updateSessionRules: async () => {} },
};
globalThis.fetch = async (url, init = {}) => {
  const path = new URL(url).pathname;
  const body = typeof init.body === "string" ? JSON.parse(init.body) : init.body instanceof FormData ? Object.fromEntries(init.body) : null;
  calls.push({ method: init.method || "GET", path, body });
  const [status, data] = server({ method: init.method || "GET", path, body, host: new URL(url).host });
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(data) };
};

const { publish, session, standing } = await import("../src/worker/pump.js");
const { coinAt } = await import("../src/worker/coin.js");

const record = (extra = {}) => ({ calloutId: "c1", thesis: "first", createdAt: "2026-01-01T00:00:00Z", updateCount: 0, viewCount: 5, ...extra });
beforeEach(() => {
  calls = [];
});

test("signed out reads as not signed in, not as an error", async () => {
  server = () => [401, { message: "Unauthorized" }];
  assert.deepEqual(await session(), { ok: true, signedIn: false, reachable: true });
});

test("a first press creates the callout with the note", async () => {
  server = ({ path }) => (path.includes("/eligibility/") ? [200, { eligible: true }] : [201, record({ thesis: "this one is good" })]);
  const done = await publish(MINT, "this one is good", null);
  assert.equal(done.ok, true);
  assert.equal(done.kind, "create");
  assert.equal(done.mine.id, "c1");
  const post = calls.find((c) => c.method === "POST");
  assert.equal(post.path, "/callout/create");
  assert.deepEqual(post.body, { coinMint: MINT, version: 2, thesis: "this one is good" });
});

test("a second press on the same coin posts an update", async () => {
  server = ({ method, path }) => {
    if (path.includes("/eligibility/")) return [200, { eligible: false, reason: { type: "EXISTING_CALLOUT", existingCallout: record() } }];
    if (method === "GET") return [200, record({ viewCount: 9 })];
    return [201, {}];
  };
  const done = await publish(MINT, "Looks good!", null);
  assert.equal(done.kind, "update");
  assert.equal(done.mine.updates, 1);
  const post = calls.find((c) => c.method === "POST");
  assert.equal(post.path, "/callout/c1/replies");
  assert.deepEqual(post.body, { content: "Looks good!" });
});

test("an update needs a note", async () => {
  server = ({ path }) => (path.includes("/eligibility/") ? [200, { eligible: false, reason: { type: "EXISTING_CALLOUT", existingCallout: record() } }] : [200, record()]);
  const done = await publish(MINT, "  ", null);
  assert.equal(done.ok, false);
  assert.equal(calls.some((c) => c.method === "POST"), false);
});

test("a duplicate refusal turns into an update", async () => {
  server = ({ method, path }) => {
    if (path.includes("/eligibility/")) return [200, { eligible: true }];
    if (path === "/callout/create") return [409, { error: "DUPLICATE_CALLOUT" }];
    if (path === "/auth/my-profile") return [200, { username: "sample", address: "Wa11et" }];
    if (path === `/callout/user/Wa11et/mint/${MINT}`) return [200, record()];
    return method === "POST" ? [201, {}] : [404, {}];
  };
  const done = await publish(MINT, "again", null);
  assert.equal(done.ok, true);
  assert.equal(done.kind, "update");
});

test("too little of the coin is explained in plain words", async () => {
  server = ({ path }) => (path.includes("/eligibility/") ? [200, { eligible: true }] : [403, { error: "INSUFFICIENT_BALANCE" }]);
  const done = await publish(MINT, "note", null);
  assert.equal(done.ok, false);
  assert.match(done.message, /\$1 or more/);
});

test("standing reports your callout with fresh numbers", async () => {
  server = ({ path }) => (path.includes("/eligibility/") ? [200, { eligible: false, reason: { type: "EXISTING_CALLOUT", existingCallout: record() } }] : [200, record({ viewCount: 42 })]);
  const now = await standing(MINT);
  assert.equal(now.mine.views, 42);
  assert.equal(now.mine.note, "first");
});

test("a pair address in the URL resolves to the coin", async () => {
  server = ({ host, path }) => {
    if (host === "api.dexscreener.com" && path.endsWith(`/pairs/solana/${PAIR}`)) {
      return [200, { pairs: [{ baseToken: { address: MINT, name: "Sample Coin", symbol: "SAMPLE" }, info: { imageUrl: "pic" }, marketCap: 4160 }] }];
    }
    return [200, { pairs: null }];
  };
  const found = await coinAt(PAIR, null);
  assert.equal(found.ok, true);
  assert.deepEqual(found.coin, { mint: MINT, name: "Sample Coin", symbol: "SAMPLE", image: "pic", marketCap: 4160 });
});
