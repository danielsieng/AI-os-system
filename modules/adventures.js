// modules/adventures.js
// Three things that grew out of the rest of the app (my picks, Dec 2026):
//  - Sky: every night I clear all my quests becomes a star. 30 stars make a
//    constellation that I name. The sky is a map of my discipline.
//  - Expeditions: I spend shells to send a caveman out for 6 or 24 real hours.
//    He comes back with a real find (a cologne, a book, an exercise...).
//  - Bets: I bet shells that I'll hit a goal this week. Win double, or Ugo
//    keeps the shells.

// ---------- A small pop-up used by all three ----------

const Adv = {
  // Show a sheet with some HTML and a list of buttons: [[label, onClick, classes]].
  sheet(html, buttons = [["Close"]]) {
    document.getElementById("adv-body").innerHTML = html;
    const row = document.getElementById("adv-actions");
    row.innerHTML = "";
    for (const [label, onClick, cls] of buttons) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn " + (cls || "");
      b.textContent = label;
      b.onclick = () => {
        App.closeSheet("adv-sheet");
        if (onClick) onClick();
      };
      row.appendChild(b);
    }
    App.openSheet("adv-sheet");
  },

  // A random number maker that always gives the same numbers for the same seed,
  // so a constellation keeps its shape every time it's drawn.
  rng(seed) {
    let a = seed * 9973 + 12345;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },

  time(ms) {
    const d = new Date(ms);
    const t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const sameDay = d.toDateString() === new Date().toDateString();
    return sameDay ? t : `${d.toLocaleDateString([], { weekday: "short" })} ${t}`;
  },
};

// ---------- The night sky ----------

