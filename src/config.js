/** Values shared by the worker, the page script and the popup. */

export const PUMP_SITE = "https://pump.fun";
export const PUMP_API = "https://frontend-api-v3.pump.fun";
export const DEX_API = "https://api.dexscreener.com/latest/dex";

/** A Solana address: 32 to 44 base58 characters. */
export const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
/** Axiom coin pages: /meme/<pair> or /token/<mint>. */
export const COIN_PATH = /\/(?:meme|token)\/([1-9A-HJ-NP-Za-km-z]{32,44})/;

export const NOTE_LIMIT = 280;
export const IMAGE_LIMIT = 8 * 1024 * 1024;
/** What a new callout says until you change it under More. */
export const STARTER_NOTE = "this one is good";

export const MAKER = { label: "by @Nullxnothing", url: "https://x.com/Nullxnothing" };

/** chrome.storage.local keys. */
export const KEYS = { place: "panelPlace", folded: "panelFolded", starter: "starterNote" };
