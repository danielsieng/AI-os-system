// modules/artifacts.js
// Real wins crafted into objects for my trophy cave. Unlike badges (the same
// for everyone), each artifact carries my real numbers and the real date.
// They are copied into data.artifacts.items and kept forever, even if the
// book, workout or epic quest that made them is deleted later.

const Artifacts = {
  get a() {
    return App.data.artifacts;
  },

  // Big lifts that earn a spear, and the weights that count.
  LIFTS: [
    ["bench", /bench/i], ["squat", /squat/i], ["deadlift", /dead ?lift/i],
    ["ohp", /overhead|ohp|military|shoulder press/i], ["row", /\brow/i],
  ],
  SPEAR_AT: [135, 185, 225, 275, 315, 405],
  FANG_AT: [7, 14, 30, 60, 100],
  CLUB_AT: [25, 50, 100],

  KINDS: {
    spear: "Spear", scroll: "Scroll", fang: "Fang necklace", axe: "Stone axe", club: "Cave club",
  },

  // ---------- Finding wins in my data ----------

  // Every artifact my data has earned, oldest first. Each has a unique key,
  // so the same win is never crafted twice.
  found() {
    const out = [];
    const workouts = App.data.gym.workouts.slice().sort((x, y) => (x.day + x.end > y.day + y.end ? 1 : -1));

    // Spears: the first time a big lift crosses each weight. If one night
    // crosses several at once, only the heaviest is crafted (one spear, not three).
    const passed = {};
    for (const w of workouts) {
      for (const [lift, re] of this.LIFTS) {
        let best = null;
        for (const ex of w.exercises) {
          if (!re.test(ex.name)) continue;
          for (const s of ex.sets) if (!best || s.w > best.w) best = { ...s, name: ex.name };
        }
        if (!best) continue;
        const crossed = this.SPEAR_AT.filter((t) => best.w >= t && !(passed[lift] || []).includes(t));
        if (!crossed.length) continue;
        passed[lift] = (passed[lift] || []).concat(crossed);
        const t = crossed[crossed.length - 1];
        out.push({
          key: `spear:${lift}:${t}`, kind: "spear", tier: this.SPEAR_AT.indexOf(t), day: w.day,
          title: `${t} lb ${best.name}`,
          detail: `${best.name} ${best.w} lb × ${best.r} · ${w.name} night`,
          story: `Forged the night you first moved ${t} lb on ${best.name}. Every spear in this cave was once a weight you couldn't lift.`,
        });
      }
    }

    // Scrolls: every finished book.
    for (const b of App.data.library.books.filter((x) => x.status === "done" && x.finished)) {
      out.push({
        key: `scroll:${b.id}`, kind: "scroll", tier: 0, day: b.finished,
        title: b.title, detail: `${b.title}${b.author ? ` by ${b.author}` : ""}${b.pages ? ` · ${b.pages} pages` : ""}`,
        story: "Carved into bark when you turned the last page. What you read here stays with you.",
      });
    }

    // Fang necklaces: the night my best streak first reached each length.
    for (const [n, day] of this.streakDays()) {
      out.push({
        key: `fang:${n}`, kind: "fang", tier: this.FANG_AT.indexOf(n), day,
        title: `${n}-night streak`, detail: `${n} nights in a row, every quest cleared`,
        story: `Strung with fangs, one for every night of an unbroken ${n}-night streak.`,
      });
    }

    // Stone axes: every epic quest I finished.
    for (const q of App.data.epic.quests.filter((x) => x.done)) {
      out.push({
        key: `axe:${q.id}`, kind: "axe", tier: 0, day: q.done,
        title: q.title, detail: `Epic quest finished · ${q.milestones.length} steps`,
        story: `Chipped from stone when you finished the epic quest "${q.title}". Big goals fall one step at a time.`,
      });
    }

    // Cave clubs: my 25th, 50th and 100th workout.
    workouts.forEach((w, i) => {
      if (!this.CLUB_AT.includes(i + 1)) return;
      out.push({
        key: `club:${i + 1}`, kind: "club", tier: this.CLUB_AT.indexOf(i + 1), day: w.day,
        title: `Workout #${i + 1}`, detail: `${w.name} night · workout number ${i + 1}`,
        story: `Your ${i + 1}th trip to the cave gym. The club grows heavier with every hunt.`,
      });
    });

    return out;
  },

  // [streak length, day it was first reached] for each fang tier reached.
  streakDays() {
    const keys = Object.keys(App.data.log).filter((k) => App.data.log[k].bonus).sort();
    const got = [];
    let run = 0, prev = null;
    for (const k of keys) {
      run = prev && Day.previous(k) === prev ? run + 1 : 1;
      prev = k;
      if (this.FANG_AT.includes(run) && !got.some(([n]) => n === run)) got.push([run, k]);
    }
    return got;
  },

  // Runs after every save (from Game.check). The very first time, past wins
  // are crafted quietly with one toast; after that each new one is celebrated.
  check() {
    const have = new Set(this.a.items.map((x) => x.key));
    const fresh = this.found().filter((x) => !have.has(x.key));
    if (!fresh.length && this.a.seeded) return false;
    for (const x of fresh) this.a.items.push(x);
    if (!this.a.seeded) {
      this.a.seeded = true;
      if (fresh.length) setTimeout(() => App.toast(`Trophy cave: ${fresh.length} artifact${fresh.length === 1 ? "" : "s"} crafted from your past wins`), 1200);
      return true;
    }
    for (const x of fresh) App.celebrate(`${this.KINDS[x.kind]} Crafted`, x.detail, "✦");
    return true;
  },

  // ---------- Drawing ----------

  // The trophy cave, on the Tribe screen under the cave wall.
  html() {
    const items = this.a.items.slice().sort((x, y) => (x.day > y.day ? -1 : 1));
    const body = items.length
      ? items.map((x, i) => `
          <button class="artifact" data-art="${i}" aria-label="${esc(this.KINDS[x.kind])}: ${esc(x.title)}">
            <span class="art-pic">${this.svg(x)}</span>
            <span class="art-name">${esc(x.title)}</span>
            <span class="art-date">${Day.label(x.day)}</span>
          </button>`).join("")
      : `<p class="small dim art-empty">Your real wins become artifacts here: a spear for a big lift, a scroll for every book, a fang necklace for long streaks, a stone axe for each epic quest and a club for workout milestones.</p>`;
    this.sorted = items;
    return `<div class="section-title">Trophy cave · ${items.length} artifact${items.length === 1 ? "" : "s"}</div>
      <div class="cave panel">${body}</div>`;
  },

  render() {
    document.getElementById("tribe-cave").innerHTML = this.html();
  },

  show(i) {
    const x = this.sorted[i];
    if (!x) return;
    document.getElementById("art-body").innerHTML = `
      <div class="art-big">${this.svg(x)}</div>
      <div class="label" style="color:var(--xp)">${esc(this.KINDS[x.kind])}</div>
      <b class="art-title">${esc(x.title)}</b>
      <div class="mono small">${esc(x.detail)}</div>
      <p class="art-story">${esc(x.story)}</p>
      <div class="small dim">Earned ${Day.label(x.day)}</div>`;
    App.openSheet("artifact-sheet");
  },

  init() {
    document.getElementById("tribe-cave").addEventListener("click", (e) => {
      const b = e.target.closest("[data-art]");
      if (b) this.show(Number(b.dataset.art));
    });
    document.getElementById("art-close").onclick = () => App.closeSheet("artifact-sheet");
  },

  // ---------- Original drawings (one per kind, richer at higher tiers) ----------

  METALS: ["#9a9aa4", "#b98a5a", "#d8a657", "#e8c46a", "#f2e2a0", "#bff6ff"],

  svg(x) {
    const t = x.tier || 0;
    if (x.kind === "spear") {
      const tip = this.METALS[Math.min(t, this.METALS.length - 1)];
      return `<svg viewBox="0 0 64 64"><path d="M12 54L44 22" stroke="#8b6239" stroke-width="4" stroke-linecap="round"/>
        <path d="M40 18l14-10-6 16-4 2z" fill="${tip}"/><path d="M40 26l-6 2 4-6" fill="${tip}" opacity="0.8"/>
        <path d="M18 44l6 6M21 41l6 6" stroke="#c9b48a" stroke-width="2"/>${t >= 3 ? `<circle cx="50" cy="12" r="10" fill="${tip}" opacity="0.18"/>` : ""}</svg>`;
    }
    if (x.kind === "scroll") {
      return `<svg viewBox="0 0 64 64"><rect x="14" y="14" width="36" height="36" rx="3" fill="#d9c49a"/>
        <rect x="10" y="10" width="44" height="8" rx="4" fill="#a07a4c"/><rect x="10" y="46" width="44" height="8" rx="4" fill="#a07a4c"/>
        <path d="M20 25h24M20 31h20M20 37h22" stroke="#7a5a35" stroke-width="2" stroke-linecap="round"/>
        <path d="M32 54v6" stroke="#b39dff" stroke-width="3" stroke-linecap="round"/></svg>`;
    }
    if (x.kind === "fang") {
      const n = 3 + t * 2;
      const fangs = Array.from({ length: n }, (_, i) => {
        const a = Math.PI * (0.15 + (0.7 * i) / (n - 1));
        const cx = 32 - Math.cos(a) * 20, cy = 18 + Math.sin(a) * 22;
        return `<path d="M${cx - 2.5} ${cy}l2.5 ${8 + (i === (n - 1) / 2 ? 4 : 0)} 2.5-8z" fill="#f2ead8"/>`;
      }).join("");
      return `<svg viewBox="0 0 64 64"><path d="M12 22c4 20 36 20 40 0" stroke="#6b4a2c" stroke-width="2" fill="none"/>${fangs}
        ${t >= 2 ? `<circle cx="32" cy="42" r="3" fill="#ff5a7a"/>` : ""}</svg>`;
    }
    if (x.kind === "axe") {
      return `<svg viewBox="0 0 64 64"><path d="M22 56L40 12" stroke="#8b6239" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M36 14c10-4 20 2 20 12-6-2-12-1-17 3z" fill="#7d8089"/><path d="M38 16c6-2 12 0 15 5" stroke="#b5b8c2" stroke-width="1.5" fill="none"/>
        <path d="M33 26l9-7" stroke="#c9b48a" stroke-width="3" stroke-linecap="round"/></svg>`;
    }
    // Cave club, more studs at higher tiers.
    const studs = [[40, 18], [46, 26], [36, 26], [44, 12], [50, 20]].slice(0, 2 + t)
      .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="2" fill="#d9cfb8"/>`).join("");
    return `<svg viewBox="0 0 64 64"><path d="M14 56l12-14" stroke="#6b4a2c" stroke-width="5" stroke-linecap="round"/>
      <path d="M24 44c-4-10 4-30 18-34 10-2 14 8 8 18-6 9-16 18-26 16z" fill="#8b6239"/>${studs}</svg>`;
  },
};
