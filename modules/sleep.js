// modules/sleep.js
// The Sleep keeper: log when I fall asleep and wake up (quick taps, no
// typing), and the "Me time" button I tap BEFORE I start watching shows:
// how many episodes, when I must stop to be asleep by my bedtime, a
// countdown, and the next day whether I kept my word.
// My tribe member here is Dozo, the Sleep keeper.
//
// Why sleeps aren't stored by Day.key(): I fall asleep around noon (good day)
// or 4 to 5 PM (bad day), which is right around the 4 PM day reset. So a
// sleep belongs to the night before it: nightKey() steps back 8 hours first.

const Sleep = {
  BED_XP: 10, // asleep by my bedtime (Body)
  WORD_XP: 5, // kept my Me time word (Mindset)
  LENGTHS: [20, 30, 45, 60], // episode lengths to pick from, in minutes
  GRACE: 15, // minutes of slack before a promise counts as broken
  ticker: null,

  get s() {
    return App.data.sleep;
  },

  // ---------- Times ----------

  nightKey(ms) {
    return Day.key(new Date(ms - 8 * 3600000));
  },

  // "13:00" -> "1:00 PM"
  clock(ms) {
    return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  },

  hhmm(text) {
    const [h, m] = String(text).split(":").map(Number);
    return { h, m: m || 0 };
  },

  // My bedtime for the night that started on day `key` (the next calendar
  // day, unless the bedtime is in the evening).
  // If Ugo rearranged that day (modules/dayplan.js), his bedtime wins for that day only.
  bedtime(key = Day.key()) {
    const [y, mo, d] = key.split("-").map(Number);
    const { h, m } = this.hhmm(DayPlan.forDay(key)?.bedtime || this.s.bedtime);
    return new Date(y, mo - 1, h >= Day.RESET_HOUR ? d : d + 1, h, m).getTime();
  },

  // When the shows must stop: bedtime minus a little wind-down.
  mustStop(key = Day.key()) {
    return this.bedtime(key) - this.s.windDown * 60000;
  },

  left(ms) {
    const mins = Math.max(0, Math.round((ms - Date.now()) / 60000));
    const h = Math.floor(mins / 60);
    return h ? `${h}h ${mins % 60}m` : `${mins}m`;
  },

  // The most recent past moment with this clock time, before `before`.
  lastAt({ h, m }, before = Date.now()) {
    const d = new Date(before);
    d.setHours(h, m, 0, 0);
    if (d.getTime() > before) d.setDate(d.getDate() - 1);
    return d.getTime();
  },

  // ---------- Sleep log ----------

  nights() {
    return this.s.nights;
  },

  latest() {
    return this.s.nights[this.s.nights.length - 1] || null;
  },

  // A sleep that started and hasn't ended yet (only if recent).
  open() {
    const n = this.latest();
    return n && n.asleep && !n.woke && Date.now() - n.asleep < 20 * 3600000 ? n : null;
  },

  hours(n) {
    return n.asleep && n.woke ? Math.round(((n.woke - n.asleep) / 3600000) * 10) / 10 : null;
  },

  onTarget(n) {
    return Boolean(n.asleep) && n.asleep <= this.bedtime(this.nightKey(n.asleep));
  },

  // A bad night: asleep an hour or more past bedtime, or under 6 hours.
  bad(n) {
    if (!n || !n.asleep) return false;
    const late = n.asleep > this.bedtime(this.nightKey(n.asleep)) + 3600000;
    const short = this.hours(n) !== null && this.hours(n) < 6;
    return late || short;
  },

  asleepNow(at = Date.now()) {
    if (this.open()) return this.open();
    const n = { id: "n" + at, asleep: at, woke: null };
    this.s.nights.push(n);
    this.endMeTime(at);
    this.syncXp(n);
    return n;
  },

  awakeNow(at = Date.now()) {
    let n = this.open();
    if (!n) {
      // I forgot to tap "Asleep". Log the wake; the screen then asks when I fell asleep.
      n = { id: "n" + at, asleep: null, woke: at };
      this.s.nights.push(n);
    } else n.woke = at;
    return n;
  },

  // Fix a time with the −15 / +15 buttons, or set it from a quick pick.
  shift(id, field, mins) {
    const n = this.s.nights.find((x) => x.id === id);
    if (!n || !n[field]) return;
    n[field] += mins * 60000;
    if (n.asleep && n.woke && n.woke <= n.asleep) n[field] -= mins * 60000; // keep wake after sleep
    this.syncXp(n);
  },

  setAsleep(id, hour) {
    const n = this.s.nights.find((x) => x.id === id);
    if (!n) return;
    n.asleep = this.lastAt({ h: hour, m: 0 }, n.woke || Date.now());
    this.syncXp(n);
  },

  // Asleep by bedtime gives Body XP, saved in that night's log (once per night).
  syncXp(n) {
    if (!n.asleep) return;
    const key = this.nightKey(n.asleep);
    const day = App.data.log[key] || (App.data.log[key] = { done: {} });
    const others = (day.sleep || []).filter((x) => !(x.kind === "bed" && x.night === n.id));
    const already = others.some((x) => x.kind === "bed");
    if (this.onTarget(n) && !already) others.push({ kind: "bed", night: n.id, xp: this.BED_XP, stat: "body" });
    day.sleep = others;
  },

  // ---------- Me time ----------

  meTimes() {
    return this.s.metime;
  },

  // Tonight's Me time promise, if any.
  current() {
    const m = this.s.metime[this.s.metime.length - 1];
    return m && m.day === Day.key() ? m : null;
  },

  // Episodes of `len` minutes that fit before I must stop.
  fits(len, from = Date.now()) {
    return Math.max(0, Math.floor((this.mustStop() - from) / (len * 60000)));
  },

  startMeTime(episodes, len) {
    episodes = Math.round(Number(episodes));
    len = Math.round(Number(len));
    if (!(episodes >= 0 && episodes <= 10) || !(len >= 5 && len <= 180)) throw new Error("Episodes 0 to 10, length 5 to 180 minutes");
    const max = this.fits(len);
    if (episodes > max) throw new Error(`Only ${max} episode${max === 1 ? "" : "s"} of ${len} min fit before ${this.clock(this.mustStop())}`);
    this.s.episodeMin = len;
    const now = Date.now();
    const m = { day: Day.key(), start: now, episodes, len, stopAt: now + episodes * len * 60000, done: null, kept: null };
    const cur = this.current();
    if (cur && cur.kept === null) this.s.metime[this.s.metime.length - 1] = m; // a new promise replaces tonight's
    else this.s.metime.push(m);
    return m;
  },

  // "Done watching" (or falling asleep) ends tonight's Me time.
  endMeTime(at = Date.now()) {
    const m = this.current() || this.s.metime[this.s.metime.length - 1];
    if (!m || m.done || m.kept !== null || at - m.start > 20 * 3600000) return;
    m.done = at;
    this.settle(m);
  },

  // Did I keep my word? Stopping on time (or asleep on time) = kept.
  settle(m, answer = null) {
    if (m.kept !== null) return;
    if (answer !== null) m.kept = answer;
    else if (m.done) m.kept = m.done <= m.stopAt + this.GRACE * 60000;
    else {
      const n = this.s.nights.find((x) => x.asleep && x.asleep > m.start && x.asleep - m.start < 20 * 3600000);
      if (!n) return;
      m.kept = n.asleep <= m.stopAt + (this.s.windDown + this.GRACE) * 60000;
    }
    if (m.kept) {
      const day = App.data.log[m.day] || (App.data.log[m.day] = { done: {} });
      day.sleep = (day.sleep || []).concat({ kind: "word", xp: this.WORD_XP, stat: "mind" });
      App.toast(`Word kept · +${this.WORD_XP} XP`);
    }
  },

  // A past promise with no answer yet (shown the next night as Yes / No).
  unsettled() {
    const m = this.s.metime.find((x) => x.kept === null && x.day !== Day.key());
    if (m) this.settle(m);
    return m && m.kept === null ? m : null;
  },

  // How the last 7 promises went.
  wordRecord() {
    const done = this.s.metime.filter((m) => m.kept !== null).slice(-7);
    return { kept: done.filter((m) => m.kept).length, of: done.length };
  },

  // ---------- For the home tile, Dozo and the rest of the tribe ----------

  statusText() {
    const m = this.current();
    if (m && !m.done && Date.now() < m.stopAt) return `Me time · stop ${this.clock(m.stopAt)}`;
    if (this.open()) return `Asleep since ${this.clock(this.open().asleep)}`;
    return `Bed by ${this.clock(this.bedtime())}`;
  },

  context() {
    const nightInfo = (n) => ({
      night: Day.label(this.nightKey(n.asleep || n.woke)),
      asleep: n.asleep ? this.clock(n.asleep) : "not logged",
      woke: n.woke ? this.clock(n.woke) : "still asleep or not logged",
      hours: this.hours(n) ?? undefined,
      onTarget: n.asleep ? this.onTarget(n) : undefined,
    });
    const last = this.s.nights.filter((n) => n.asleep).slice(-1)[0];
    const m = this.current();
    const rec = this.wordRecord();
    return {
      bedtime: `asleep by ${this.clock(this.bedtime())}`,
      bedtimeIn: this.left(this.bedtime()),
      ...(DayPlan.forDay(Day.key())?.bedtime ? { bedtimeNote: `Moved for today only by the Chief's day plan (usually asleep by ${DayPlan.clock(this.s.bedtime)})` } : {}),
      mustStopWatchingBy: this.clock(this.mustStop()),
      episodesThatFitNow: Object.fromEntries(this.LENGTHS.map((l) => [`${l}min`, this.fits(l)])),
      lastSleep: last ? nightInfo(last) : "No sleep logged yet",
      sleptBadly: this.bad(last),
      last7Nights: this.s.nights.slice(-7).map(nightInfo),
      meTimeTonight: m ? `${m.episodes} episode(s) of ${m.len} min, stop at ${this.clock(m.stopAt)}${m.done ? `, stopped at ${this.clock(m.done)}` : ""}${m.kept === null ? "" : m.kept ? ", word kept" : ", word broken"}` : "Not started",
      keptWord: rec.of ? `${rec.kept} of the last ${rec.of} promises` : "No promises yet",
      rule: "Help must come before he presses play: he ignores reminders mid-binge. Bedtime stays fixed; me time is whatever fits before it.",
    };
  },

  // ---------- Drawing ----------

  init() {
    document.getElementById("view-sleep").addEventListener("click", (e) => this.onClick(e));
    document.getElementById("sleep-sheet").addEventListener("click", (e) => this.onClick(e));
    // Keep countdowns fresh while the app is open.
    this.ticker = setInterval(() => {
      document.querySelectorAll("[data-left]").forEach((el) => (el.textContent = this.left(Number(el.dataset.left))));
    }, 20000);
  },

  // Buttons on the Sleep screen, the home card and the Me time sheet.
  onClick(e) {
    const b = e.target.closest("[data-sl]");
    if (!b) return;
    const d = b.dataset;
    switch (d.sl) {
      case "asleep": this.asleepNow(); App.toast(`Sleep well. Logged ${this.clock(Date.now())}`); break;
      case "awake": this.awakeNow(); App.toast("Good evening"); break;
      case "shift": this.shift(d.id, d.field, Number(d.mins)); break;
      case "set-asleep": this.setAsleep(d.id, Number(d.hour)); break;
      case "metime": return this.openMeTime();
      case "len": this.s.episodeMin = Number(d.len); return this.openMeTime();
      case "episodes":
        try {
          const m = this.startMeTime(Number(d.n), this.s.episodeMin);
          App.toast(m.episodes ? `Deal. Stop at ${this.clock(m.stopAt)}` : "No shows tonight. Strong.");
        } catch (err) { return App.toast(err.message); }
        App.closeSheet("sleep-sheet");
        break;
      case "done-watching": this.endMeTime(); break;
      case "word": { const m = this.unsettled(); if (m) this.settle(m, d.kept === "yes"); break; }
      case "bedtime": return this.openBedtime();
      case "set-bedtime": this.s.bedtime = d.time; App.closeSheet("sleep-sheet"); App.toast(`Bedtime: ${this.clock(this.bedtime())}`); break;
      case "close": return App.closeSheet("sleep-sheet");
      default: return;
    }
    App.save();
    this.refresh();
  },

  refresh() {
    const showing = (id) => !document.getElementById("view-" + id).classList.contains("hidden");
    if (showing("sleep")) this.render();
    if (showing("home")) Tribe.redrawHomeExtra();
  },

  // The Me time card (home screen and Sleep screen). Empty when there's nothing to show.
  meTimeHtml(full = false) {
    const m = this.current();
    const past = this.unsettled();
    const now = Date.now();
    if (past) {
      return `<section class="panel sl-card">
        <span class="label sl-c">${esc(Tribe.name("sleep"))} asks</span>
        <b>Last night you said ${past.episodes} episode${past.episodes === 1 ? "" : "s"}, stop at ${this.clock(past.stopAt)}. Did you keep your word?</b>
        <div class="sl-row"><button class="sl-btn" data-sl="word" data-kept="yes">Yes, I stopped</button><button class="sl-btn ghost" data-sl="word" data-kept="no">No, I kept watching</button></div>
      </section>`;
    }
    if (m && m.kept !== null) {
      return full || now - (m.done || m.stopAt) < 3600000 ? `<section class="panel sl-card">
        <span class="label sl-c">Me time</span>
        <b>${m.kept ? "Word kept. Bed now." : "Word broken tonight. Tomorrow, fewer episodes."}</b>
        <span class="small dim">Asleep by ${this.clock(this.bedtime())}</span>
      </section>` : "";
    }
    if (m && !m.done && now < m.stopAt) {
      return `<section class="panel sl-card on">
        <span class="label sl-c">Me time · ${m.episodes} episode${m.episodes === 1 ? "" : "s"}</span>
        <b>Stop at ${this.clock(m.stopAt)} · <span data-left="${m.stopAt}">${this.left(m.stopAt)}</span> left</b>
        <span class="small dim">Then asleep by ${this.clock(this.bedtime())}</span>
        <div class="sl-row"><button class="sl-btn" data-sl="done-watching">Done watching</button></div>
      </section>`;
    }
    if (m && !m.done) {
      return `<section class="panel sl-card late">
        <span class="label sl-c">Time's up</span>
        <b>Shows off. Asleep by ${this.clock(this.bedtime())}.</b>
        <div class="sl-row"><button class="sl-btn" data-sl="asleep">Going to sleep</button><button class="sl-btn ghost" data-sl="done-watching">Done watching</button></div>
      </section>`;
    }
    // No promise yet: offer the button only on my way to bed (after 6 AM).
    const h = new Date().getHours();
    if (!full && !(h >= 6 && h < Day.RESET_HOUR)) return "";
    if (this.open()) return "";
    return `<button class="panel sl-card sl-start" data-sl="metime">
      <span class="label sl-c">Before you press play</span>
      <b>Me time</b>
      <span class="small dim">How many episodes? Stop by ${this.clock(this.mustStop())} to be asleep by ${this.clock(this.bedtime())}.</span>
      <span class="small sl-c">Tap to choose ›</span>
    </button>`;
  },

  // Home screen card.
  homeHtml() {
    return this.meTimeHtml(false);
  },

  render() {
    const view = document.getElementById("view-sleep");
    const open = this.open();
    const last = this.latest();
    const needAsleep = last && !last.asleep && last.woke && Date.now() - last.woke < 12 * 3600000;

    const logCard = `<section class="panel sl-log">
      <div class="sl-bed"><span class="label dim">Bedtime</span>
        <b class="sl-big">Asleep by ${this.clock(this.bedtime())}</b>
        <span class="small dim">in <span data-left="${this.bedtime()}">${this.left(this.bedtime())}</span> · shows off by ${this.clock(this.mustStop())}</span>
        ${DayPlan.forDay(Day.key())?.bedtime ? `<span class="small" style="color:var(--accent)">Moved for today by ${esc(Tribe.name("chief"))}'s plan (usually ${DayPlan.clock(this.s.bedtime)})</span>` : ""}
        <button class="q-edit" data-sl="bedtime" aria-label="Change bedtime">✎</button></div>
      <div class="sl-row big">${open
        ? `<button class="sl-btn" data-sl="awake">Awake now</button>`
        : `<button class="sl-btn" data-sl="asleep">Asleep now</button><button class="sl-btn ghost" data-sl="awake">Awake now</button>`}</div>
      ${needAsleep ? `<div class="sl-ask"><span class="small">Forgot to log? When did you fall asleep?</span>
        <div class="sl-row wrap">${[10, 11, 12, 13, 14, 15, 16, 17].map((h) => `<button class="sl-btn small" data-sl="set-asleep" data-id="${last.id}" data-hour="${h}">${this.clock(new Date(2000, 0, 1, h).getTime())}</button>`).join("")}</div></div>` : ""}
      ${last && (last.asleep || last.woke) && !needAsleep ? this.fixHtml(last) : ""}
    </section>`;

    const rows = this.s.nights.slice(-7).reverse().map((n) => `
      <div class="sl-night${this.bad(n) ? " bad" : n.asleep && this.onTarget(n) ? " good" : ""}">
        <span>${Day.label(this.nightKey(n.asleep || n.woke))}</span>
        <span class="mono small">${n.asleep ? this.clock(n.asleep) : "?"} → ${n.woke ? this.clock(n.woke) : "…"}</span>
        <b class="mono small">${this.hours(n) !== null ? this.hours(n) + " h" : ""}</b>
      </div>`).join("") || `<p class="dim small">Tap "Asleep now" when you lie down, "Awake now" when you get up.</p>`;

    const week = this.s.nights.filter((n) => n.asleep && Date.now() - n.asleep < 7 * 864e5);
    const rec = this.wordRecord();
    view.innerHTML = `
      <header class="top">
        <button class="back" data-go="home" aria-label="Back">&lsaquo;</button>
        <div class="top-mid"><div class="label">Sleep keeper</div><div class="date">Bedtime stays fixed</div></div>
        <span class="spacer"></span>
      </header>
      ${logCard}
      ${this.meTimeHtml(true)}
      <div class="coach-box" id="coach-sleep"></div>
      <section class="panel lib-summary">
        <div class="lib-stat"><b class="mono">${week.filter((n) => this.onTarget(n)).length}/${week.length}</b><span>on time (7 days)</span></div>
        <div class="lib-stat"><b class="mono">${rec.of ? `${rec.kept}/${rec.of}` : "–"}</b><span>word kept</span></div>
        <div class="lib-stat"><b class="mono">${(() => { const h = week.map((n) => this.hours(n)).filter((x) => x !== null); return h.length ? (h.reduce((a, b) => a + b, 0) / h.length).toFixed(1) : "–"; })()}</b><span>avg hours</span></div>
      </section>
      <h3 class="section-title">Last 7 sleeps</h3>
      <section class="panel sl-nights">${rows}</section>
      <p class="dim small center">+${this.BED_XP} Body XP for asleep by bedtime · +${this.WORD_XP} Mindset XP for keeping your Me time word</p>`;
    view.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => App.go(b.dataset.go)));
    Tribe.mount("sleep", document.getElementById("coach-sleep"));
  },

  // −15 / +15 buttons to fix the last logged times without typing.
  fixHtml(n) {
    const line = (field, label) => n[field] ? `<div class="sl-fix"><span class="small">${label} <b class="mono">${this.clock(n[field])}</b></span>
      <button class="sl-btn small ghost" data-sl="shift" data-id="${n.id}" data-field="${field}" data-mins="-15" aria-label="15 minutes earlier">−15</button>
      <button class="sl-btn small ghost" data-sl="shift" data-id="${n.id}" data-field="${field}" data-mins="15" aria-label="15 minutes later">+15</button></div>` : "";
    return `<div class="sl-fixes">${line("asleep", "Asleep")}${line("woke", "Woke")}</div>`;
  },

  // The Me time sheet: pick episode length, then how many.
  openMeTime() {
    const len = this.s.episodeMin;
    const max = this.fits(len);
    const counts = [0, 1, 2, 3, 4, 5].map((n) => {
      const stop = Date.now() + n * len * 60000;
      return `<button class="sl-btn${n ? "" : " ghost"}" data-sl="episodes" data-n="${n}"${n > max ? " disabled" : ""}>
        <b>${n ? n : "None"}</b><small>${n ? (n > max ? "too late" : `stop ${this.clock(stop)}`) : "bed early"}</small></button>`;
    }).join("");
    document.getElementById("sleep-sheet-body").innerHTML = `
      <div class="label">Me time · ${esc(Tribe.name("sleep"))}</div>
      <b class="sl-big">How many episodes today?</b>
      <p class="small dim">Asleep by ${this.clock(this.bedtime())} means shows off by ${this.clock(this.mustStop())}. ${max ? `${max} episode${max === 1 ? "" : "s"} of ${len} min fit.` : "No episode fits tonight. Bed is the win."}</p>
      <div class="label sheet-gap">Episode length</div>
      <div class="sl-row wrap">${this.LENGTHS.map((l) => `<button class="sl-btn small${l === len ? "" : " ghost"}" data-sl="len" data-len="${l}">${l} min</button>`).join("")}</div>
      <div class="label sheet-gap">Episodes</div>
      <div class="sl-grid">${counts}</div>
      <button class="btn ghost" data-sl="close">Not now</button>`;
    App.openSheet("sleep-sheet");
  },

  openBedtime() {
    const times = ["11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00"];
    document.getElementById("sleep-sheet-body").innerHTML = `
      <div class="label">Bedtime</div>
      <b class="sl-big">Asleep by…</b>
      <p class="small dim">Your target is 1 PM at the latest. 11 AM to noon is a good day.</p>
      <div class="sl-row wrap">${times.map((t) => `<button class="sl-btn small${t === this.s.bedtime ? "" : " ghost"}" data-sl="set-bedtime" data-time="${t}">${this.clock(this.lastAt(this.hhmm(t)))}</button>`).join("")}</div>
      <button class="btn ghost" data-sl="close">Close</button>`;
    App.openSheet("sleep-sheet");
  },
};
