/** Service worker: answers the page and the popup. Nothing here runs unless one of them asks. */
import { coinAt, coinByMint } from "./coin.js";
import { wearSiteOrigin } from "./net.js";
import { fresh, publish, session, standing } from "./pump.js";

const answers = {
  session: () => session(),
  coin: ({ address }, sender) => coinAt(address, sender.tab?.id),
  mint: ({ mint }) => coinByMint(mint),
  standing: ({ mint }) => standing(mint),
  fresh: ({ id }) => fresh(id),
  publish: ({ mint, note, image }) => publish(mint, note, image),
};

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const answer = answers[message?.ask];
  if (!answer || sender.id !== chrome.runtime.id) return false;
  Promise.resolve()
    .then(() => answer(message, sender))
    .then(reply, (err) => reply({ ok: false, message: String(err?.message || err) }));
  return true;
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("popup/popup.html?setup=1") });
});

// Session rules do not survive a browser restart, so set the origin each time the worker starts.
wearSiteOrigin();
