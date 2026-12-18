// modules/game.js
// The fun layer on top of everything: RPG stats, the weekly mammoth hunt,
// cave-wall badges and little sounds. It reads my data and adds rewards;
// it never removes anything.

const Game = {
  get g() {
    return App.data.game;
  },

  // ---------- Days and weeks ----------

  // Turn a day key ("2026-12-14") into a Date at noon, and back.
  toDate(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d, 12);
  },
  toKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  },

  // Weeks start on Monday. Returns the 7 day keys of a day's week.
  weekDays(key = Day.key()) {
    const d = this.toDate(key);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // back to Monday
    return Array.from({ length: 7 }, (_, i) => this.toKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, 12)));
  },

  // XP earned on one day, without hunt rewards (so the reward can't hit the beast).
  dayXp(day = {}) {
    let xp = day.bonus || 0;
    for (const d of Object.values(day.done || {})) xp += d.xp;
    for (const g of day.gym || []) xp += g.xp;
    for (const r of day.read || []) xp += r.xp;
    for (const s of day.sleep || []) xp += s.xp;
    for (const s of day.money || []) xp += s.xp;
    for (const s of day.todo || []) xp += s.xp;
    for (const e of day.epic || []) xp += e.xp;
    if (day.journal) xp += day.journal.xp;
    return xp;
  },

  weekSummary(key = Day.key()) {
    const days = this.weekDays(key).map((k) => App.data.log[k] || {});
    return {
      xp: days.reduce((a, d) => a + this.dayXp(d), 0),
      workouts: days.reduce((a, d) => a + (d.gym || []).length, 0),
      allQuestDays: days.filter((d) => d.bonus).length,
      pagesRead: days.reduce((a, d) => a + (d.read || []).reduce((b, r) => b + (r.pages || 0), 0), 0),
    };
  },

  // Longest run of fully cleared days ever (used for village unlocks).
  bestStreak() {
    const keys = Object.keys(App.data.log).filter((k) => App.data.log[k].bonus).sort();
    let best = 0, run = 0, prev = null;
    for (const k of keys) {
      run = prev && Day.previous(k) === prev ? run + 1 : 1;
      best = Math.max(best, run);
      prev = k;
    }
    return best;
  },

  // ---------- RPG stats ----------

  // Strength from the gym, Vitality from body habits, Focus from mindset and reading.
  stats() {
    const xp = App.xp();
    const make = (id, name, value, color) => ({ id, name, xp: value, level: 1 + Math.floor(value / 100), into: value % 100, color });
    return [
      make("str", "Strength", xp.gym, "#ff7a59"),
      make("vit", "Vitality", xp.body - xp.gym, "#3cf2c8"),
      make("foc", "Focus", xp.mind, "#b39dff"),
    ];
  },

  // ---------- The weekly mammoth hunt ----------

  BEASTS: ["Grumbletusk", "Old Frostback", "Thunderhoof", "Mudtooth", "Ironhide", "Snowmaw", "Boulderback", "Longtusk"],
  HUNT_XP: 100,

  hunt(key = Day.key()) {
    const days = this.weekDays(key);
    const week = days[0];
    const won = this.g.hunts.find((h) => h.week === week);
    // A new name each week, and a tougher beast after every win.
    const n = Math.floor(this.toDate(week).getTime() / (7 * 864e5));
    const wins = this.g.hunts.filter((h) => h.week < week).length;
    const hp = Math.min(1500, 600 + 100 * wins);
    const dmg = days.reduce((a, k) => a + this.dayXp(App.data.log[k]), 0);
    const daysLeft = 7 - days.indexOf(key);
    return { week, name: this.BEASTS[n % this.BEASTS.length], hp, dmg: Math.min(dmg, hp), daysLeft, won: Boolean(won) };
  },

  // ---------- The monthly boss ----------
  // A big beast each calendar month (by my 4 PM day). It only takes damage from
  // epic quest steps: any week of the month where I finish at least one step
  // lands one strike. Three strikes and it falls.

  BOSSES: ["Gorrak the Cave Bear", "Skarnfang", "Hollowjaw", "Mother Frost", "Old Grimhide", "Thornback", "Ashmaw", "Stonebelly", "Nightclaw", "Bramblehorn", "Ruinfang", "Kragmor"],
  BOSS_STRIKES: 3,
  BOSS_XP: 300, // that's 30 shells

  boss(key = Day.key()) {
    const month = key.slice(0, 7); // "2026-12"
    const won = this.g.bosses.find((b) => b.month === month);
    // Weeks this month in which I finished an epic quest step (weekly goals don't count).
    const weeks = new Set();
    for (const [k, day] of Object.entries(App.data.log)) {
      if (k.slice(0, 7) !== month) continue;
      if ((day.epic || []).some((e) => !String(e.ref).startsWith("goal:"))) weeks.add(this.weekDays(k)[0]);
    }
    const d = this.toDate(key);
    const daysLeft = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
    const thisWeek = weeks.has(this.weekDays(key)[0]);
    return {
      month, name: this.BOSSES[d.getMonth()], strikes: Math.min(weeks.size, this.BOSS_STRIKES),
      need: this.BOSS_STRIKES, daysLeft, thisWeek, won: Boolean(won),
    };
  },

  // ---------- Night journal ----------
  // One tap at the end of my shift: energy 1 to 5, plus an optional short note.

  JOURNAL_XP: 5,
  ENERGY: ["", "Drained", "Low", "Okay", "Good", "Fired up"],

  setEnergy(n) {
    const day = Quests.today();
    const first = !day.journal;
    day.journal = { energy: n, note: day.journal?.note || "", xp: this.JOURNAL_XP };
    App.save();
    App.renderHome();
    if (first) { App.toast(`Night logged · +${this.JOURNAL_XP} XP`); this.sound("tick"); }
  },

  openNote() {
    const j = Quests.today().journal;
    document.getElementById("jn-text").value = j?.note || "";
    App.openSheet("journal-sheet");
    document.getElementById("jn-text").focus();
  },

  initJournal() {
    document.getElementById("journal-form").onsubmit = (e) => {
      e.preventDefault();
      const day = Quests.today();
      const note = document.getElementById("jn-text").value.trim().slice(0, 200);
      if (!day.journal) day.journal = { energy: 3, note: "", xp: this.JOURNAL_XP };
      day.journal.note = note;
      App.closeSheet("journal-sheet");
      App.save();
      App.renderHome();
    };
    document.getElementById("jn-cancel").onclick = () => App.closeSheet("journal-sheet");
  },

  // The last few nights, for the tribe (Ugo uses it at the council).
  journal(days = 14) {
    const out = [];
    let k = Day.key();
    for (let i = 0; i < days; i++, k = Day.previous(k)) {
      const j = App.data.log[k]?.journal;
      if (j) out.push({ day: k, energy: j.energy, note: j.note || undefined });
    }
    return out;
  },

  // ---------- Badges carved on the cave wall ----------

  BADGES: [
    { id: "first_quest", name: "First Mark", desc: "Complete your first quest", glyph: "tablet", test: (s) => s.questsDone >= 1 },
    { id: "clean_sweep", name: "Clean Sweep", desc: "Clear every quest in one day", glyph: "tablet", test: (s) => s.fullDays >= 1 },
    { id: "spark", name: "Spark", desc: "3-day streak", glyph: "flame", test: (s) => s.bestStreak >= 3 },
    { id: "campfire", name: "Campfire", desc: "7-day streak", glyph: "flame", test: (s) => s.bestStreak >= 7 },
    { id: "wildfire", name: "Wildfire", desc: "30-day streak", glyph: "flame", test: (s) => s.bestStreak >= 30 },
    { id: "first_hunt", name: "First Hunt", desc: "Finish your first workout", glyph: "spear", test: (s) => s.workouts >= 1 },
    { id: "heavy_rock", name: "Heavy Rock", desc: "Set a personal best", glyph: "spear", test: (s) => s.prs >= 1 },
    { id: "brute", name: "Brute", desc: "Finish 10 workouts", glyph: "spear", test: (s) => s.workouts >= 10 },
    { id: "iron_caveman", name: "Iron Caveman", desc: "Finish 50 workouts", glyph: "spear", test: (s) => s.workouts >= 50 },
    { id: "herb_habit", name: "Herb Habit", desc: "All supplements taken on 7 days", glyph: "leaf", test: (s) => s.suppDays >= 7 },
    { id: "medicine_path", name: "Medicine Path", desc: "All supplements taken on 30 days", glyph: "leaf", test: (s) => s.suppDays >= 30 },
    { id: "scroll_reader", name: "Scroll Reader", desc: "Finish a book", glyph: "book", test: (s) => s.booksDone >= 1 },
    { id: "lore_keeper", name: "Lore Keeper", desc: "Finish 5 books", glyph: "book", test: (s) => s.booksDone >= 5 },
    { id: "rising", name: "Rising", desc: "Reach level 5", glyph: "star", test: (s) => s.level >= 5 },
    { id: "elder", name: "Elder", desc: "Reach level 10", glyph: "star", test: (s) => s.level >= 10 },
    { id: "epic_hero", name: "Epic Hero", desc: "Finish an epic quest", glyph: "star", test: (s) => s.epicsDone >= 1 },
    { id: "treat_yourself", name: "Treat Yourself", desc: "Buy a reward in the Shell Shop", glyph: "shell", test: (s) => s.rewardsBought >= 1 },
    { id: "mammoth_slayer", name: "Mammoth Slayer", desc: "Win a weekly hunt", glyph: "tusk", test: (s) => s.huntsWon >= 1 },
    { id: "great_hunter", name: "Great Hunter", desc: "Win 5 weekly hunts", glyph: "tusk", test: (s) => s.huntsWon >= 5 },
    { id: "boss_slayer", name: "Boss Slayer", desc: "Defeat a monthly boss", glyph: "crown", test: (s) => s.bossesWon >= 1 },
    { id: "night_owl", name: "Night Owl", desc: "Log your night in the journal 7 times", glyph: "moon", test: (s) => s.journalNights >= 7 },
  ],

  GLYPHS: {
    tablet: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h4",
    flame: "M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-5 1-7z",
    spear: "M4 20L17 7M14 4l6-1-1 6zM7 13l4 4",
    leaf: "M5 19C5 10 11 5 20 4c-1 9-6 15-15 15zM5 19l8-8",
    star: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5l-5.3 2.9 1.2-6-4.5-4.1 6-.7z",
    tusk: "M5 4c0 9 5 15 15 16M9 4c0 6 3 10 10 11",
    crown: "M3 18h18M4 18l-1-10 5 4 4-7 4 7 5-4-1 10",
    moon: "M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z",
    book: "M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14",
    shell: "M12 21c-5 0-9-3.5-9-8 0-5 4-9 9-9 4 0 7 3 7 6.5 0 3-2.5 5.5-5.5 5.5-2.5 0-4.5-2-4.5-4.3 0-2 1.6-3.7 3.6-3.7 1.6 0 2.9 1.3 2.9 2.9",
  },

  // The numbers the badges are tested on.
  facts() {
    const days = Object.values(App.data.log);
    const suppQ = App.data.quests.find((q) => q.auto === "supps");
    return {
      questsDone: days.reduce((a, d) => a + Object.keys(d.done || {}).length, 0),
      fullDays: days.filter((d) => d.bonus).length,
      bestStreak: this.bestStreak(),
      workouts: App.data.gym.workouts.length,
      prs: App.data.gym.workouts.reduce((a, w) => a + (w.prs || []).length, 0),
      suppDays: suppQ ? days.filter((d) => (d.done || {})[suppQ.id]).length : 0,
      booksDone: App.data.library.books.filter((b) => b.status === "done").length,
      level: App.level().level,
      huntsWon: this.g.hunts.length,
      bossesWon: this.g.bosses.length,
      journalNights: days.filter((d) => d.journal).length,
      epicsDone: App.data.epic.quests.filter((q) => q.done).length,
      rewardsBought: App.data.shop.bought.length,
    };
  },

  // ---------- Checking for new rewards (runs after every save) ----------

  check() {
    if (this.checking) return;
    this.checking = true;
    let changed = false;

    // Hunt won this week?
    const h = this.hunt();
    if (!h.won && h.dmg >= h.hp) {
      this.g.hunts.push({ week: h.week, name: h.name, day: Day.key() });
      const today = Quests.today();
      today.hunt = (today.hunt || 0) + this.HUNT_XP;
      changed = true;
      App.celebrate(`${h.name} Down!`, `The tribe wins the hunt · +${this.HUNT_XP} XP · Trophy added to the village`, "🦣");
    }

    // Monthly boss down?
    const boss = this.boss();
    if (!boss.won && boss.strikes >= boss.need) {
      this.g.bosses.push({ month: boss.month, name: boss.name, day: Day.key() });
      const today = Quests.today();
      today.boss = (today.boss || 0) + this.BOSS_XP;
      changed = true;
      App.celebrate(`${boss.name} Falls!`, `Monthly boss defeated · +${this.BOSS_XP} XP (${this.BOSS_XP / 10} shells) · Rare trophy added to the village`, "👑");
    }

    // New badges? (Kept for good once earned.)
    const facts = this.facts();
    const fresh = this.BADGES.filter((b) => !this.g.badges[b.id] && b.test(facts));
    for (const b of fresh) this.g.badges[b.id] = Day.key();
    if (fresh.length) {
      changed = true;
      App.toast(`Badge carved: ${fresh.map((b) => b.name).join(", ")}`);
      this.sound("badge");
    }

    // Titles from my last 14 nights, and artifacts from real wins.
    if (Titles.check()) changed = true;
    if (Artifacts.check()) changed = true;
    // The night sky and bets (modules/adventures.js); expeditions come home on their own time.
    if (Sky.check()) changed = true;
    if (Bets.check()) changed = true;
    Expeditions.check();

    if (changed) Storage.save(App.data);
    this.checking = false;
  },

  // ---------- Drawing ----------

  // Hunt card + stats, shown on the home screen under the Ascension banner.
  homeHtml() {
    const council = Ascension.isCouncilNight() && Tribe.enabled() ? `
      <button class="council panel" data-act="council">
        <span class="council-fire" aria-hidden="true"><i></i><i></i></span>
        <span><span class="label" style="color:#ffb547">Sunday</span><b>Tribe council tonight</b>
        <span class="small dim">${esc(Tribe.name("chief"))} reviews your week and sets 3 goals for the next one. Tap to start.</span></span>
      </button>` : "";
    const h = this.hunt();
    const pct = (h.dmg / h.hp) * 100;
    const hunt = `
      <button class="hunt panel${h.won ? " won" : ""}" data-go="tribe">
        <span class="hunt-beast" aria-hidden="true">${this.BEAST_SVG}</span>
        <span class="hunt-text">
          <span class="label" style="color:#ffb547">Weekly hunt</span>
          <b>${h.name}</b>
          <span class="bar hp"><i style="width:${h.won ? 100 : pct}%"></i></span>
          <span class="small dim mono">${h.won ? "Defeated! Trophy won." : `${h.hp - h.dmg} HP left · ${h.daysLeft} day${h.daysLeft === 1 ? "" : "s"} left`}</span>
        </span>
      </button>`;
    const stats = `<div class="stats">${this.stats().map((s) => `
      <div class="stat" style="--c:${s.color}">
        <span class="stat-name">${s.name}</span>
        <b class="mono">Lv ${s.level}</b>
        <span class="bar thin"><i style="width:${s.into}%;background:var(--c)"></i></span>
      </div>`).join("")}</div>`;
    return Vision.cardHtml() + council + Expeditions.homeHtml() + Bets.homeHtml() + this.journalHtml() + hunt + this.bossHtml() + stats;
  },

  // Night journal card: five big buttons, no typing needed.
  journalHtml() {
    const j = Quests.today().journal;
    const buttons = [1, 2, 3, 4, 5].map((n) => `
      <button class="energy${j && j.energy === n ? " on" : ""}" data-energy="${n}" style="--e:${n}" aria-label="Energy ${n}: ${this.ENERGY[n]}">
        <b class="mono">${n}</b><small>${this.ENERGY[n]}</small>
      </button>`).join("");
    // The week so far, as little bars (taller = more energy).
    const week = this.weekDays().map((k) => {
      const e = App.data.log[k]?.journal?.energy || 0;
      const label = "MTWTFSS"[this.weekDays().indexOf(k)];
      return `<span class="jw${k === Day.key() ? " now" : ""}"><i style="height:${e * 20}%;--e:${e}"></i><small>${label}</small></span>`;
    }).join("");
    const note = j?.note
      ? `<button class="j-note" data-act="journal-note">“${esc(j.note)}” <span class="dim">✎</span></button>`
      : `<button class="j-note dim" data-act="journal-note">+ Add a note (optional)</button>`;
    return `
      <section class="journal panel">
        <div class="journal-top">
          <span><span class="label" style="color:#b39dff">Night journal</span>
          <b>${j ? "Logged · tap to change" : "How's your energy tonight?"}</b></span>
          <span class="jweek" aria-label="This week's energy">${week}</span>
        </div>
        <div class="energies">${buttons}</div>
        ${note}
      </section>`;
  },

  // Monthly boss card: three strike marks instead of an HP bar.
  bossHtml() {
    const b = this.boss();
    const marks = Array.from({ length: b.need }, (_, i) => `<i class="${i < b.strikes ? "hit" : ""}"></i>`).join("");
    const hint = b.won ? "Defeated! Rare trophy won."
      : b.thisWeek ? `Strike landed this week · ${b.daysLeft} day${b.daysLeft === 1 ? "" : "s"} left`
      : `Finish an epic quest step this week to strike · ${b.daysLeft} day${b.daysLeft === 1 ? "" : "s"} left`;
    return `
      <button class="boss panel${b.won ? " won" : ""}" data-go="ascension">
        <span class="boss-art" aria-hidden="true">${this.BOSS_SVG}</span>
        <span class="hunt-text">
          <span class="label" style="color:#ff5a7a">Monthly boss</span>
          <b>${b.name}</b>
          <span class="strikes">${marks}<span class="small dim mono">${b.strikes}/${b.need} strikes</span></span>
          <span class="small dim">${hint}</span>
        </span>
      </button>`;
  },

  // The cave wall with badges, on the Tribe screen.
  wallHtml() {
    const earned = this.BADGES.filter((b) => this.g.badges[b.id]).length;
    return `
      <div class="section-title">Cave wall · ${earned}/${this.BADGES.length} badges</div>
      <div class="wall panel">${this.BADGES.map((b) => {
        const got = this.g.badges[b.id];
        return `<button class="badge${got ? " got" : ""}" data-badge="${b.id}" aria-label="${b.name}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${this.GLYPHS[b.glyph]}"/></svg>
          <span>${got ? b.name : "?"}</span></button>`;
      }).join("")}</div>`;
  },

  badgeInfo(id) {
    const b = this.BADGES.find((x) => x.id === id);
    const got = this.g.badges[id];
    App.toast(got ? `${b.name}: ${b.desc} (${Day.label(got)})` : `Locked: ${b.desc}`);
  },

  // The beast (an original woolly mammoth drawing).
  BEAST_SVG: `<svg viewBox="0 0 100 80" aria-hidden="true">
    <path d="M18 42c0-18 16-30 36-30 22 0 36 12 36 30v8c0 4-3 6-6 6H78v18h-9V58H40v16h-9V56h-4c-5 0-9-4-9-9z" fill="#6b4a33"/>
    <path d="M26 30c4-10 14-16 28-17M60 14c10 1 20 6 25 14M30 46c6 2 10 2 14 0M70 50c4 1 8 0 10-2" stroke="#553a28" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M22 36c-10 2-14 12-12 24 1 6 6 9 9 6-3-6-3-14 3-20z" fill="#6b4a33"/>
    <path d="M24 46c-12 4-16 14-10 22" stroke="#f2ead8" stroke-width="4.2" fill="none" stroke-linecap="round"/>
    <circle cx="30" cy="33" r="2.2" fill="#120c07"/>
    <path d="M27 29l6-2" stroke="#3a2718" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  // A hulking horned cave bear with glowing eyes (original drawing).
  BOSS_SVG: `<svg viewBox="0 0 100 80" aria-hidden="true">
    <path d="M30 16c-6-10-14-12-18-8 6 2 9 7 10 13zM70 16c6-10 14-12 18-8-6 2-9 7-10 13z" fill="#d9cfb8"/>
    <path d="M14 62c-4-20 6-40 22-46 9-4 19-4 28 0 16 6 26 26 22 46-1 6-5 10-11 10H25c-6 0-10-4-11-10z" fill="#2b2230"/>
    <circle cx="28" cy="20" r="7" fill="#2b2230"/><circle cx="72" cy="20" r="7" fill="#2b2230"/>
    <path d="M36 52c4 6 24 6 28 0-2 8-8 12-14 12s-12-4-14-12z" fill="#16111a"/>
    <path d="M40 54l3 7 3-6M60 54l-3 7-3-6" fill="#f2ead8"/>
    <path d="M33 36l9 4M67 36l-9 4" stroke="#16111a" stroke-width="3" stroke-linecap="round"/>
    <circle cx="40" cy="42" r="3.2" fill="#ff5a7a"/><circle cx="60" cy="42" r="3.2" fill="#ff5a7a"/>
    <circle cx="40" cy="42" r="6" fill="#ff5a7a" opacity="0.25"/><circle cx="60" cy="42" r="6" fill="#ff5a7a" opacity="0.25"/>
    <path d="M24 30c4-4 8-6 12-6M76 30c-4-4-8-6-12-6" stroke="#463a4c" stroke-width="2" fill="none" stroke-linecap="round"/>
  </svg>`,

  // ---------- Sounds (tiny tones made in code, no sound files) ----------

  sound(kind) {
    if (!this.g.sound) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = { tick: [660, 990], badge: [784, 988, 1175], win: [523, 659, 784, 1047] }[kind] || [660];
      notes.forEach((f, i) => {
        const t = this.ctx.currentTime + i * 0.09;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    } catch {
      // No sound support: stay quiet.
    }
  },
};
