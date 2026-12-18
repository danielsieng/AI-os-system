// modules/dayplan.js
// Ugo rearranges my day (idea 15, built Dec 2026).
// I tell Ugo something is coming up ("appointment at 2 PM tomorrow"). He asks
// the cavemen it touches (Dozo, Bonk, Sizz, Pebbo), picks ONE plan, and saves
// it here on his own with the plan_day action. I see it as a card on the home
// screen; tapping it opens the day as a simple timeline, with a big Undo.
//
// A plan belongs to one app day (4 PM to 4 PM, see day.js). It can move that
// one day's bedtime: Sleep.bedtime() reads it. My everyday bedtime never
// changes here. Undo deletes the plan, so everything goes back to normal.

const DayPlan = {
  AHEAD: 7, // Ugo can plan up to 7 days ahead (my pick, Dec 2026)

  get d() {
    return App.data.days;
  },

  forDay(key) {
    return this.d.plans.find((p) => p.day === key) || null;
  },

  // Plans for today and later, soonest first.
  upcoming() {
    const today = Day.key();
    return this.d.plans.filter((p) => p.day >= today).sort((a, b) => (a.day < b.day ? -1 : 1));
  },

  // The app days Ugo may plan, so "tomorrow at 2 PM" lands on the right one.
  // 2 PM on Saturday belongs to the day that started Friday at 4 PM.
  days() {
    const out = [];
    let key = Day.key();
    for (let i = 0; i <= this.AHEAD; i++) {
      out.push(key);
      key = this.next(key);
    }
    return out;
  },

  next(key) {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d + 1, 12);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  },

  // "Tonight", "Tomorrow" or "Sat, Dec 20".
  when(key) {
    if (key === Day.key()) return "Tonight";
    if (key === this.next(Day.key())) return "Tomorrow";
    return Day.label(key);
  },

  // Sort "HH:MM" times inside my day: 4 PM comes first, 3:59 PM last.
  order(time) {
    const { h, m } = Sleep.hhmm(time);
    return ((h - Day.RESET_HOUR + 24) % 24) * 60 + m;
  },

  // "14:30" -> "2:30 PM"
  clock(time) {
    const { h, m } = Sleep.hhmm(time);
    return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  },

  validTime(text) {
    const { h, m } = Sleep.hhmm(text);
    return /^\d{1,2}:\d{2}$/.test(String(text).trim()) && h >= 0 && h <= 23 && m >= 0 && m <= 59;
  },

  // Save Ugo's plan. A new plan for the same day replaces the old one.
  save({ day, event, why, bedtime, blocks }) {
    if (!this.days().includes(day)) throw new Error(`day must be one of upcomingDays: ${this.days().join(", ")}`);
    event = String(event || "").trim().slice(0, 80);
    if (!event) throw new Error("Needs the event that changed the day");
    let bed = null;
    if (bedtime) {
      if (!this.validTime(bedtime)) throw new Error("bedtime: use HH:MM, 24-hour");
      const { h, m } = Sleep.hhmm(bedtime);
      // Asleep-by must stay a daytime sleep after the shift (6 AM to 3:59 PM).
      if (h < 6 || h >= Day.RESET_HOUR) throw new Error("bedtime must be between 06:00 and 15:59");
      bed = `${h}:${String(m).padStart(2, "0")}`;
      if (bed === Sleep.s.bedtime) bed = null; // same as usual: nothing moved
    }
    const list = (blocks || [])
      .filter((b) => b && this.validTime(b.time) && String(b.what || "").trim())
      .map((b) => ({ time: String(b.time).trim(), what: String(b.what).trim().slice(0, 80), changed: Boolean(b.changed) }))
      .sort((a, b) => this.order(a.time) - this.order(b.time))
      .slice(0, 14);
    if (!list.length) throw new Error("Needs the day's timeline (blocks)");
    const plan = { day, event, why: String(why || "").trim().slice(0, 160), bedtime: bed, blocks: list, made: Date.now() };
    this.d.plans = this.d.plans.filter((p) => p.day !== day);
    this.d.plans.push(plan);
    return plan;
  },

  // Undo: the day goes back to normal (bedtime too).
  undo(day) {
    this.d.plans = this.d.plans.filter((p) => p.day !== day);
  },

  // What Ugo (and every caveman) sees.
  context() {
    const span = (key) => {
      const [y, m, d] = key.split("-").map(Number);
      const from = new Date(y, m - 1, d, 12).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
      const to = new Date(y, m - 1, d + 1, 12).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
      return `${from} 4 PM to ${to} 4 PM (the night shift starting ${from.split(",")[0]} evening, and the bedtime on ${to.split(",")[0]})`;
    };
    return {
      upcomingDays: Object.fromEntries(this.days().map((k) => [k, span(k)])),
      plans: this.upcoming().map((p) => ({
        day: p.day,
        event: p.event,
        why: p.why,
        bedtimeThatDay: p.bedtime ? `asleep by ${this.clock(p.bedtime)} (usually ${this.clock(Sleep.s.bedtime)})` : "unchanged",
        timeline: p.blocks.map((b) => `${this.clock(b.time)} ${b.what}${b.changed ? " (changed)" : ""}`),
      })),
      rule: "Daniel tells Ugo what's coming up; Ugo asks the members it touches, picks one plan and saves it with plan_day. Daniel can undo it.",
    };
  },

  // ---------- Drawing ----------

  // Home card: the next day Ugo rearranged.
  homeHtml() {
    const p = this.upcoming()[0];
    if (!p) return "";
    const chief = Tribe.name("chief");
    const moved = p.blocks.filter((b) => b.changed).length;
    return `
      <section class="panel dayplan" style="--c:${Tribe.AGENTS.chief.color}" data-act="dayplan" data-day="${p.day}">
        ${Tribe.head("chief", 40)}
        <div class="dayplan-text">
          <span class="label" style="color:var(--c)">${esc(this.when(p.day))} · rearranged by ${esc(chief)}</span>
          <b>${esc(p.event)}</b>
          ${p.why ? `<span class="small">${esc(p.why)}</span>` : ""}
          <span class="small dim">${p.bedtime ? `Asleep by ${this.clock(p.bedtime)} that day · ` : ""}${moved} change${moved === 1 ? "" : "s"}</span>
          <button class="link-btn dayplan-go">See the day ›</button>
        </div>
      </section>`;
  },

  open(day) {
    const p = this.forDay(day);
    if (!p) return;
    this.openDay = day;
    const rows = p.blocks.map((b) => `
      <li class="dp-row${b.changed ? " changed" : ""}">
        <span class="dp-time mono">${this.clock(b.time)}</span>
        <span class="dp-what">${esc(b.what)}</span>
        ${b.changed ? `<span class="dp-tag">changed</span>` : ""}
      </li>`).join("");
    document.getElementById("dayplan-body").innerHTML = `
      <div class="dp-head">${Tribe.head("chief", 44)}
        <div><span class="label" style="color:${Tribe.AGENTS.chief.color}">${esc(this.when(p.day))} · ${esc(Day.label(p.day))}</span>
        <b class="dp-event">${esc(p.event)}</b></div></div>
      ${p.why ? `<p class="dp-why">${esc(Tribe.name("chief"))}: ${esc(p.why)}</p>` : ""}
      ${p.bedtime ? `<p class="small">Bedtime this day only: asleep by <b>${this.clock(p.bedtime)}</b> (usually ${this.clock(Sleep.s.bedtime)}).</p>` : ""}
      <ol class="dp-line">${rows}</ol>`;
    const undo = document.getElementById("dp-undo");
    undo.textContent = `Undo ${Tribe.name("chief")}'s plan`;
    undo.classList.remove("armed");
    App.openSheet("dayplan-sheet");
  },

  init() {
    document.getElementById("dp-close").onclick = () => App.closeSheet("dayplan-sheet");
    // Two taps, so a stray tap can't throw away the plan.
    document.getElementById("dp-undo").onclick = (e) => {
      const b = e.currentTarget;
      if (!b.classList.contains("armed")) {
        b.classList.add("armed");
        b.textContent = "Tap again to undo";
        return;
      }
      this.undo(this.openDay);
      App.save();
      App.closeSheet("dayplan-sheet");
      App.toast("Plan undone. Normal day.");
      App.refreshScreen();
    };
  },
};
