// modules/vision.js
// The why behind everything: my vision stone (one creed for my life, plus one
// line per Ascension phase), and my titles (names earned from my last 14 nights).
// The words on the stone are always mine; the app never fills them in.

const Vision = {
  get v() {
    return App.data.vision;
  },

  PHASES: [["body", "Body"], ["mind", "Mindset"], ["money", "Money"], ["youtube", "YouTube"]],
  KEEP_AFTER_DAYS: 30, // edits after this many days keep the old stone in history
  RECARVE_DAYS: 365, // once a year, the card asks me to re-carve

  isEmpty() {
    return !this.v.creed.trim();
  },

  daysSince(key) {
    return key ? Math.round((Game.toDate(Day.key()) - Game.toDate(key)) / 864e5) : 0;
  },

  dueRecarve() {
    return !this.isEmpty() && this.daysSince(this.v.carved) >= this.RECARVE_DAYS;
  },

  // The line a quest or epic step fed, for toasts: " · strong provider".
  tag(phase) {
    const t = (this.v.lines[phase] || "").trim();
    if (!t) return "";
    return " · " + (t.length > 34 ? t.slice(0, 32).trim() + "…" : t);
  },

  // Save new words. If the stone was carved more than 30 days ago,
  // the old version is kept as a smaller stone in history.
  carve(creed, lines) {
    const v = this.v;
    creed = String(creed || "").trim().slice(0, 300);
    const clean = {};
    for (const [id] of this.PHASES) clean[id] = String(lines[id] || "").trim().slice(0, 120);
    const same = creed === v.creed && this.PHASES.every(([id]) => clean[id] === (v.lines[id] || ""));
    if (same) return false;
    const old = !this.isEmpty() && this.daysSince(v.carved) > this.KEEP_AFTER_DAYS;
    if (old) v.history.push({ creed: v.creed, lines: { ...v.lines }, carved: v.carved, until: Day.key() });
    // Small fixes in the first 30 days keep the original carving date.
    if (old || !v.carved || this.isEmpty()) v.carved = Day.key();
    v.creed = creed;
    v.lines = clean;
    if (this.isEmpty()) v.carved = null;
    return true;
  },

  // ---------- Drawing ----------

  // Small card at the top of the home screen.
  cardHtml() {
    if (this.isEmpty()) {
      return `
        <button class="vcard panel empty" data-act="vision">
          <span class="vcard-stone" aria-hidden="true">${this.stoneSvg(true)}</span>
          <span><span class="label">Vision stone</span><b>Carve your vision stone</b>
          <span class="small dim">Who you're becoming and why, in your own words.</span></span>
        </button>`;
    }
    const due = this.dueRecarve()
      ? `<span class="small" style="color:var(--xp)">A year has passed. Time to re-carve your stone.</span>` : "";
    return `
      <button class="vcard panel" data-act="vision">
        <span class="vcard-stone" aria-hidden="true">${this.stoneSvg()}</span>
        <span><span class="label">Vision stone</span>
        <span class="vcard-creed">“${esc(this.v.creed)}”</span>${due}</span>
      </button>`;
  },

  // A carved standing stone (original drawing). Blank when nothing is carved yet.
  stoneSvg(blank = false, small = false) {
    const lines = blank ? "" : `<path d="M14 18h20M12 25h24M14 32h18M16 39h14" stroke="${small ? "#8a8a96" : "#3cf2c8"}" stroke-width="2" stroke-linecap="round" opacity="0.85"/>`;
    return `<svg viewBox="0 0 48 64" aria-hidden="true">
      <path d="M8 60L6 20C6 9 14 3 24 3s18 6 18 17l-2 40z" fill="${small ? "#4a4a55" : "#5d5f6b"}"/>
      <path d="M8 60L6 20C6 9 14 3 24 3c-6 3-11 9-11 18l1 39z" fill="#000" opacity="0.18"/>
      <path d="M2 61h44" stroke="#2a2a30" stroke-width="3" stroke-linecap="round"/>
      ${lines}</svg>`;
  },

  // The stone in the village (old stones stand smaller beside it).
  villageHtml() {
    const old = this.v.history.slice(-3).map((_, i) =>
      `<span class="vstone-old" style="--i:${i}">${this.stoneSvg(false, true)}</span>`).join("");
    return `<button class="prop vstone${this.isEmpty() ? " blank" : ""}" data-act="vision" style="left:27%;top:${Village.Y(87)}%" aria-label="Vision stone">
      ${old}<span class="vstone-main">${this.stoneSvg(this.isEmpty())}</span></button>`;
  },

  // ---------- The sheet ----------

  open(edit = false) {
    const v = this.v;
    const read = document.getElementById("vs-read");
    const form = document.getElementById("vision-form");
    const editing = edit || this.isEmpty();
    read.classList.toggle("hidden", editing);
    form.classList.toggle("hidden", !editing);
    if (editing) {
      document.getElementById("vs-creed").value = v.creed;
      for (const [id] of this.PHASES) document.getElementById("vs-" + id).value = v.lines[id] || "";
      document.getElementById("vs-note").textContent = this.isEmpty()
        ? "Write it in your own words: who you're becoming, and who you're doing this for."
        : this.daysSince(v.carved) > this.KEEP_AFTER_DAYS
          ? "Re-carving: your current stone will be kept as a smaller stone beside the new one."
          : "Small fixes are fine. Your carving date stays the same.";
    } else {
      const lines = this.PHASES.filter(([id]) => v.lines[id]).map(([id, name]) =>
        `<div class="vs-line"><span class="label dim">${name}</span><span>${esc(v.lines[id])}</span></div>`).join("");
      const history = v.history.slice().reverse().map((h) => `
        <div class="vs-old"><span class="vs-old-stone">${this.stoneSvg(false, true)}</span>
          <span><span class="small dim">${Day.label(h.carved)} to ${Day.label(h.until)}</span>
          <span class="small">“${esc(h.creed)}”</span></span></div>`).join("");
      read.innerHTML = `
        <div class="vs-stone">
          <div class="vs-creed">“${esc(v.creed)}”</div>
          ${lines}
          <div class="small dim">Carved ${Day.label(v.carved)}</div>
        </div>
        ${this.dueRecarve() ? `<p class="small" style="color:var(--xp)">A year has passed since you carved this. Read it, look at how far you've come, and re-carve it as who you are now.</p>` : ""}
        ${history ? `<div class="section-title">Older stones</div>${history}` : ""}
        <div class="sheet-actions">
          <button type="button" class="btn ghost" data-vs="close">Close</button>
          <button type="button" class="btn" data-vs="edit">${this.dueRecarve() ? "Re-carve" : "Edit ✎"}</button>
        </div>`;
    }
    App.openSheet("vision-sheet");
  },

  init() {
    document.getElementById("vs-read").addEventListener("click", (e) => {
      const b = e.target.closest("[data-vs]");
      if (!b) return;
      if (b.dataset.vs === "edit") this.open(true);
      else App.closeSheet("vision-sheet");
    });
    document.getElementById("vision-form").onsubmit = (e) => {
      e.preventDefault();
      const lines = {};
      for (const [id] of this.PHASES) lines[id] = document.getElementById("vs-" + id).value;
      const was = this.isEmpty();
      const changed = this.carve(document.getElementById("vs-creed").value, lines);
      App.closeSheet("vision-sheet");
      if (!changed) return;
      App.save();
      App.renderHome();
      if (document.getElementById("view-tribe") && !document.getElementById("view-tribe").classList.contains("hidden")) Tribe.render();
      if (was && !this.isEmpty()) App.celebrate("Vision Carved", "Your why is set in stone. Every quest now points somewhere.", "◆");
      else App.toast("Stone carved");
    };
    document.getElementById("vs-cancel").onclick = () => App.closeSheet("vision-sheet");
  },
};

// ---------- Titles ----------
// Earned from my last 14 nights, so they fade on their own when I slack.

const Titles = {
  get t() {
    return App.data.titles;
  },

  WINDOW: 14, // nights counted
  FAMILIES: [
    { id: "gym", names: ["Iron Hunter", "Iron Chief"], at: [4, 8], unit: "workouts" },
    { id: "read", names: ["Keeper of Scrolls", "Lore Master"], at: [50, 150], unit: "pages read" },
    { id: "fire", names: ["Flame Bearer", "Fire Walker"], at: [7, 12], unit: "nights all quests cleared" },
    { id: "night", names: ["Night Warden", "Night Sentinel"], at: [7, 12], unit: "journal nights" },
    { id: "stone", names: ["Stone Mind", "Mountain Mind"], at: [2, 5], unit: "epic quest steps" },
    { id: "herb", names: ["Herb Keeper", "Herb Sage"], at: [10, 14], unit: "supplement days" },
  ],
  WANDERER: "Wanderer",

  // My own name for a title, or the starter one.
  name(id, tier) {
    const f = this.FAMILIES.find((x) => x.id === id);
    return this.t.names[`${id}:${tier}`] || f.names[tier];
  },

  // The last 14 day keys, today first.
  windowDays() {
    const keys = [];
    let k = Day.key();
    for (let i = 0; i < this.WINDOW; i++, k = Day.previous(k)) keys.push(k);
    return keys;
  },

  // How much of each thing I did in the last 14 nights.
  counts() {
    const keys = this.windowDays();
    const set = new Set(keys);
    const days = keys.map((k) => App.data.log[k] || {});
    const suppQ = App.data.quests.find((q) => q.auto === "supps");
    return {
      gym: App.data.gym.workouts.filter((w) => set.has(w.day)).length,
      read: days.reduce((a, d) => a + (d.read || []).reduce((b, r) => b + (r.pages || 0), 0), 0),
      fire: days.filter((d) => d.bonus).length,
      night: days.filter((d) => d.journal).length,
      stone: days.reduce((a, d) => a + (d.epic || []).filter((e) => !/^goal:|:done$/.test(e.ref)).length, 0),
      herb: suppQ ? days.filter((d) => (d.done || {})[suppQ.id]).length : 0,
    };
  },

  // Every family with its count and current tier (-1 = not earned).
  progress() {
    const c = this.counts();
    return this.FAMILIES.map((f) => {
      const tier = f.at[1] <= c[f.id] ? 1 : f.at[0] <= c[f.id] ? 0 : -1;
      return { ...f, count: c[f.id], tier, name: tier >= 0 ? this.name(f.id, tier) : null };
    });
  },

  earned() {
    return this.progress().filter((p) => p.tier >= 0);
  },

  // The title I carry: the one I picked if I still hold it, else my strongest.
  current() {
    const earned = this.earned();
    if (!earned.length) return { id: null, name: this.WANDERER };
    const picked = earned.find((p) => p.id === this.t.shown);
    if (picked) return picked;
    return earned.slice().sort((a, b) => b.tier - a.tier)[0];
  },

  // Runs after every save (from Game.check). Keeps the history of titles
  // held, with dates. Toasts a new title; says nothing when one fades.
  check() {
    const held = this.t.held;
    const now = new Set(this.earned().flatMap((p) => (p.tier === 1 ? [`${p.id}:0`, `${p.id}:1`] : [`${p.id}:0`])));
    const open = new Set(held.filter((h) => !h.to).map((h) => h.key));
    let changed = false;
    const fresh = [];
    for (const key of now) {
      if (open.has(key)) continue;
      held.push({ key, from: Day.key(), to: null });
      fresh.push(key);
      changed = true;
    }
    for (const h of held) {
      if (!h.to && !now.has(h.key)) { h.to = Day.key(); changed = true; }
    }
    if (fresh.length) {
      // Only name the strongest new one.
      const best = fresh.sort((a, b) => Number(b.split(":")[1]) - Number(a.split(":")[1]))[0];
      const [id, tier] = best.split(":");
      setTimeout(() => App.toast(`New title: ${this.name(id, Number(tier))}`), 900);
    }
    return changed;
  },

  // ---------- The sheet ----------

  open() {
    const cur = this.current();
    const rows = this.progress().map((p) => {
      const next = p.tier < 1 ? p.at[p.tier + 1] : null;
      const pct = Math.min(100, (p.count / (next || p.at[1])) * 100);
      const nextName = p.tier < 1 ? this.name(p.id, p.tier + 1) : null;
      return `
        <div class="ti-row${p.tier >= 0 ? " got" : ""}">
          <div class="ti-head">
            <span><b>${esc(p.tier >= 0 ? p.name : this.name(p.id, 0))}</b>
            <span class="small dim">${p.tier === 1 ? "Top tier" : p.tier === 0 ? `Next: ${esc(nextName)}` : "Not earned yet"}</span></span>
            ${p.tier >= 0 ? `<button class="btn ghost ti-show${cur.id === p.id ? " on" : ""}" data-ti-show="${p.id}">${cur.id === p.id ? "Showing" : "Show"}</button>` : ""}
            <button class="ti-edit" data-ti-edit="${p.id}" aria-label="Rename">✎</button>
          </div>
          <span class="bar thin"><i style="width:${pct}%"></i></span>
          <span class="small dim mono">${p.count}${next ? ` / ${next}` : ""} ${p.unit} in the last ${this.WINDOW} nights</span>
        </div>`;
    }).join("");
    const held = this.t.held.slice().reverse().map((h) => {
      const [id, tier] = h.key.split(":");
      return `<div class="ti-held"><span>${esc(this.name(id, Number(tier)))}</span>
        <span class="small dim">${Day.label(h.from)} to ${h.to ? Day.label(h.to) : "now"}</span></div>`;
    }).join("");
    document.getElementById("titles-body").innerHTML = `
      <p class="small dim">Titles come from your last ${this.WINDOW} nights. Keep it up and they stay or grow; slack for 2 weeks and they fade back to ${this.WANDERER}.</p>
      ${rows}
      <div class="section-title">Titles you've held</div>
      ${held || `<p class="small dim">None yet. Your first one is close.</p>`}`;
    App.openSheet("titles-sheet");
  },

  init() {
    document.getElementById("title-chip").onclick = () => this.open();
    document.getElementById("ti-close").onclick = () => App.closeSheet("titles-sheet");
    document.getElementById("titles-body").addEventListener("click", (e) => {
      const show = e.target.closest("[data-ti-show]");
      const edit = e.target.closest("[data-ti-edit]");
      if (show) {
        this.t.shown = show.dataset.tiShow;
        App.save();
        App.renderHome();
        this.open();
      } else if (edit) {
        const id = edit.dataset.tiEdit;
        App.closeSheet("titles-sheet");
        Gym.openText("Rename this title (first line, then the top tier)", `${this.name(id, 0)}\n${this.name(id, 1)}`, true, (text) => {
          const [a, b] = text.split("\n").map((x) => x.trim().slice(0, 24));
          if (a) this.t.names[`${id}:0`] = a;
          if (b) this.t.names[`${id}:1`] = b;
          App.save();
          App.renderHome();
          this.open();
        });
        document.getElementById("gs-hint").textContent = "Two lines: the title, then its top tier.";
        document.getElementById("gs-text").rows = 2;
      }
    });
  },
};
