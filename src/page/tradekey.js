/**
 * A small pill key inside Axiom's Instant Trade pop-out: one press posts the callout for the
 * open coin with the note that is in the panel. Nothing is posted without that press.
 *
 * Axiom owns the pop-out's markup, so the key lives in its own shadow root and is put back
 * whenever Axiom redraws the row. It sits left of "Adv." in the buy settings row.
 */
const HOST_ID = "callout-trade-key";

/** Kept away from Axiom's own handlers, so a press on the key can never reach a trade control. */
const SHIELDED = ["click", "dblclick", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend"];

const PILL = `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><g transform="rotate(-45 8 8)"><rect x="1.75" y="4.75" width="12.5" height="6.5" rx="3.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.75H5a3.25 3.25 0 0 0 0 6.5h3z" fill="currentColor"/></g></svg>`;

const CSS = `
:host { all: initial; display: inline-flex; flex-shrink: 0; }
button {
  display: grid; place-items: center; width: 24px; height: 24px; padding: 0;
  border: 1px solid transparent; border-radius: 4px; background: transparent;
  color: rgb(145 145 145); cursor: pointer;
  transition: background-color 0.15s, color 0.15s, border-color 0.15s;
}
button:hover { background: rgb(46 46 46 / 0.6); }
button:focus-visible { outline: 1px solid rgb(191 191 191 / 0.7); outline-offset: 1px; }
button:active { transform: translateY(1px); }
button[data-state="ready"] { color: rgb(103 210 131); }
button[data-state="ready"]:hover { color: rgb(120 226 146); }
button[data-state="busy"] { color: rgb(103 210 131 / 0.5); cursor: progress; }
button[data-state="done"] { color: rgb(103 210 131); border-color: rgb(103 210 131 / 0.5); background: rgb(103 210 131 / 0.1); }
button[data-state="failed"] { color: rgb(253 115 109); border-color: rgb(253 115 109 / 0.5); }
@media (prefers-reduced-motion: reduce) {
  button { transition: none; }
  button:active { transform: none; }
}
`;

export class TradeKey {
  constructor({ onPress }) {
    this.timer = null;
    this.host = document.createElement("span");
    this.host.id = HOST_ID;
    const root = this.host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = CSS;
    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.innerHTML = PILL;
    this.button.addEventListener("click", () => onPress());
    root.append(style, this.button);
    for (const type of SHIELDED) this.host.addEventListener(type, (e) => e.stopPropagation());
    this.#paint("idle", "Callout: open a coin page");
  }

  /** Call on any page change. Cheap when the key is in place or the pop-out is closed. */
  keepInPlace() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      const win = document.getElementById("instant-trade");
      if (win?.contains(this.host)) return;
      const slot = win && this.#slot(win);
      if (slot) slot.parent.insertBefore(this.host, slot.before);
      else this.host.remove();
    }, 250);
  }

  #slot(win) {
    const adv = [...win.querySelectorAll("span")].find((s) => s.textContent.trim() === "Adv.");
    const row = adv?.closest(".justify-between");
    if (row && win.contains(row)) {
      let box = adv;
      while (box.parentElement !== row) box = box.parentElement;
      return { parent: row, before: box };
    }
    const close = win.querySelector("i.ri-close-line")?.closest("button");
    return close ? { parent: close.parentElement, before: close } : null;
  }

  /** The key shows where the callout stands; the tooltip says it in words. */
  show({ mint, who, mine, busy, gone, failed }) {
    if (gone) this.#paint("idle", "Callout: refresh this page");
    else if (!mint) this.#paint("idle", "Callout: no coin found yet");
    else if (busy) this.#paint("busy", "Posting the callout");
    else if (mine) this.#paint("done", "Called out. Press to write an update");
    else if (who && !who.signedIn) this.#paint("idle", "Callout: sign in to pump.fun first");
    else if (failed) this.#paint("failed", "Callout failed. Press to see why");
    else this.#paint("ready", "Call out this coin on pump.fun");
  }

  #paint(state, label) {
    this.button.dataset.state = state;
    this.button.title = label;
    this.button.setAttribute("aria-label", label);
  }
}
