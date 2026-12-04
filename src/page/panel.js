/**
 * The panel on the chart. It draws what it is given and reports what you do: it never talks
 * to pump.fun itself. Lives in a shadow root so the page's styles and ours stay apart.
 */
import { IMAGE_LIMIT, MAKER, NOTE_LIMIT, PUMP_SITE } from "../config.js";
import { ago, money, short, tally } from "./text.js";

const HOST_ID = "callout-panel";
const DEFAULT_PLACE = { top: 140, right: 336 };
const EDGE = 12;

const svg = (body) => `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
const ICON = {
  more: svg('<circle cx="3.5" cy="8" r="1.25"/><circle cx="8" cy="8" r="1.25"/><circle cx="12.5" cy="8" r="1.25"/>'),
  fold: svg('<rect x="3" y="7.25" width="10" height="1.5" rx="0.75"/>'),
  open: svg('<rect x="3" y="7.25" width="10" height="1.5" rx="0.75"/><rect x="7.25" y="3" width="1.5" height="10" rx="0.75"/>'),
  image: svg('<path fill-rule="evenodd" d="M3.5 2.5h9a1.5 1.5 0 0 1 1.5 1.5v8a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 2 12V4a1.500 1.500 0 0 1 1.500-1.500Zm0 1.250a.25.25 0 0 0-.25.25v5.900l2.100-2.100a.75.75 0 0 1 1.060 0l2.340 2.340 1.100-1.100a.75.75 0 0 1 1.060 0l1.840 1.840V4a.25.25 0 0 0-.25-.25h-9ZM10.500 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"/>'),
  drop: svg('<path d="M4.530 3.470a.75.75 0 0 0-1.060 1.060L6.940 8l-3.470 3.470a.75.75 0 1 0 1.060 1.060L8 9.060l3.470 3.470a.75.75 0 1 0 1.060-1.060L9.060 8l3.470-3.470a.75.75 0 0 0-1.060-1.060L8 6.940 4.530 3.470Z"/>'),
};

const MARKUP = `
<section class="panel" data-p="panel" aria-label="Callout">
  <header class="bar" data-p="bar">
    <img class="pic" data-p="pic" alt="" hidden>
    <span class="name" data-p="name">Callout</span>
    <span class="cap" data-p="cap"></span>
    <span class="who" data-p="who"></span>
    <button type="button" class="icon-key" data-p="more" aria-expanded="false" aria-label="More" title="More">${ICON.more}</button>
    <button type="button" class="icon-key" data-p="fold"></button>
  </header>
  <div class="body">
    <div class="mine" data-p="mine" hidden>
      <div class="mine-head" data-p="mine-head"></div>
      <div class="mine-note" data-p="mine-note"></div>
      <dl class="counts">
        <div><dt>likes</dt><dd data-p="likes">0</dd></div>
        <div><dt>views</dt><dd data-p="views">0</dd></div>
        <div><dt>replies</dt><dd data-p="replies">0</dd></div>
        <div><dt>shares</dt><dd data-p="shares">0</dd></div>
        <div><dt>quotes</dt><dd data-p="quotes">0</dd></div>
        <span class="live" data-p="live">LIVE</span>
      </dl>
    </div>
    <div class="field">
      <textarea data-p="note" rows="3" maxlength="${NOTE_LIMIT}" aria-label="Callout note"></textarea>
      <div class="field-foot">
        <button type="button" class="icon-key" data-p="attach" aria-label="Attach an image" title="Attach an image">${ICON.image}</button>
        <input type="file" data-p="file" accept="image/*" hidden>
        <span class="count" data-p="count">0/${NOTE_LIMIT}</span>
      </div>
    </div>
    <div class="attached" data-p="attached" hidden>
      <img data-p="thumb" alt="">
      <span data-p="file-name"></span>
      <button type="button" class="icon-key" data-p="drop" aria-label="Remove the image" title="Remove the image">${ICON.drop}</button>
    </div>
    <button type="button" class="go" data-p="go">Call out</button>
    <p class="line" data-p="line" role="status"></p>
    <div class="extras" data-p="extras" hidden>
      <div class="row">
        <input type="text" data-p="mint" placeholder="Mint address" aria-label="Mint address" spellcheck="false" autocomplete="off">
        <button type="button" class="key" data-p="use">Use</button>
      </div>
      <div class="row">
        <input type="text" data-p="starter" maxlength="${NOTE_LIMIT}" placeholder="Starter note" aria-label="Starter note for new callouts">
        <button type="button" class="key" data-p="save">Save</button>
      </div>
      <div class="row by"><span>Callout</span><a href="${MAKER.url}" target="_blank" rel="noopener">${MAKER.label}</a></div>
    </div>
  </div>
