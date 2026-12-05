/**
 * Runs on Axiom. Watches which coin page is open, keeps the panel and the trade key in step
 * with it, and posts only when you press.
 */
import { COIN_PATH, KEYS } from "../config.js";
import { pickNote } from "./notes.js";
import { Panel } from "./panel.js";
import { ask } from "./text.js";
import { TradeKey } from "./tradekey.js";

const STATS_EVERY_MS = 5000;

const state = { address: null, mint: null, coin: null, who: null, mine: null, live: false, busy: false, gone: false, failed: false, line: null };
/** Your own saved note. Empty means a different note from the list for each coin. */
let starter = "";
let offered = "";
let turn = 0;
let panel;
let tradeKey;

function draw() {
  panel.show(state);
  tradeKey.show(state);
}

function say(text, tone = "") {
  state.line = text ? { text, tone } : null;
}

/** An answer from a worker that is no longer there: the extension was reloaded under this page. */
function lost(answer) {
  if (!answer?.gone) return false;
  state.gone = true;
  say("Callout was updated. Refresh this page.", "bad");
  draw();
  return true;
}

function starterNote() {
  if (starter) return starter;
  offered = pickNote(offered);
  return offered;
}

async function refresh() {
  const { mint } = state;
  const my = turn;
  const [who, stand] = await Promise.all([ask("session"), ask("standing", { mint })]);
  if (my !== turn || lost(who)) return;
  state.who = who.ok ? who : null;
  if (stand.ok) {
    const had = !!state.mine;
    state.mine = stand.mine;
    if (stand.mine && !had) panel.setNote("");
  }
  if (state.who && !state.who.signedIn) say(state.who.reachable ? "Sign in to pump.fun to post." : "Could not reach pump.fun.", "bad");
  else if (state.line?.tone !== "good") say("");
  draw();
}

function take(coin) {
  state.mint = coin.mint;
  state.coin = coin;
  state.mine = null;
  state.failed = false;
  say("");
  panel.setNote(starterNote());
  panel.clearImage();
  draw();
  return refresh();
}

async function open(address) {
  const my = ++turn;
  Object.assign(state, { address, mint: null, coin: null, mine: null, live: false, busy: false, failed: false });
  panel.setShown(!!address);
  if (!address) return draw();
  say("Finding the coin...");
  draw();
  const found = await ask("coin", { address });
  if (my !== turn || lost(found)) return;
  if (found.ok) return take(found.coin);
  say(found.message, "bad");
  panel.showExtras(true);
  draw();
}

async function post() {
  if (state.busy || !state.mint) return;
  const my = turn;
  state.busy = true;
  say("");
  draw();
  const done = await ask("publish", { mint: state.mint, note: panel.note, image: panel.image });
  if (my !== turn) return;
  state.busy = false;
  if (lost(done)) return;
  state.failed = !done.ok;
  if (done.mine) state.mine = done.mine;
  if (done.ok) {
    panel.setNote("");
    panel.clearImage();
    say(done.kind === "update" ? "Update posted." : "Callout posted.", "good");
  } else {
    say(done.message || "pump.fun did not take it.", "bad");
  }
  draw();
}

/** The trade key posts when there is something to post; otherwise it opens the panel. */
function pressTradeKey() {
  const ready = state.mint && !state.busy && !state.mine && !state.failed && !state.gone && state.who?.signedIn && panel.note.trim();
  if (ready) return post();
  panel.fold(false);
  panel.focusNote();
}

async function useMint(mint) {
  const my = ++turn;
  const found = await ask("mint", { mint });
  if (my !== turn || lost(found)) return;
  if (found.ok) return take(found.coin);
  say(found.message, "bad");
  draw();
}

async function pollStats() {
  if (!state.mine?.id || panel.isFolded || document.hidden || state.busy || state.gone) return;
  const my = turn;
  const got = await ask("fresh", { id: state.mine.id });
  if (my !== turn || !state.mine) return;
  state.live = !!got.ok;
  if (got.ok) state.mine = { ...got.mine, note: got.mine.note || state.mine.note };
  draw();
}

export async function start() {
  const saved = await chrome.storage.local.get([KEYS.place, KEYS.folded, KEYS.starter]);
  if (typeof saved[KEYS.starter] === "string") starter = saved[KEYS.starter].trim();

  panel = new Panel({
    post,
    useMint,
    saveStarter(text) {
      const untouched = !panel.note.trim() || panel.note === offered || panel.note === starter;
      starter = text;
      chrome.storage.local.set({ [KEYS.starter]: text });
      if (!state.mine && state.mint && untouched) panel.setNote(starterNote());
      say(text ? "Starter note saved." : "A different note for each coin.", "good");
      draw();
    },
    folded(folded) {
      chrome.storage.local.set({ [KEYS.folded]: folded });
      if (!folded && state.mint) refresh();
    },
    moved(place) {
      chrome.storage.local.set({ [KEYS.place]: place });
    },
  });
  tradeKey = new TradeKey({ onPress: pressTradeKey });
  await panel.mount({ folded: saved[KEYS.folded] ?? true, place: saved[KEYS.place] ?? null, starter });

  // The popup's "Reset panel position".
  chrome.storage.onChanged.addListener((changes) => {
    if (KEYS.place in changes && !changes[KEYS.place].newValue) panel.moveTo(null);
    if (KEYS.folded in changes && changes[KEYS.folded].newValue !== panel.isFolded) panel.fold(!!changes[KEYS.folded].newValue, false);
  });

  // Axiom is a single-page app: the URL changes without a page load.
  const look = () => {
    const address = location.pathname.match(COIN_PATH)?.[1] ?? null;
    if (address !== state.address) open(address);
    tradeKey.keepInPlace();
  };
  new MutationObserver(look).observe(document.body, { childList: true, subtree: true });
  addEventListener("popstate", look);
  setInterval(look, 1000);
  setInterval(pollStats, STATS_EVERY_MS);
  look();
}
