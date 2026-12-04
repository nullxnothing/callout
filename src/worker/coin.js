/**
 * From the address in an Axiom URL to the coin. /token/ pages carry the mint; /meme/ pages
 * carry the pair, so the mint is looked up: DexScreener first, then Axiom's own record.
 */
import { ADDRESS, DEX_API } from "../config.js";
import { send } from "./net.js";

const known = new Map();

function fromDex(pair) {
  const t = pair.baseToken;
  return { mint: t.address, name: t.name || "", symbol: t.symbol || "", image: pair.info?.imageUrl || "", marketCap: pair.marketCap ?? null };
}

/** The address as a pair: its base token is the coin. */
async function dexPair(address) {
  const res = await send(`${DEX_API}/pairs/solana/${address}`);
  const pairs = res.data?.pairs || (res.data?.pair ? [res.data.pair] : []);
  const hit = Array.isArray(pairs) ? pairs.find((p) => p?.baseToken?.address) : null;
  return hit ? fromDex(hit) : null;
}

/** The address as a mint: some pair trades it as the base token. */
async function dexToken(address) {
  const res = await send(`${DEX_API}/tokens/${address}`);
  const pairs = Array.isArray(res.data?.pairs) ? res.data.pairs : [];
  const hit = pairs.find((p) => p?.baseToken?.address === address);
  return hit ? fromDex(hit) : null;
}

/** Runs inside the Axiom page, which may read Axiom's own pair record. Uses nothing from outside itself. */
function askAxiom(pair) {
  const looksLikeMint = (v) => typeof v === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v) && v !== pair;
  const names = ["tokenAddress", "tokenMint", "baseMint", "coinMint", "mint"];
  const find = (node, depth) => {
    if (!node || typeof node !== "object" || depth > 5) return null;
    for (const name of names) if (looksLikeMint(node[name])) return { mint: node[name], record: node };
    for (const child of Object.values(node)) {
      const hit = find(child, depth + 1);
      if (hit) return hit;
    }
    return null;
  };
  const tries = ["api2", "api3", "api8", "api9", "api10"].map((host) =>
    fetch(`https://${host}.axiom.trade/pair-info?pairAddress=${pair}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => {
        const hit = find(data, 0);
        if (!hit) throw new Error("no mint in the record");
        const r = hit.record;
        return { mint: hit.mint, name: r.tokenName || r.name || "", symbol: r.tokenTicker || r.symbol || "", image: r.tokenImage || r.image || "", marketCap: null };
      }),
  );
  return Promise.any(tries).catch(() => null);
}

async function axiomPair(address, tabId) {
  if (!tabId) return null;
  try {
    const [run] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: askAxiom, args: [address] });
    return run?.result?.mint ? run.result : null;
  } catch {
    return null;
  }
}

/** The coin for the address in the page URL. */
export async function coinAt(address, tabId) {
  if (!ADDRESS.test(address || "")) return { ok: false, message: "No coin address on this page." };
  if (known.has(address)) return known.get(address);

  const [asPair, asMint] = await Promise.all([dexPair(address), dexToken(address)]);
  const coin = asPair || asMint || (await axiomPair(address, tabId));
  if (!coin) return { ok: false, message: "Could not find this coin yet. Paste its mint under More." };

  const found = { ok: true, coin };
  known.set(address, found);
  return found;
}

/** The coin for a mint typed in by hand. A mint nobody lists yet is still accepted. */
export async function coinByMint(mint) {
  if (!ADDRESS.test(mint || "")) return { ok: false, message: "That is not a mint address." };
  const coin = (await dexToken(mint)) || { mint, name: "", symbol: "", image: "", marketCap: null };
  return { ok: true, coin };
}
