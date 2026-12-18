// modules/report.js
// Weekly report card (idea 18, built Dec 2026), an upgrade to the council.
// Every Sunday when I wake (4 PM), a card shows how my week really went:
// sleep, gym, fun money and real meals packed, Monday to Saturday night,
// each with an arrow against the week before. Ugo adds three straight lines
// (one win, one slip, one fix) and the fix becomes one of next week's goals.
// Sunday's own night counts toward next week's card.
// The numbers are plain counting on the phone; only the three lines need Claude.
// Old cards are kept in data.reports.cards and listed on the epic quests screen.

const Report = {
  NIGHTS: 6, // Monday to Saturday

  get r() {
    return App.data.reports;
  },

  // The card for a week (its Monday key).
  card(week) {
    return this.r.cards.find((c) => c.week === week) || null;
  },

  isSunday(key = Day.key()) {
    return key === Game.weekDays(key)[6];
  },

  // Minutes after 4 AM, so daytime sleeps (9 AM to 5 PM) average cleanly.
  dayMins(ms) {
    const d = new Date(ms);
    return ((d.getHours() - 4 + 24) % 24) * 60 + d.getMinutes();
  },

  minsClock(mins) {
    return new Date(2000, 0, 1, 4, Math.round(mins)).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  },

  // Plain counting over Monday to Saturday of the week that starts on `week`.
  numbers(week) {
    const days = Game.weekDays(week).slice(0, this.NIGHTS);
    const logs = days.map((k) => App.data.log[k] || {});
    const nights = Sleep.s.nights.filter((n) => n.asleep && days.includes(Sleep.nightKey(n.asleep)));
    // One sleep per night: the first one logged for it.
    const first = {};
    for (const n of nights) { const k = Sleep.nightKey(n.asleep); if (!first[k] || n.asleep < first[k].asleep) first[k] = n; }
    const sleeps = Object.values(first);
    const coffee = App.data.quests.find((q) => q.id === "coffee");
    const fun = App.data.finance.entries
      .filter((e) => days.includes(e.day) && Finance.CATS[e.cat]?.fun)
      .reduce((a, e) => a + e.amount, 0);
    return {
      onTime: sleeps.filter((n) => Sleep.onTarget(n)).length,
      logged: sleeps.length,
      avgAsleep: sleeps.length ? Math.round(sleeps.reduce((a, n) => a + this.dayMins(n.asleep), 0) / sleeps.length) : null,
      gym: logs.reduce((a, d) => a + (d.gym || []).length, 0),
      fun: Math.round(fun * 100) / 100,
      meals: coffee ? logs.filter((d) => d.done && d.done[coffee.id]).length : 0,
    };
  },

  prevWeek(week) {
    const d = Game.toDate(week);
    return Game.toKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7, 12));
  },

  // The rows on the card: label, value text, arrow (better / worse / same).
  rows(c) {
    const n = c.nums, p = c.prev;
    const arrow = (now, before, higherIsBetter) => {
      if (before === null || before === undefined || now === null) return "";
      if (now === before) return "same";
      return (now > before) === higherIsBetter ? "up" : "down";
    };
    return [
      { id: "sleep", label: "Asleep on time", value: `${n.onTime} of ${this.NIGHTS} nights`, sub: n.avgAsleep !== null ? `avg asleep ${this.minsClock(n.avgAsleep)}` : "no sleep logged", arrow: arrow(n.onTime, p.onTime, true) },
      { id: "gym", label: "Gym", value: `${n.gym} of ${Gym.WEEKLY_GOAL} days`, sub: "", arrow: arrow(n.gym, p.gym, true) },
      { id: "fun", label: "Fun money", value: `${Finance.money(n.fun)} of ${Finance.money(App.data.finance.cap)}`, sub: "", arrow: arrow(n.fun, p.fun, false) },
      { id: "meals", label: "Real meals packed", value: `${n.meals} of ${this.NIGHTS} nights`, sub: "", arrow: arrow(n.meals, p.meals, true) },
    ];
  },

  // On Sunday, make this week's card once (numbers right away, Ugo's lines after).
  check() {
    const today = Day.key();
    if (!this.isSunday(today)) return;
    const week = Game.weekDays(today)[0];
    if (!this.card(week)) {
      this.r.cards.push({ week, made: Date.now(), nums: this.numbers(week), prev: this.numbers(this.prevWeek(week)), lines: null, hidden: false });
      Storage.save(App.data);
    }
    this.fetchLines(week);
  },

  // Ugo's three lines: one win, one slip, one fix. The fix becomes a goal.
  async fetchLines(week) {
    const c = this.card(week);
    if (!c || c.lines || !Tribe.enabled() || this.loading || this.failed === week) return;
    this.loading = true;
    Tribe.redrawHomeExtra();
    const rows = this.rows(c).map((x) => `${x.label}: ${x.value}${x.sub ? ` (${x.sub})` : ""}${x.arrow ? `, ${x.arrow === "up" ? "better" : x.arrow === "down" ? "worse" : "same"} than last week` : ""}`).join("\n");
    const last = this.prevNums(c);
    const ask = `Weekly report card: Daniel's week, Monday to Saturday night (${this.NIGHTS} nights). His bedtime is asleep by ${Sleep.clock(Sleep.bedtime())}, his gym goal ${Gym.WEEKLY_GOAL} days, fun money cap ${Finance.money(App.data.finance.cap)}.
This week:
${rows}
Last week: ${last}
Write exactly 3 lines, nothing else:
Win: the best thing about his week, with its number.
Slip: the worst number, said straight (name the number, no softening, no insults).
Fix: ONE measurable goal for next week that fixes the slip, under 10 words, e.g. "Asleep by 1 PM on 5 nights".`;
    try {
      const res = await Tribe.call("chief", [{ role: "user", content: ask }], true);
      const text = (res.content || []).filter((x) => x.type === "text").map((x) => x.text).join("\n");
      const pick = (word) => (text.match(new RegExp(`^\\W*${word}\\W*:\\s*(.+)$`, "im")) || [])[1]?.trim().replace(/^["*]+|["*.]+$/g, "") || "";
      const lines = { win: pick("Win"), slip: pick("Slip"), fix: pick("Fix") };
      if (lines.win || lines.slip || lines.fix) {
        c.lines = lines;
        if (lines.fix) this.fixToGoal(lines.fix);
        Storage.save(App.data);
      }
    } catch {
      this.failed = week; // try again next time the app opens
    }
    this.loading = false;
    Tribe.redrawHomeExtra();
  },

  prevNums(c) {
    const p = c.prev;
    return `${p.onTime} of ${this.NIGHTS} nights on time, ${p.gym} gym days, ${Finance.money(p.fun)} fun money, ${p.meals} meals packed`;
  },

  // The fix goes in as one of next week's 3 goals. The council keeps it
  // (Ascension.setGoals puts it back if the council leaves it out).
  fixToGoal(fix) {
    const next = Ascension.councilWeek();
    const goals = Ascension.goals(next);
    if (goals.some((g) => g.text === fix)) return;
    Ascension.e.weeks[next] = [{ text: fix.slice(0, 80), done: null, fix: true }, ...goals.filter((g) => !g.fix)].slice(0, 3);
  },

  // The fix goal for a week, if the report card set one.
  fixFor(week) {
    return Ascension.goals(week).find((g) => g.fix) || null;
  },

  // For the tribe: the last 4 cards.
  context() {
    return this.r.cards.slice(-4).map((c) => ({
      week: `Mon ${Day.label(c.week)} to Sat`,
      numbers: this.rows(c).map((x) => `${x.label}: ${x.value}${x.sub ? ` (${x.sub})` : ""}${x.arrow ? ` ${x.arrow}` : ""}`),
      ...(c.lines || {}),
    }));
  },

  // ---------- Drawing ----------

  cardHtml(c, full = true) {
    const arrow = { up: `<span class="rc-arrow up" aria-label="better">▲</span>`, down: `<span class="rc-arrow down" aria-label="worse">▼</span>`, same: `<span class="rc-arrow same" aria-label="same">=</span>`, "": "" };
    const rows = this.rows(c).map((x) => `
      <div class="rc-row"><span class="rc-label">${x.label}</span>
        <span class="rc-val mono">${x.value}${x.sub ? `<small>${x.sub}</small>` : ""}</span>${arrow[x.arrow]}</div>`).join("");
    const chief = esc(Tribe.name("chief"));
    const lines = c.lines
      ? `<div class="rc-lines">${[["Win", c.lines.win], ["Slip", c.lines.slip], ["Fix", c.lines.fix]].filter(([, t]) => t).map(([k, t]) => `<p><b>${k}:</b> ${esc(t)}</p>`).join("")}</div>`
      : full && this.loading ? `<p class="dim small">${chief} is reading your week…</p>`
      : full && Tribe.enabled() ? "" : full ? `<p class="dim small">Wake the tribe (Settings &amp; backup) for ${chief}'s win, slip and fix.</p>` : "";
    return `<div class="rc-rows">${rows}</div><span class="small dim">▲ better · ▼ worse than the week before</span>${lines}`;
  },

  homeHtml() {
    const today = Day.key();
    if (!this.isSunday(today)) return "";
    const c = this.card(Game.weekDays(today)[0]);
    if (!c || c.hidden) return "";
    return `
      <section class="panel report" style="--c:${Tribe.AGENTS.chief.color}">
        <div class="rc-head">${Tribe.head("chief", 40)}
          <div><span class="label" style="color:var(--c)">Weekly report card</span>
          <b>Week of ${esc(Day.label(c.week))}</b></div>
          <button class="brief-x" data-act="report-close" aria-label="Hide">✕</button></div>
        ${this.cardHtml(c)}
        ${c.lines && c.lines.fix ? `<span class="small dim">The fix is next week's first goal.</span>` : ""}
        ${Tribe.enabled() && Ascension.isCouncilNight() ? `<button class="link-btn rc-go" data-act="council">Hold the council ›</button>` : ""}
      </section>`;
  },

  // Past cards, on the epic quests screen.
  pastHtml() {
    if (!this.r.cards.length) return "";
    const list = this.r.cards.slice().reverse().map((c) => {
      const n = c.nums;
      return `<details class="rc-past panel"><summary><b>Week of ${esc(Day.label(c.week))}</b>
        <span class="small dim mono">${n.onTime}/${this.NIGHTS} sleep · ${n.gym} gym · ${Finance.money(n.fun)} · ${n.meals}/${this.NIGHTS} meals</span></summary>
        ${this.cardHtml(c, false)}</details>`;
    }).join("");
    return `<div class="section-title">Past report cards</div>${list}`;
  },

  hide() {
    const c = this.card(Game.weekDays()[0]);
    if (c) c.hidden = true;
  },
};
