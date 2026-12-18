// modules/todos.js
// To-do list for real life (idea 17, built Dec 2026): one-off tasks like
// "clean my room", "pay the phone bill Friday". Lives on the Daily Quests
// screen, under my quests, and Kran keeps it. Kept apart from daily quests
// on purpose: a to-do never touches my streak or the all-quests bonus.
//
// A to-do: { id, text, due (app day key or null), added (app day key), done (app day key or null) }.
// Ticking one gives XP into that day's log (log[day].todo), like reading or sleep.

const Todos = {
  XP: 5, // per to-do done (Mindset)
  STALE_DAYS: 7, // after a week, the to-do asks: do it, move it or drop it?
  editingId: null,
  pick: null, // due day picked in the sheet

  get t() {
    return App.data.todos;
  },

  item(id) {
    return this.t.items.find((x) => x.id === id) || null;
  },

  open() {
    return this.t.items.filter((x) => !x.done);
  },

  // Days between two app day keys.
  daysBetween(a, b) {
    return Math.round((Game.toDate(b) - Game.toDate(a)) / 864e5);
  },

  // Left for a week: a week after it was added, or a week past its day.
  stale(x) {
    const since = x.due && x.due > x.added ? x.due : x.added;
    return !x.done && this.daysBetween(since, Day.key()) >= this.STALE_DAYS;
  },

  // Open to-dos, most urgent first: late, tonight, then by day, then no day.
  sorted() {
    const today = Day.key();
    const rank = (x) => (x.due ? (x.due <= today ? 0 : 1) : 2);
    return this.open().sort((a, b) => rank(a) - rank(b) || (a.due || "").localeCompare(b.due || "") || a.added.localeCompare(b.added));
  },

  // The to-dos due tonight or late (for the briefing and the tile).
  tonight() {
    const today = Day.key();
    return this.sorted().filter((x) => x.due && x.due <= today);
  },

  dueText(x) {
    if (!x.due) return "";
    const today = Day.key();
    if (x.due < today) return `Late · was ${Day.label(x.due)}`;
    return DayPlan.when(x.due);
  },

  // ---------- Changes (the screen and Kran both use these) ----------

  validDay(day) {
    if (!day) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day))) throw new Error("day must look like 2026-12-19 (an app day key)");
    if (day < Day.key()) throw new Error("day can't be in the past");
    return day;
  },

  add(text, day = null) {
    text = String(text || "").trim().slice(0, 80);
    if (!text) throw new Error("A to-do needs a few words");
    const x = { id: "t" + Date.now() + Math.random().toString(36).slice(2, 5), text, due: this.validDay(day), added: Day.key(), done: null };
    this.t.items.push(x);
    return x;
  },

  // Tick or un-tick. The XP goes into the day it was done.
  setDone(id, on) {
    const x = this.item(id);
    if (!x) throw new Error("No to-do with that id");
    if (on && !x.done) {
      x.done = Day.key();
      const day = Quests.today();
      day.todo = (day.todo || []).concat({ id, xp: this.XP, stat: "mind" });
      return true;
    }
    if (!on && x.done) {
      const day = App.data.log[x.done];
      if (day && day.todo) day.todo = day.todo.filter((r) => r.id !== id);
      x.done = null;
      return true;
    }
    return false;
  },

  // Move to another day. Counts as fresh, so it won't ask again for a week.
  move(id, day) {
    const x = this.item(id);
    if (!x) throw new Error("No to-do with that id");
    x.due = this.validDay(day);
    x.added = Day.key();
  },

  edit(id, text, day) {
    const x = this.item(id);
    if (!x) throw new Error("No to-do with that id");
    const t = String(text || "").trim().slice(0, 80);
    if (t) x.text = t;
    if (day !== undefined) x.due = this.validDay(day);
  },

  // Gone for good. XP already earned stays in that day's log.
  remove(id) {
    this.t.items = this.t.items.filter((x) => x.id !== id);
  },

  // What the tribe sees.
  context() {
    return {
      open: this.sorted().map((x) => ({ id: x.id, text: x.text, day: x.due || "any day", when: x.due ? this.dueText(x) : undefined, leftForAWeek: this.stale(x) || undefined })),
      doneTonight: this.t.items.filter((x) => x.done === Day.key()).map((x) => x.text),
      rule: `One-off tasks, apart from daily quests (never touch the streak). +${this.XP} Mindset XP each. Days are app day keys (dayPlans.upcomingDays).`,
    };
  },

  statusText() {
    const n = this.open().length;
    return n ? `${n} to-do${n === 1 ? "" : "s"}` : "";
  },

  // ---------- Drawing (on the Daily Quests screen) ----------

  render() {
    const box = document.getElementById("todo-box");
    const today = Day.key();
    const list = this.sorted();
    const doneNow = this.t.items.filter((x) => x.done === today);
    const row = (x) => {
      const stale = this.stale(x);
      const late = x.due && x.due < today;
      return `
        <li class="quest panel todo${x.done ? " done" : ""}${stale ? " stale" : ""}" data-id="${x.id}">
          <button class="q-main" data-td="tick">
            <span class="q-check"></span>
            <span class="q-text">
              <span class="q-title">${esc(x.text)}</span>
              ${x.due && !x.done ? `<span class="q-tag td-due${late ? " late" : ""}">${esc(this.dueText(x))}</span>` : ""}
            </span>
            <span class="q-xp mono">+${this.XP}</span>
          </button>
          <button class="q-edit" data-td="edit" aria-label="Edit">✎</button>
          ${stale ? `<div class="td-stale"><span class="small">Left for a week. ${esc(Tribe.name("quests"))} asks:</span>
            <span class="td-stale-btns"><button class="chip" data-td="tick">Do it</button><button class="chip" data-td="move">Move it</button><button class="chip" data-td="drop">Drop it</button></span></div>` : ""}
        </li>`;
    };
    box.innerHTML = `
      <div class="section-title td-head"><span>To-do</span><button class="link-btn" data-td="add">+ To-do</button></div>
      <ul class="quests">${list.map(row).join("") || `<li class="empty dim small">Nothing on the list. Tap + To-do, or tell ${esc(Tribe.name("quests"))}: "remind me to pay the phone bill Friday".</li>`}
      ${doneNow.map(row).join("")}</ul>
      <p class="dim small center">To-dos give +${this.XP} XP and never touch your streak.</p>`;
  },

  onClick(e) {
    const b = e.target.closest("[data-td]");
    if (!b) return;
    const act = b.dataset.td;
    const li = b.closest("[data-id]");
    const id = li && li.dataset.id;
    if (act === "add") return this.openSheet();
    if (act === "edit") return this.openSheet(id);
    if (act === "move") return this.openSheet(id, true);
    if (act === "drop") {
      if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = "Tap again"; return; }
      this.remove(id);
      App.toast("Dropped. One less thing.");
    }
    if (act === "tick") {
      const x = this.item(id);
      const on = !x.done;
      const level = App.level().level;
      this.setDone(id, on);
      if (on) { App.toast(`+${this.XP} XP${Vision.tag("mind")}`); Game.sound("tick"); }
      App.save();
      Quests.render();
      if (App.level().level > level) App.celebrate("Level Up", `You reached level ${App.level().level}`, `LV ${App.level().level}`);
      return;
    }
    App.save();
    Quests.render();
  },

  // ---------- Add / edit sheet ----------

  // The day chips: no day, then the next 8 app days.
  chips() {
    const days = [null, ...DayPlan.days()];
    return days.map((d) => `<button type="button" class="chip${d === this.pick ? " on" : ""}" data-day="${d || ""}">${d ? esc(DayPlan.when(d)) : "Any day"}</button>`).join("");
  },

  openSheet(id = null, moving = false) {
    const x = id ? this.item(id) : null;
    this.editingId = id;
    this.moving = moving;
    this.pick = moving ? null : x ? x.due : null;
    if (this.pick && this.pick < Day.key()) this.pick = null; // a late day can't be picked again
    document.getElementById("td-title").textContent = moving ? "Move it to…" : x ? "Edit to-do" : "New to-do";
    document.getElementById("td-text").value = x ? x.text : "";
    document.getElementById("td-days").innerHTML = this.chips();
    const del = document.getElementById("td-delete");
    del.style.display = x ? "" : "none";
    del.textContent = "Delete";
    del.dataset.armed = "";
    App.openSheet("todo-sheet");
    if (!x) document.getElementById("td-text").focus();
  },

  save() {
    const text = document.getElementById("td-text").value;
    try {
      if (this.editingId) {
        const x = this.item(this.editingId);
        const moved = x.due !== this.pick;
        this.edit(this.editingId, text, this.pick);
        if (moved || this.moving) x.added = Day.key(); // moved: fresh for another week
      } else this.add(text, this.pick);
    } catch (err) {
      return App.toast(err.message);
    }
    App.save();
    App.closeSheet("todo-sheet");
    Quests.render();
  },

  init() {
    document.getElementById("todo-box").addEventListener("click", (e) => this.onClick(e));
    document.getElementById("td-days").addEventListener("click", (e) => {
      const c = e.target.closest("[data-day]");
      if (!c) return;
      this.pick = c.dataset.day || null;
      document.getElementById("td-days").innerHTML = this.chips();
    });
    document.getElementById("todo-form").onsubmit = (e) => {
      e.preventDefault();
      this.save();
    };
    document.getElementById("td-cancel").onclick = () => App.closeSheet("todo-sheet");
    document.getElementById("td-delete").onclick = (e) => {
      const b = e.currentTarget;
      if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Tap again to delete"; return; }
      this.remove(this.editingId);
      App.save();
      App.closeSheet("todo-sheet");
      Quests.render();
    };
  },
};
