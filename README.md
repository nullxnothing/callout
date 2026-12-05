# Callout: post pump.fun callouts from Axiom

Post pump.fun callouts from your Axiom chart. One press, without leaving the trade. Free and open source.

![Callout on an Axiom chart](docs/hero.png)

Callout is a small browser extension for Chrome and Brave. It puts a pill on every Axiom coin page. Press it, press **Call out**, and your callout is live on pump.fun with the note you set. Press again later to add an update.

It is for Solana memecoin traders who trade on [Axiom](https://axiom.trade) and want their calls on pump.fun, where callouts are what [Callout Rewards](https://pump.fun/docs/callout-reward-terms) are paid on, without opening a second tab for every coin.

## Install

It takes about two minutes. A Chrome Web Store listing is on the way; until then, load it by hand:

1. [Download callout.zip](https://github.com/nullxnothing/callout/releases/latest/download/callout.zip) and unzip it.
2. Open `chrome://extensions` (in Brave: `brave://extensions`) and turn on **Developer mode**, top right.
3. Click **Load unpacked** and pick the unzipped folder.

A setup page opens and checks the two things Callout needs: that you are signed in to pump.fun, and that a coin is open on Axiom.

## Use

1. Sign in to [pump.fun](https://pump.fun) in the same browser.
2. Open any coin on [Axiom](https://axiom.trade). The Callout pill sits on the chart.
3. Press the pill, then **Call out**.

![The callout landing in Axiom's Callouts tab](docs/demo.gif)

- **Updates.** Once you have called a coin, the same key posts an update to that callout.
- **Your note.** New callouts start with a short note so one press is enough, a different one for each coin. Edit it before you post, or set your own under the three dots: type a starter note and press Save. Save it empty to go back to a different note each time.
- **From Instant Trade.** A small pill key sits in Axiom's Instant Trade window. One press posts the callout for the open coin.
- **Move it.** Drag the panel by its header. The toolbar popup has a reset.
- **Wrong coin?** Paste the mint under the three dots and press Use.

pump.fun only takes a callout when the wallet you signed in with holds $1 or more of the coin.

The pictures above show sample data.

## What it can and cannot do

- It has no access to your wallet, your keys or signing. It never trades.
- It posts only when you press a key. Nothing is automatic and nothing runs in the background.
- It uses the pump.fun session already in your browser. Sign out of pump.fun and it can do nothing.
- There is no server and no tracking. The extension talks to pump.fun (your session and your callouts) and to DexScreener (to find the coin for the page you are on).

| Permission | Why |
|---|---|
| pump.fun | Read your sign-in, post your callout, read its numbers |
| axiom.trade | Show the panel on coin pages and read which coin is open |
| api.dexscreener.com | Turn the address in the page URL into the coin |
| storage | Remember the panel position and your starter note |
| scripting, declarativeNetRequest | Send pump.fun requests the way its own site does |

## Good to know

Callout is not made by, or affiliated with, pump.fun or Axiom. It relies on pump.fun's website API, which can change without notice; if posting stops working, open an issue. pump.fun's Callout Rewards have their own terms, so read them. Callout keeps every post to one press by you for that reason.

## Develop

No build step. Load the folder unpacked and edit.

```
npm test
```

runs the posting logic against a pretend pump.fun. `preview/panel.html` and `preview/popup.html` run the real panel and popup in a plain tab with sample answers; serve the folder with any static server to open them.

## License

MIT. Made by [@Nullxnothing](https://x.com/Nullxnothing).