</section>`;

export class Panel {
  /** on: { post(), useMint(mint), saveStarter(text), folded(bool), moved(place) } */
  constructor(on) {
    this.on = on;
    this.image = null;
    this.view = {};
    this.isFolded = true;
    this.place = null;
  }

  async mount({ folded = true, place = null, starter = "" } = {}) {
    document.getElementById(HOST_ID)?.remove();
    this.host = document.createElement("div");
    this.host.id = HOST_ID;
    this.root = this.host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = await (await fetch(chrome.runtime.getURL("src/page/panel.css"))).text();
    const box = document.createElement("div");
    box.innerHTML = MARKUP;
    this.root.append(style, box.firstElementChild);
    this.p("starter").value = starter;
    this.#wire();
    document.documentElement.append(this.host);
    this.fold(folded, false);
    this.moveTo(place);
    addEventListener("resize", () => this.place && this.moveTo(this.place));
  }

  p(name) {
    return this.root.querySelector(`[data-p="${name}"]`);
  }

  get note() {
    return this.p("note").value;
  }

  setNote(text) {
    this.p("note").value = text;
    this.#sync();
  }

  clearImage() {
    this.image = null;
    this.p("file").value = "";
    this.p("attached").hidden = true;
  }

  setShown(shown) {
    this.host.hidden = !shown;
    this.host.style.display = shown ? "" : "none";
  }

  fold(folded, tell = true) {
    this.isFolded = folded;
    this.p("panel").toggleAttribute("data-folded", folded);
    const key = this.p("fold");
    key.innerHTML = folded ? ICON.open : ICON.fold;
    key.title = folded ? "Open" : "Minimize";
    key.setAttribute("aria-label", key.title);
    if (this.place) this.moveTo(this.place);
    if (tell) this.on.folded(folded);
  }

  showExtras(shown) {
    this.p("extras").hidden = !shown;
    this.p("more").setAttribute("aria-expanded", String(shown));
  }

  focusNote() {
    this.p("note").focus();
  }

  /** place: { x, y } from the top-left corner, or null for the default spot on the chart. */
  moveTo(place) {
    const s = this.host.style;
    if (!place) {
      this.place = null;
      Object.assign(s, { left: "auto", top: `${DEFAULT_PLACE.top}px`, right: `${DEFAULT_PLACE.right}px` });
      return;
    }
    this.place = this.#fit(place);
    Object.assign(s, { right: "auto", left: `${this.place.x}px`, top: `${this.place.y}px` });
  }

  /** Draw the state: { coin, mint, who, mine, live, busy, line: { tone, text } }. */
  show(view) {
    this.view = view;
    const { coin, mint, who, mine } = view;

    this.p("name").textContent = coin?.symbol || coin?.name || short(mint) || "No coin";
    this.p("cap").textContent = money(coin?.marketCap);
    const pic = this.p("pic");
    pic.hidden = !coin?.image;
    if (coin?.image && pic.getAttribute("src") !== coin.image) pic.src = coin.image;

    const badge = this.p("who");
    if (!who) {
      badge.dataset.state = "";
      badge.replaceChildren();
      badge.removeAttribute("title");
    } else if (who.signedIn) {
      badge.dataset.state = "in";
      badge.replaceChildren();
      badge.title = who.name ? `Signed in to pump.fun as @${who.name}` : "Signed in to pump.fun";
    } else {
      badge.dataset.state = "out";
      badge.removeAttribute("title");
      if (!badge.firstElementChild) {
        const link = document.createElement("a");
        link.href = PUMP_SITE;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = "Sign in";
        badge.replaceChildren(link);
      }
    }

    this.p("mine").hidden = !mine;
    if (mine) {
      const updates = mine.updates ? ` · ${mine.updates} update${mine.updates === 1 ? "" : "s"}` : "";
      this.p("mine-head").textContent = `Your callout ${ago(mine.at)}${updates}`;
      this.p("mine-note").textContent = mine.note;
      this.p("mine-note").title = mine.note;
      for (const name of ["likes", "views", "replies", "shares", "quotes"]) this.p(name).textContent = tally(mine[name]);
      this.p("live").toggleAttribute("data-on", !!view.live);
    }
    this.p("note").placeholder = mine ? "Post an update to your callout..." : "Why this coin?";

    const line = this.p("line");
    line.textContent = view.line?.text || "";
    line.dataset.tone = view.line?.tone || "";
    this.#sync();
  }

  #sync() {
    const { mint, who, mine, busy } = this.view;
    const text = this.note.trim();
    this.p("count").textContent = `${this.note.length}/${NOTE_LIMIT}`;
    const go = this.p("go");
    go.textContent = busy ? "Posting..." : mine ? "Update callout" : "Call out";
    go.disabled = !!busy || !mint || who?.signedIn === false || (mine ? !text : !text && !this.image);
  }

  #fit({ x, y }) {
    const maxX = Math.max(0, innerWidth - this.host.offsetWidth);
    const maxY = Math.max(0, innerHeight - this.host.offsetHeight);
    const snap = (v, max) => {
      const c = Math.min(max, Math.max(0, v));
      if (c < EDGE * 2) return Math.min(EDGE, max);
      if (c > max - EDGE * 2) return Math.max(0, max - EDGE);
      return c;
    };
    return { x: Math.round(snap(x, maxX)), y: Math.round(snap(y, maxY)) };
  }

  #wire() {
    // Keys pressed in the panel never reach the terminal's hotkeys.
    for (const type of ["keydown", "keyup", "keypress"]) this.host.addEventListener(type, (e) => e.stopPropagation());

    this.p("note").addEventListener("input", () => this.#sync());
    this.p("note").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !this.p("go").disabled) this.on.post();
    });
    this.p("go").addEventListener("click", () => this.on.post());
    this.p("fold").addEventListener("click", () => this.fold(!this.isFolded));
    this.p("more").addEventListener("click", () => this.showExtras(this.p("extras").hidden));
    this.p("use").addEventListener("click", () => this.on.useMint(this.p("mint").value.trim()));
    this.p("save").addEventListener("click", () => this.on.saveStarter(this.p("starter").value.trim()));

    this.p("attach").addEventListener("click", () => this.p("file").click());
    this.p("drop").addEventListener("click", () => {
      this.clearImage();
      this.#sync();
    });
    this.p("file").addEventListener("change", () => {
      const file = this.p("file").files?.[0];
      if (!file) return;
      if (!file.type.startsWith("image/") || file.size > IMAGE_LIMIT) {
        this.clearImage();
        this.show({ ...this.view, line: { tone: "bad", text: "Pick an image under 8 MB." } });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.image = { name: file.name, type: file.type, dataUrl: String(reader.result) };
        this.p("thumb").src = this.image.dataUrl;
        this.p("file-name").textContent = file.name;
        this.p("attached").hidden = false;
        this.#sync();
      };
      reader.readAsDataURL(file);
    });

    // Drag by the header. A press without a drag opens the folded pill.
    const bar = this.p("bar");
    let drag = null;
    bar.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button, a")) return;
      const box = this.host.getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, left: box.left, top: box.top, moved: false };
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      this.moveTo({ x: drag.left + dx, y: drag.top + dy });
    });
    const end = () => {
      if (!drag) return;
      const { moved } = drag;
      drag = null;
      if (moved) this.on.moved(this.place);
      else if (this.isFolded) this.fold(false);
    };
    bar.addEventListener("pointerup", end);
    bar.addEventListener("pointercancel", end);
  }
}
