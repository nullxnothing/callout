/**
 * Preview only: a stand-in for chrome.* so the real page script, panel and popup run in a plain
 * tab with sample answers. Nothing is sent anywhere. Query: ?state=ready|mine|out|notfound, &open=1, &more=1
 */
const q = new URLSearchParams(location.search);
const mode = q.get("state") || "ready";
const store = { panelFolded: !q.has("open") && mode !== "notfound" };
const icon =
  "data:image/svg+xml," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="#2e2e2e"/><text x="10" y="14" font-size="9" text-anchor="middle" fill="#bfbfbf" font-family="sans-serif">SC</text></svg>');
const coin = { mint: "So11111111111111111111111111111111111111112", name: "Sample Coin", symbol: "SAMPLE", image: icon, marketCap: 5250 };
let mine =
  mode === "mine"
    ? { id: "sample", note: "Sample: called at $4.1K, volume picking up.", at: Date.now() - 12 * 60000, updates: 1, likes: 14, views: 1203, replies: 3, shares: 2, quotes: 0 }
    : null;

const answers = {
  session: () => (mode === "out" ? { ok: true, signedIn: false, reachable: true } : { ok: true, signedIn: true, reachable: true, name: "sample" }),
  coin: () => (mode === "notfound" ? { ok: false, message: "Could not find this coin yet. Paste its mint under More." } : { ok: true, coin }),
  mint: () => ({ ok: true, coin }),
  standing: () => (mode === "out" ? { ok: false, status: 401, message: "Sign in to pump.fun, then try again." } : { ok: true, open: !mine, mine }),
  fresh: () => (mine ? { ok: true, mine } : { ok: false }),
  publish: ({ note }) => {
    const kind = mine ? "update" : "create";
    mine = mine
      ? { ...mine, updates: mine.updates + 1, replies: mine.replies + 1 }
      : { id: "sample", note, at: Date.now(), updates: 0, likes: 0, views: 0, replies: 0, shares: 0, quotes: 0 };
    return { ok: true, kind, mine };
  },
};

globalThis.chrome = {
  runtime: {
    id: "preview",
    getURL: (path) => new URL(`../${path}`, import.meta.url).href,
    getManifest: () => ({ version: "1.0.0" }),
    sendMessage: (msg, reply) => setTimeout(() => reply(answers[msg.ask]?.(msg) ?? { ok: false, message: "no sample answer" }), msg.ask === "publish" ? 400 : 60),
  },
  storage: {
    local: {
      get: async (keys) => Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, store[k]])),
      set: async (values) => Object.assign(store, values),
    },
    onChanged: { addListener() {} },
  },
  tabs: {
    query: async () => (q.get("axiom") === "ok" ? [{ url: `https://axiom.trade/meme/${coin.mint}` }] : [{ url: "https://example.com/" }]),
    create() {},
  },
};
export const sample = { coin, mode };