const Sky = {
  PER: 30, // stars in one constellation

  // Starter names, used until I name a constellation myself.
  NAMES: ["The Night Shift", "The First Fire", "The Iron Climb", "The Long Hunt", "The Ember Road",
    "The Quiet Wolf", "The Stone Crown", "The Dawn Walker", "The Deep Winter", "The Ninth Tusk"],

  get s() {
    return App.data.sky;
  },

  // Every fully cleared night, oldest first, with the XP I earned that night.
  nights() {
    return Object.keys(App.data.log).filter((k) => App.data.log[k].bonus).sort()
      .map((day) => ({ day, xp: Game.dayXp(App.data.log[day]) }));
  },

  name(i) {
    return this.s.names[i] || this.NAMES[i % this.NAMES.length];
  },

  // Where the 30 stars of constellation i sit (in a 100 x 60 box).
  points(i) {
    const r = Adv.rng(i + 1);
    const pts = [];
    for (let tries = 0; pts.length < this.PER && tries < 2000; tries++) {
      const p = [8 + r() * 84, 6 + r() * 48];
      if (pts.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 8)) pts.push(p);
    }
    return pts;
  },

  // Join the stars with the shortest lines that connect them all, so it looks
  // like a real constellation (and grows naturally, one star at a time).
  lines(pts) {
    if (pts.length < 2) return [];
    const inTree = [0];
    const edges = [];
    while (inTree.length < pts.length) {
      let best = null;
      for (const a of inTree) {
        pts.forEach((p, b) => {
          if (inTree.includes(b)) return;
          const d = Math.hypot(p[0] - pts[a][0], p[1] - pts[a][1]);
          if (!best || d < best[2]) best = [a, b, d];
        });
      }
      inTree.push(best[1]);
      edges.push(best);
    }
    return edges;
  },

  // One constellation drawing. "nights" are its stars so far.
  svg(i, nights) {
    const pts = this.points(i).slice(0, nights.length);
    const lines = this.lines(pts).map(([a, b]) =>
      `<line x1="${pts[a][0].toFixed(1)}" y1="${pts[a][1].toFixed(1)}" x2="${pts[b][0].toFixed(1)}" y2="${pts[b][1].toFixed(1)}"/>`).join("");
    // Bigger nights shine brighter.
    const stars = pts.map((p, k) => {
      const r = Math.min(1.9, 0.8 + nights[k].xp / 80);
      return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r.toFixed(2)}" style="--d:${(k % 7) * 0.4}s"/>`;
    }).join("");
    return `<svg viewBox="0 0 100 60" aria-hidden="true"><g class="sky-lines">${lines}</g><g class="sky-stars">${stars}</g></svg>`;
  },

  // The Night sky section on the Tribe screen.
  html() {
    const all = this.nights();
    const done = Math.floor(all.length / this.PER);
    const cells = [];
    for (let i = 0; i <= done; i++) {
      const nights = all.slice(i * this.PER, (i + 1) * this.PER);
      if (i === done && !nights.length && done) break; // no empty "next" one right after finishing
      const complete = nights.length === this.PER;
      const first = nights[0], last = nights[nights.length - 1];
      cells.push(`
        <button class="const${complete ? " complete" : ""}" data-sky="${i}">
          ${this.svg(i, nights)}
          <b>${complete ? esc(this.name(i)) : "Forming…"}</b>
          <span class="small dim mono">${complete ? `${Day.label(first.day)} – ${Day.label(last.day)}` : `${nights.length} / ${this.PER} stars`}</span>
        </button>`);
    }
    return `<div class="section-title">Night sky · ${all.length} star${all.length === 1 ? "" : "s"}</div>
      <div class="sky panel">${cells.join("")}
        <p class="small dim sky-note">Every night you clear all your quests adds a star. ${this.PER} stars make a constellation you name.</p>
      </div>`;
  },

  render() {
    document.getElementById("tribe-sky").innerHTML = this.html();
  },

  tap(i) {
    const nights = this.nights().slice(i * this.PER, (i + 1) * this.PER);
    if (nights.length < this.PER) {
      App.toast(`${this.PER - nights.length} more cleared night${this.PER - nights.length === 1 ? "" : "s"} to finish this one`);
      return;
    }
    this.rename(i);
  },

  rename(i) {
    Gym.openText("Name your constellation", this.name(i), false, (t) => {
      t = t.trim().slice(0, 30);
      if (!t) return;
      this.s.names[i] = t;
      App.save();
      if (App.isWide() || !document.getElementById("view-tribe").classList.contains("hidden")) this.render();
    });
  },

  // Stars in the village sky: one for each cleared night (up to 60), kept
  // in the strip of sky above the hills and away from the moon.
  villageHtml() {
    const all = this.nights().slice(-60);
    if (!all.length) return Array.from({ length: 8 }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${4 + (i * 53) % 12}%;--d:${(i % 5) * 0.7}s"></i>`).join("");
    const r = Adv.rng(777);
    return all.map((n, k) => {
      let x, y;
      do { x = 2 + r() * 96; y = 2 + r() * 14; } while (x > 80 && x < 95 && y < 17);
      return `<i class="mine" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--d:${(k % 5) * 0.7}s"></i>`;
    }).join("");
  },

  // Runs after every save: a finished constellation gets a celebration and a name.
  check() {
    const done = Math.floor(this.nights().length / this.PER);
    if (done <= this.s.done) return false;
    const first = this.s.done;
    this.s.done = done;
    if (!this.s.seeded) {
      // First run: constellations from before this version are drawn quietly.
      this.s.seeded = true;
      if (done) App.toast(`Your sky already holds ${done} constellation${done > 1 ? "s" : ""}. See the Tribe screen.`);
      return true;
    }
    for (let i = first; i < done; i++) {
      App.celebrate("Constellation Complete", `${this.PER} cleared nights shine in the sky as "${this.name(i)}". Tap it in the Night sky on the Tribe screen to rename it.`, "✦");
    }
    return true;
  },
};

// ---------- Expeditions ----------

