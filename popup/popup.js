/**
 * The toolbar popup, and the first-run page when opened with ?setup=1: the three setup steps
 * with where each one stands, a recheck, and a reset for the panel's position.
 */
import { COIN_PATH, KEYS } from "../src/config.js";

const $ = (id) => document.getElementById(id);
const firstRun = new URLSearchParams(location.search).has("setup");
const AXIOM = /^https:\/\/([^/]+\.)?axiom\.trade\//;

document.body.classList.toggle("setup", firstRun);
$("version").textContent = `v${chrome.runtime.getManifest().version}`;

/** state: checking, ok or todo. The Open link shows only while the step is still to do. */
function step(name, state, note) {
  $(`step-${name}`).dataset.state = state;
  $(`${name}-note`).textContent = note;
  $(`${name}-act`).hidden = state !== "todo";
}

async function checkPump() {
  step("pump", "checking", "Checking...");
  const who = await new Promise((resolve) => {
    chrome.runtime.sendMessage({ ask: "session" }, (answer) => resolve(chrome.runtime.lastError ? null : answer));
  });
  if (who?.signedIn) step("pump", "ok", who.name ? `Signed in as @${who.name}` : "Signed in");
  else if (who?.reachable) step("pump", "todo", "Not signed in yet");
  else step("pump", "todo", "Could not check pump.fun. Try Recheck.");
}

async function checkAxiom() {
  step("axiom", "checking", "Checking...");
  // The toolbar popup looks at the tab it was opened on; the first-run page looks at every Axiom tab.
  const tabs = await chrome.tabs.query(firstRun ? { url: "https://*.axiom.trade/*" } : { active: true, currentWindow: true }).catch(() => []);
  const onCoin = tabs.some((tab) => AXIOM.test(tab.url || "") && COIN_PATH.test(tab.url));
  if (onCoin) step("axiom", "ok", firstRun ? "A coin page is open" : "This tab is a coin page");
  else step("axiom", "todo", firstRun ? "No coin page open yet" : "This tab is not a coin page");
}

async function checkAll() {
  const key = $("recheck");
  key.disabled = true;
  key.textContent = "Checking...";
  await Promise.all([checkPump(), checkAxiom()]);
  key.disabled = false;
  key.textContent = "Recheck";
}

function note(text) {
  const el = $("status");
  el.className = "ok";
  el.textContent = text;
  setTimeout(() => el.textContent === text && (el.textContent = ""), 4000);
}

// A link inside a toolbar popup needs the tabs call to open.
for (const link of document.querySelectorAll("a[href]")) {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: link.href });
  });
}

$("recheck").addEventListener("click", checkAll);
$("reset-pos").addEventListener("click", async () => {
  await chrome.storage.local.set({ [KEYS.place]: null, [KEYS.folded]: false });
  note("Panel position reset.");
});

// Coming back from signing in or from Axiom, the steps catch up on their own.
document.addEventListener("visibilitychange", () => document.hidden || checkAll());
checkAll();
