// modules/colognes.js
// The Cologne Shop: colognes Snuk (the Scent tracker) has researched for me,
// my own shelf, and my wishlist. Snuk focuses on niche houses and fills in
// each card: notes, when to wear it, seasons, under- or overrated, and price.
// Nothing is bought here; it's my scent notebook.

const Colognes = {
  STATUS: { shelf: "My shelf", wish: "Wishlist", seen: "Researched" },
  SEASONS: ["spring", "summer", "fall", "winter"],
  VERDICTS: { underrated: "Underrated", fair: "Fairly rated", overrated: "Overrated" },
  editingId: null,
  openId: null,

  get items() {
    return App.data.colognes.items;
  },

  item(id) {
    return this.items.find((c) => c.id === id);
  },

  // Same cologne already saved? (Matched by name and house, ignoring case.)
  find(name, house) {
    const n = String(name || "").trim().toLowerCase();
    const h = String(house || "").trim().toLowerCase();
    return this.items.find((c) => c.name.toLowerCase() === n && (!h || !c.house || c.house.toLowerCase() === h));
  },

  statusText() {
    const shelf = this.items.filter((c) => c.status === "shelf").length;
    if (!this.items.length) return "Ask Snuk to sniff one out";
    return `${shelf} on shelf · ${this.items.length - shelf} researched`;
  },

  // ---------- Changing colognes (used by my taps and by Snuk) ----------

  // Add or update a cologne. Only the fields given are changed.
  save(id, f) {
    let c = this.item(id) || this.find(f.name, f.house);
    if (!c) {
      if (!String(f.name || "").trim()) throw new Error("Needs a name");
      c = { id: "c" + Date.now() + Math.floor(Math.random() * 100), name: "", house: "", status: "seen", added: Day.key() };
      this.items.push(c);
    }
    const text = (v, max) => String(v).trim().slice(0, max);
    const list = (v, max) => (Array.isArray(v) ? v : String(v).split(",")).map((x) => text(x, 40)).filter(Boolean).slice(0, max);
    if (f.name !== undefined) c.name = text(f.name, 60) || c.name;
    if (f.house !== undefined) c.house = text(f.house, 50);
    if (f.niche !== undefined) c.niche = Boolean(f.niche);
    if (f.description !== undefined) c.description = text(f.description, 600);
    if (f.notes !== undefined) {
      const n = f.notes || {};
      c.notes = { top: list(n.top || [], 8), heart: list(n.heart || [], 8), base: list(n.base || [], 8) };
    }
    if (f.when_to_wear !== undefined) c.wear = text(f.when_to_wear, 200);
    if (f.seasons !== undefined) c.seasons = list(f.seasons, 4).map((s) => s.toLowerCase()).filter((s) => this.SEASONS.includes(s));
    if (f.verdict !== undefined && this.VERDICTS[f.verdict]) c.verdict = f.verdict;
    if (f.verdict_why !== undefined) c.verdictWhy = text(f.verdict_why, 300);
    if (f.price !== undefined) { c.price = text(f.price, 120); c.priceChecked = Day.key(); }
    if (f.similar !== undefined) c.similar = list(f.similar, 4);
    if (f.sources !== undefined) {
      c.sources = (f.sources || []).filter((s) => s && /^https:\/\//.test(s.url || ""))
        .slice(0, 4).map((s) => ({ title: text(s.title || s.url, 60), url: text(s.url, 300) }));
    }
    if (f.status !== undefined && this.STATUS[f.status]) c.status = f.status;
    if (f.description !== undefined || f.notes !== undefined) c.researched = Day.key();
    return c;
  },

  remove(id) {
    App.data.colognes.items = this.items.filter((c) => c.id !== id);
  },

  // ---------- Drawing the screen ----------

  render(animate = false) {
    let i = 0;
    const html = ["shelf", "wish", "seen"].map((st) => {
      const list = this.items.filter((c) => c.status === st);
      if (!list.length) return "";
      return `<div class="section-title">${this.STATUS[st]} · ${list.length}</div>
        <div class="colognes">${list.map((c) => this.cardHtml(c, animate, i++)).join("")}</div>`;
    }).join("");
    document.getElementById("c-list").innerHTML = html ||
      `<p class="empty dim">No colognes yet. Ask ${esc(Tribe.name("scent"))} to research one, or tap + to add one you own.</p>`;
    const count = (st) => this.items.filter((c) => c.status === st).length;
    document.getElementById("c-summary").innerHTML = `
      <div class="lib-stat"><b class="mono">${count("shelf")}</b><span>on my shelf</span></div>
      <div class="lib-stat"><b class="mono">${count("wish")}</b><span>wishlist</span></div>
      <div class="lib-stat"><b class="mono">${this.items.filter((c) => c.researched).length}</b><span>researched</span></div>`;
    Tribe.mount("scent", document.getElementById("coach-scent"));
  },

  verdictChip(c) {
    return c.verdict ? `<span class="c-verdict v-${c.verdict}">${this.VERDICTS[c.verdict]}</span>` : "";
  },

  cardHtml(c, animate, i) {
    const seasons = (c.seasons || []).map((s) => `<span class="c-season s-${s}">${s}</span>`).join("");
    const notes = c.notes ? [...c.notes.top.slice(0, 1), ...c.notes.heart.slice(0, 1), ...c.notes.base.slice(0, 2)].join(" · ") : "";
    return `
      <button class="cologne panel${animate ? " anim" : ""}" style="--i:${i}" data-c="${c.id}">
        <span class="c-bottle" aria-hidden="true">${this.bottleSvg(c)}</span>
        <span class="c-text">
          <b>${esc(c.name)}</b>
          <span class="small dim">${esc(c.house || "Unknown house")}${c.niche === false ? " · Designer" : c.niche ? " · Niche" : ""}</span>
          ${c.researched ? `<span class="c-tags">${this.verdictChip(c)}${seasons}</span>` : `<span class="small" style="color:var(--scent)">Not researched yet · tap to ask ${esc(Tribe.name("scent"))}</span>`}
          ${notes ? `<span class="small c-notes">${esc(notes)}</span>` : ""}
          ${c.price ? `<span class="small mono c-price">${esc(c.price)}</span>` : ""}
        </span>
      </button>`;
  },

  // A little bottle, tinted by the scent's mood (warm for fall and winter, fresh for summer).
  bottleSvg(c) {
    const s = c.seasons || [];
    const color = s.includes("winter") || s.includes("fall") ? "#c9824a" : s.includes("summer") ? "#5fd0e0" : s.includes("spring") ? "#a6e36b" : "#f28fb0";
    return `<svg viewBox="0 0 40 56"><rect x="15" y="2" width="10" height="8" rx="2" fill="#3a3a44"/>
      <rect x="17" y="9" width="6" height="5" fill="#8a8a96"/>
      <rect x="6" y="14" width="28" height="40" rx="6" fill="${color}" opacity="0.28" stroke="${color}" stroke-width="1.6"/>
      <rect x="9" y="${54 - 26}" width="22" height="23" rx="4" fill="${color}" opacity="0.55"/>
      <rect x="11" y="22" width="18" height="10" rx="1.5" fill="#f2ead8" opacity="0.85"/>
      <path d="M10 18c2-1 3-1 4 1" stroke="#fff" stroke-width="1.4" opacity="0.6" fill="none"/></svg>`;
  },

  // ---------- The detail sheet ----------

  open(id) {
    const c = this.item(id);
    if (!c) return;
    this.openId = id;
    const row = (label, value) => (value ? `<div class="c-row"><span class="label dim">${label}</span><div>${value}</div></div>` : "");
    const notes = c.notes ? `
      <div class="c-pyramid">
        ${[["Top", c.notes.top], ["Heart", c.notes.heart], ["Base", c.notes.base]].map(([n, l]) =>
          `<div><span class="label dim">${n}</span><span>${l.length ? l.map(esc).join(", ") : "–"}</span></div>`).join("")}
      </div>` : "";
    const seasons = (c.seasons || []).map((s) => `<span class="c-season s-${s}">${s}</span>`).join("");
    const sources = (c.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join(" · ");
    const statusBtns = Object.entries(this.STATUS).map(([st, name]) =>
      `<button type="button" class="chip${c.status === st ? " on" : ""}" data-cs="${st}">${name}</button>`).join("");
    document.getElementById("c-detail").innerHTML = `
      <div class="c-head">
        <span class="c-bottle big">${this.bottleSvg(c)}</span>
        <div><b class="c-title">${esc(c.name)}</b>
        <div class="small dim">${esc(c.house || "Unknown house")}${c.niche === false ? " · Designer" : c.niche ? " · Niche" : ""}</div>
        <div class="c-tags">${this.verdictChip(c)}${seasons}</div></div>
      </div>
      ${c.researched ? "" : `<p class="small dim">Not researched yet.</p>`}
      ${c.description ? `<p class="c-desc">${esc(c.description)}</p>` : ""}
      ${notes}
      ${row("When to wear", esc(c.wear || ""))}
      ${row("Verdict", c.verdict ? `<b>${this.VERDICTS[c.verdict]}.</b> ${esc(c.verdictWhy || "")}` : "")}
      ${row("Price", c.price ? `${esc(c.price)} <span class="small dim">(checked ${Day.label(c.priceChecked)})</span>` : "")}
      ${row("If you like it, also try", (c.similar || []).map(esc).join(", "))}
      ${sources ? `<div class="small dim c-sources">Sources: ${sources}</div>` : ""}
      <div class="c-status">${statusBtns}</div>
      <button type="button" class="btn ghost wide" data-c-act="ask">${c.researched ? `Ask ${esc(Tribe.name("scent"))} to re-check` : `Ask ${esc(Tribe.name("scent"))} to research it`}</button>`;
    const del = document.getElementById("c-delete");
    del.textContent = "Delete";
    del.dataset.armed = "";
    App.openSheet("cologne-sheet");
  },

  // Hand a cologne to Snuk: research it (or re-check price and opinions).
  askSnuk(c) {
    App.closeSheet("cologne-sheet");
    if (!Tribe.enabled()) return App.toast("Wake up the tribe first (Settings & backup)");
    const what = `${c.name}${c.house ? ` by ${c.house}` : ""}`;
    Tribe.send("scent", c.researched
      ? `Re-check ${what}: current price and what people think now. Update its card.`
      : `Research ${what} and fill in its card.`);
    document.getElementById("coach-scent").scrollIntoView({ behavior: "smooth", block: "start" });
  },

  init() {
    document.getElementById("c-list").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-c]");
      if (b) this.open(b.dataset.c);
    });
    document.getElementById("c-detail").addEventListener("click", (ev) => {
      const c = this.item(this.openId);
      const st = ev.target.closest("[data-cs]");
      if (st && c) {
        c.status = st.dataset.cs;
        App.save();
        this.render();
        this.open(c.id);
      }
      if (ev.target.closest("[data-c-act=ask]") && c) this.askSnuk(c);
    });
    document.getElementById("c-close").onclick = () => App.closeSheet("cologne-sheet");
    document.getElementById("c-delete").onclick = (ev) => {
      const btn = ev.target;
      if (!btn.dataset.armed) { btn.dataset.armed = "1"; btn.textContent = "Tap again"; return; }
      this.remove(this.openId);
      App.save();
      App.closeSheet("cologne-sheet");
      this.render();
    };
    // Add one by hand (name and house); Snuk can research it after.
    document.getElementById("c-add").onclick = () => {
      document.getElementById("ca-name").value = "";
      document.getElementById("ca-house").value = "";
      document.getElementById("ca-status").value = "shelf";
      App.openSheet("cologne-add-sheet");
      document.getElementById("ca-name").focus();
    };
    document.getElementById("cologne-add-form").onsubmit = (ev) => {
      ev.preventDefault();
      const name = document.getElementById("ca-name").value.trim();
      if (!name) return;
      const c = this.save(null, { name, house: document.getElementById("ca-house").value, status: document.getElementById("ca-status").value });
      App.closeSheet("cologne-add-sheet");
      App.save();
      this.render();
      App.toast(`${c.name} added`);
    };
    document.getElementById("ca-cancel").onclick = () => App.closeSheet("cologne-add-sheet");
  },
};