const Expeditions = {
  TRIPS: {
    short: { name: "Short trip", hours: 6, cost: 10, finds: 1 },
    long: { name: "Long trip", hours: 24, cost: 25, finds: 2 },
  },

  // What each caveman goes looking for. "N" is replaced by how many finds.
  ORDERS: {
    quests: "Go on an expedition and bring back N new daily quest idea(s) that fit Daniel's night schedule and his vision stone. Don't add them: just describe each in one line and say why it helps.",
    gym: "Go on an expedition and bring back N new exercise(s) that would help Daniel's weakest lift or a muscle his routines miss. For each: the name, how to do it in two short lines, and which routine to add it to. Don't change his routines.",
    supps: "Go on an expedition and bring back N useful, well-supported tip(s) about the supplements Daniel already takes (timing, what to take it with, what to avoid). No doses. Don't change anything.",
    library: "Go on an expedition and bring back N real book(s) for Daniel's current Ascension phase that he doesn't have yet. Add each to Want to read with add_book, then say in one line why it fits him.",
    chef: "Go on an expedition and bring back N new high-protein, mostly Asian-style meal-prep dish(es) Daniel would like, that keep 4 days in the fridge and fit his grocery money (chef and money data). For each: the name, protein per box, what to buy with rough prices, and 3 short steps. Don't change his plan.",
    finance: "Go on an expedition and bring back N specific idea(s) to cut Daniel's personal spending, based on his real spends this week and last (money data): what to swap, and how much it would save per week in dollars. One line each. Don't change anything.",
    sleep: "Go on an expedition and bring back N wind-down idea(s) for Daniel's way to bed after his night shift (he gets off around 9 AM and must be asleep by his bedtime). Each must fit before he presses play on his iPad, in one line, using his real sleep data. Don't change anything.",
    scent: "Go on an expedition and bring back N niche cologne(s) Daniel would love, based on his shelf, wishlist and the seasons he likes. Research each and save it with save_cologne to the wishlist, then say in one line why it fits him.",
  },

  get e() {
    return App.data.expeditions;
  },

  trip(agent) {
    return this.e.trips.find((t) => t.agent === agent && t.status === "out");
  },

  spent() {
    return this.e.trips.reduce((a, t) => a + t.cost, 0);
  },

  statusText(agent) {
    const t = this.trip(agent);
    if (!t) return "";
    return Date.now() >= t.back ? "Coming back from his expedition…" : `On a ${this.TRIPS[t.kind].name.toLowerCase()} · back ${Adv.time(t.back)}`;
  },

  // The pop-up where I pick a trip.
  open(agent) {
    const name = Tribe.name(agent);
    if (!Tribe.enabled()) return App.toast("The tribe is asleep. Set up the server first.");
    if (this.trip(agent)) return App.toast(this.statusText(agent));
    const bal = Shop.balance();
    const goal = this.ORDERS[agent].split(".")[0].replace("Go on an expedition and bring back N", "He brings back").replace("(s)", "s");
    const buttons = Object.entries(this.TRIPS).map(([k, t]) => [
      `${t.name} · ${t.hours}h · ${t.cost} shells`, () => this.send(agent, k), bal >= t.cost ? "" : "ghost"]);
    Adv.sheet(`
      <div class="label">Expedition</div>
      <h3 class="adv-title">Send ${esc(name)} out?</h3>
      <p class="dim">${esc(goal)}. A short trip finds one thing, a long trip finds two. You have <b class="mono">${bal}</b> shells.</p>`,
      [...buttons, ["Not now", null, "ghost"]]);
  },

  send(agent, kind) {
    const t = this.TRIPS[kind];
    if (Shop.balance() < t.cost) return App.toast(`Not enough shells (${Shop.balance()} of ${t.cost})`);
    const now = Date.now();
    this.e.trips.push({ id: "x" + now, agent, kind, cost: t.cost, start: now, back: now + t.hours * 3600e3, status: "out" });
    App.save();
    App.toast(`${Tribe.name(agent)} sets off · back ${Adv.time(now + t.hours * 3600e3)}`);
    Game.sound("tick");
    Tribe.render();
  },

  // Runs after every save and once a minute: anyone back yet?
  check() {
    if (!Tribe.enabled() || !navigator.onLine) return;
    for (const t of this.e.trips) {
      if (t.status === "out" && Date.now() >= t.back && !this.running) this.finish(t);
    }
  },

  // The caveman comes home: he does his search now (with his own tools),
  // and his report is saved for me to read.
  async finish(t) {
    this.running = true;
    const finds = [];
    const show = (item) => {
      if (item.kind === "ask") item.resolve(false); // nothing risky while I'm not watching
      if (item.kind === "action" && !item.denied) finds.push(item.text);
    };
    try {
      const order = this.ORDERS[t.agent].replace("N", this.TRIPS[t.kind].finds);
      const api = [{ role: "user", content: [Tribe.dataBlock(), { type: "text", text: order }] }];
      t.report = await Tribe.run(t.agent, api, show) || "Me back. Found nothing this time.";
      t.finds = finds;
      t.status = "back";
      t.returned = Date.now();
      App.save();
      App.toast(`${Tribe.name(t.agent)} is back from his expedition!`);
      Game.sound("badge");
      App.refreshAfterAdventure();
    } catch (err) {
      t.tries = (t.tries || 0) + 1; // stays "out"; tried again later
    }
    this.running = false;
  },

  // Home screen cards for cavemen who came back.
  homeHtml() {
    return this.e.trips.filter((t) => t.status === "back").map((t) => `
      <button class="exp-card panel" data-act="exp-show" data-id="${t.id}" style="--c:${Tribe.AGENTS[t.agent].color}">
        ${Tribe.head(t.agent, 44)}
        <span><span class="label" style="color:var(--c)">Expedition</span>
        <b>${esc(Tribe.name(t.agent))} is back!</b>
        <span class="small dim">He brought something. Tap to see it.</span></span>
      </button>`).join("");
  },

  show(id) {
    const t = this.e.trips.find((x) => x.id === id);
    if (!t) return;
    t.status = "seen";
    App.save();
    App.refreshAfterAdventure();
    const finds = (t.finds || []).length ? `<ul class="exp-finds">${t.finds.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : "";
    const mod = Tribe.AGENTS[t.agent].module;
    Adv.sheet(`
      <div class="exp-head" style="--c:${Tribe.AGENTS[t.agent].color}">${Tribe.head(t.agent, 54)}
        <div><div class="label" style="color:var(--c)">${this.TRIPS[t.kind].name}</div><h3 class="adv-title">${esc(Tribe.name(t.agent))} is back</h3></div></div>
      <p class="exp-report">${esc(t.report || "")}</p>${finds}`,
      [...(mod ? [[`Open ${MODULES.find((m) => m.id === mod).name}`, () => App.go(mod), "ghost"]] : []), ["Close"]]);
  },
};

// ---------- Bets ----------

const Bets = {
  STAKES: [10, 25, 50],

  // What I can bet on. Each counts from the night I place the bet to the end of the week.
  KINDS: {
    gym: { name: "Gym nights", unit: "workout nights", start: 4, max: 7, step: 1, count: (d) => ((d.gym || []).length ? 1 : 0) },
    cleared: { name: "Cleared nights", unit: "nights with every quest done", start: 5, max: 7, step: 1, count: (d) => (d.bonus ? 1 : 0) },
    journal: { name: "Journal nights", unit: "night journal entries", start: 5, max: 7, step: 1, count: (d) => (d.journal ? 1 : 0) },
    pages: { name: "Pages read", unit: "pages read", start: 100, max: 1000, step: 25, count: (d) => (d.read || []).reduce((a, r) => a + (r.pages || 0), 0) },
  },

  draft: { kind: "gym", target: 4, stake: 25 },

  get b() {
    return App.data.bets;
  },

  current() {
    return this.b.items.find((x) => x.status === "open");
  },

  // Nights from the bet's night to the end of its week.
  days(bet) {
    return Game.weekDays(bet.day).filter((k) => k >= bet.day);
  },

  progress(bet) {
    const kind = this.KINDS[bet.kind];
    return this.days(bet).reduce((a, k) => a + kind.count(App.data.log[k] || {}), 0);
  },

  nightsLeft() {
    const today = Day.key();
    return Game.weekDays(today).filter((k) => k >= today).length;
  },

  // Shells: every stake is spent when placed; a win pays back double.
  staked() {
    return this.b.items.reduce((a, x) => a + x.stake, 0);
  },
  winnings() {
    return this.b.items.filter((x) => x.status === "won").reduce((a, x) => a + x.stake * 2, 0);
  },

  maxTarget(kind) {
    const k = this.KINDS[kind];
    return k.step === 1 ? Math.min(k.max, this.nightsLeft()) : k.max;
  },

  // The bet section in the Shell Shop.
  shopHtml() {
    const bet = this.current();
    if (bet) {
      const k = this.KINDS[bet.kind];
      const p = this.progress(bet);
      const last = this.days(bet).slice(-1)[0];
      return `<div class="section-title">Bet on yourself</div>
        <div class="bet panel open">
          <div class="bet-line"><b>${bet.target} ${esc(k.unit)}</b><span class="mono">${Math.min(p, bet.target)} / ${bet.target}</span></div>
          <span class="bar thin"><i style="width:${Math.min(100, (p / bet.target) * 100)}%"></i></span>
          <span class="small dim">Stake ${bet.stake} shells · win ${bet.stake * 2} · ends ${Day.label(last)}</span>
        </div>`;
    }
    const d = this.draft;
    d.target = Math.min(d.target, this.maxTarget(d.kind));
    const bal = Shop.balance();
    return `<div class="section-title">Bet on yourself</div>
      <div class="bet panel">
        <p class="small dim">Bet shells that you'll hit a goal by the end of this week (counts from tonight). Win double, or ${esc(Tribe.name("chief"))} keeps them.</p>
        <div class="chips">${Object.entries(this.KINDS).map(([id, k]) =>
          `<button class="chip${d.kind === id ? " on" : ""}" data-bet-kind="${id}">${k.name}</button>`).join("")}</div>
        <div class="bet-target">
          <button class="rest-btn" data-bet-step="-1" aria-label="Less">−</button>
          <b class="mono">${d.target}</b><span class="dim">${esc(this.KINDS[d.kind].unit)}</span>
          <button class="rest-btn" data-bet-step="1" aria-label="More">+</button>
        </div>
        <div class="chips">${this.STAKES.map((s) =>
          `<button class="chip${d.stake === s ? " on" : ""}" data-bet-stake="${s}" ${bal < s ? "disabled" : ""}>${s} shells</button>`).join("")}</div>
        <button class="btn wide" data-bet-place ${bal < d.stake || d.target < 1 ? "disabled" : ""}>Bet ${d.stake} to win ${d.stake * 2}</button>
      </div>`;
  },

  // A home card while a bet is running.
  homeHtml() {
    const bet = this.current();
    if (!bet) return "";
    const p = this.progress(bet);
    return `<button class="bet-card panel" data-go="shop">
      <span class="label" style="color:var(--xp)">Your bet · ${bet.stake * 2} shells to win</span>
      <b>${bet.target} ${esc(this.KINDS[bet.kind].unit)}</b>
      <span class="bar thin"><i style="width:${Math.min(100, (p / bet.target) * 100)}%"></i></span>
      <span class="small dim mono">${Math.min(p, bet.target)} / ${bet.target} · ends ${Day.label(this.days(bet).slice(-1)[0])}</span>
    </button>`;
  },

  render() {
    document.getElementById("shop-bet").innerHTML = this.shopHtml();
  },

  place(btn) {
    const d = this.draft;
    if (this.current()) return;
    if (!btn.dataset.armed) {
      btn.dataset.armed = "1";
      btn.textContent = "Sure? Tap again";
      return;
    }
    if (Shop.balance() < d.stake) return App.toast("Not enough shells");
    this.b.items.push({ id: "b" + Date.now(), day: Day.key(), kind: d.kind, target: d.target, stake: d.stake, status: "open" });
    App.save();
    App.toast(`Bet placed: ${d.target} ${this.KINDS[d.kind].unit} by Sunday`);
    Game.sound("tick");
    Shop.render();
  },

  // Runs after every save: pay out a win right away, or lose once the week is over.
  check() {
    let changed = false;
    const today = Day.key();
    for (const bet of this.b.items.filter((x) => x.status === "open")) {
      const last = this.days(bet).slice(-1)[0];
      if (this.progress(bet) >= bet.target) {
        bet.status = "won";
        bet.settled = today;
        changed = true;
        App.celebrate("Bet Won!", `${bet.target} ${this.KINDS[bet.kind].unit} · +${bet.stake * 2} shells`, `+${bet.stake * 2}`);
      } else if (today > last) {
        bet.status = "lost";
        bet.settled = today;
        changed = true;
        App.toast(`Bet lost. ${Tribe.name("chief")} keeps your ${bet.stake} shells.`);
      }
    }
    return changed;
  },

  init() {
    document.getElementById("shop-bet").addEventListener("click", (e) => {
      const kind = e.target.closest("[data-bet-kind]");
      const step = e.target.closest("[data-bet-step]");
      const stake = e.target.closest("[data-bet-stake]");
      const place = e.target.closest("[data-bet-place]");
      const d = this.draft;
      if (kind) { d.kind = kind.dataset.betKind; d.target = this.KINDS[d.kind].start; }
      if (step) {
        const k = this.KINDS[d.kind];
        d.target = Math.max(k.step, Math.min(this.maxTarget(d.kind), d.target + Number(step.dataset.betStep) * k.step));
      }
      if (stake) d.stake = Number(stake.dataset.betStake);
      if (place) return this.place(place);
      this.render();
    });
  },
};
