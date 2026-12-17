// modules/gym.js
// The Gym module: push / pull / legs routines, logging sets (lb x reps),
// a rest timer, personal bests, history, and XP for finishing a workout.

const Gym = {
  WORKOUT_XP: 30, // XP for finishing a workout
  PR_XP: 10, // extra XP per personal best
  DEFAULT_WEIGHT: 45, // first-ever set of an exercise starts here (an empty bar)
  DEFAULT_REPS: 8,
  WEEKLY_GOAL: 4, // I aim for about 4 gym days a week (Monday to Sunday)

  restEnd: 0, // when the rest timer ends (a timestamp), 0 = no timer
  ticker: null, // the 1-second timer that redraws the rest bar
  sheetSave: null, // what the text sheet's Save button should do

  // Short way to reach the saved gym data.
  get g() {
    return App.data.gym;
  },

  // ---------- Working things out ----------

  // The routine that comes after the last one I did (Push -> Pull -> Legs -> Push).
  nextTemplate() {
    const list = this.g.templates;
    const last = this.g.workouts[this.g.workouts.length - 1];
    const i = last ? list.findIndex((t) => t.id === last.template) : -1;
    return list[(i + 1) % list.length];
  },

  // Best set for every exercise: heaviest weight, more reps breaks a tie.
  bests(workouts = this.g.workouts) {
    const best = {};
    for (const w of workouts) {
      for (const ex of w.exercises) {
        for (const s of ex.sets) {
          const b = best[ex.name];
          if (!b || s.w > b.w || (s.w === b.w && s.r > b.r)) best[ex.name] = { w: s.w, r: s.r };
        }
      }
    }
    return best;
  },

  // The most recent sets I did for an exercise in a finished workout.
  lastSets(name) {
    for (let i = this.g.workouts.length - 1; i >= 0; i--) {
      const ex = this.g.workouts[i].exercises.find((e) => e.name === name);
      if (ex) return ex.sets;
    }
    return [];
  },

  // Today's gym status: "workout", "rest" or null.
  todayStatus() {
    const day = App.data.log[Day.key()];
    if (day?.gym?.length) return "workout";
    if (day?.rest) return "rest";
    return null;
  },

  // ---------- Actions ----------

  start(templateId) {
    const t = this.g.templates.find((x) => x.id === templateId);
    this.g.current = {
      id: "w" + Date.now(),
      template: t.id,
      name: t.name,
      start: Date.now(),
      exercises: t.exercises.map((name) => ({ name, sets: [this.newSet(name, [])] })),
    };
    App.save();
    this.render(true);
  },

  // A new set is pre-filled from my previous set in this workout,
  // or from the same set number last time, or from the defaults.
  newSet(name, setsSoFar) {
    const prev = setsSoFar[setsSoFar.length - 1] || this.lastSets(name)[setsSoFar.length] || this.lastSets(name)[0];
    return { w: prev ? prev.w : this.DEFAULT_WEIGHT, r: prev ? prev.r : this.DEFAULT_REPS, done: false };
  },

  toggleSet(e, s) {
    const set = this.g.current.exercises[e].sets[s];
    set.done = !set.done;
    App.save();
    if (set.done) { this.startRest(); Game.sound("tick"); }
    this.render();
  },

  addSet(e) {
    const ex = this.g.current.exercises[e];
    ex.sets.push(this.newSet(ex.name, ex.sets));
    App.save();
    this.render();
  },

  removeExercise(e) {
    this.g.current.exercises.splice(e, 1);
    App.save();
    this.render();
  },

  addExercise(name) {
    this.g.current.exercises.push({ name, sets: [this.newSet(name, [])] });
    App.save();
    this.render();
  },

  // Typing in a weight or reps box.
  setValue(e, s, field, value) {
    const n = parseFloat(value);
    if (!isNaN(n) && n >= 0) this.g.current.exercises[e].sets[s][field] = n;
    App.save();
  },

  finish() {
    const cur = this.g.current;
    // Keep only the sets I ticked, and drop exercises with none.
    const exercises = cur.exercises
      .map((ex) => ({ name: ex.name, sets: ex.sets.filter((s) => s.done).map((s) => ({ w: s.w, r: s.r })) }))
      .filter((ex) => ex.sets.length);
    if (!exercises.length) return App.toast("Tick at least one set first");

    // Personal bests: beat the old best (first time on an exercise doesn't count).
    const before = this.bests();
    const now = this.bests([{ exercises }]);
    const prs = Object.keys(now).filter((n) => before[n] && now[n].w > before[n].w);

    const xp = this.WORKOUT_XP + prs.length * this.PR_XP;
    const levelBefore = App.level().level;
    const dayKey = Day.key();

    this.g.workouts.push({ id: cur.id, day: dayKey, template: cur.template, name: cur.name, start: cur.start, end: Date.now(), exercises, prs, xp });
    this.g.current = null;
    const day = Quests.today();
    day.gym = day.gym || [];
    day.gym.push({ id: cur.id, xp });
    const allQuestsDone = Quests.autoComplete("gym");
    App.save();
    this.stopRest();
    this.render(true);

    let sub = `+${xp} Body XP`;
    if (prs.length) sub += ` · ${prs.length} personal best${prs.length > 1 ? "s" : ""}`;
    if (allQuestsDone) sub += ` · All quests cleared +${Quests.BONUS_XP}`;
    if (App.level().level > levelBefore) sub += ` · Level ${App.level().level}`;
    App.celebrate("Workout Complete", sub, `+${xp}`);
  },

  discard() {
    this.g.current = null;
    App.save();
    this.stopRest();
    this.render(true);
    App.toast("Workout discarded");
  },

  logRest() {
    Quests.today().rest = true;
    const allQuestsDone = Quests.autoComplete("gym");
    App.save();
    this.render();
    if (allQuestsDone) App.celebrate("Daily Quest Complete", `Rest day logged · Bonus +${Quests.BONUS_XP} XP`, `+${Quests.BONUS_XP}`);
    else App.toast("Rest day logged");
  },

  // ---------- Rest timer ----------

  startRest() {
    this.restEnd = Date.now() + this.g.restSeconds * 1000;
    this.tick();
    clearInterval(this.ticker);
    this.ticker = setInterval(() => this.tick(), 1000);
  },

  stopRest() {
    this.restEnd = 0;
    clearInterval(this.ticker);
    document.getElementById("rest").classList.add("hidden");
  },

  // Change the rest time (also remembered as the new default).
  adjustRest(seconds) {
    this.restEnd += seconds * 1000;
    this.g.restSeconds = Math.max(15, Math.min(600, this.g.restSeconds + seconds));
    App.save();
    this.tick();
  },

  tick() {
    const left = Math.round((this.restEnd - Date.now()) / 1000);
    if (left <= 0) {
      this.stopRest();
      App.toast("Rest over · next set");
      return;
    }
    const bar = document.getElementById("rest");
    bar.classList.remove("hidden");
    document.getElementById("rest-time").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    document.getElementById("rest-fill").style.width = `${Math.min(100, (left / this.g.restSeconds) * 100)}%`;
  },

  // ---------- Text sheet (edit routine / add exercise) ----------

  openText(title, value, multiline, onSave) {
    document.getElementById("gs-title").textContent = title;
    const box = document.getElementById("gs-text");
    box.value = value;
    box.rows = multiline ? 7 : 1;
    document.getElementById("gs-hint").textContent = multiline ? "One exercise per line." : "";
    this.sheetSave = onSave;
    App.openSheet("gym-sheet");
    if (!multiline) box.focus();
  },

  editTemplate(id) {
    const t = this.g.templates.find((x) => x.id === id);
    this.openText(`Edit ${t.name}`, t.exercises.join("\n"), true, (text) => {
      const list = text.split("\n").map((x) => x.trim()).filter(Boolean);
      if (list.length) t.exercises = list;
      App.save();
      this.render();
    });
  },

  // ---------- Drawing the screen ----------

  render(animate = false) {
    const view = document.getElementById("view-gym");
    view.innerHTML = this.g.current ? this.workoutHtml() : this.hubHtml();
    Tribe.mount("gym", document.getElementById("coach-gym"));
    if (animate) view.querySelectorAll(".panel").forEach((p, i) => { p.classList.add("anim"); p.style.setProperty("--i", i); });
  },

  // The Gym home: next workout, routines, personal bests, history.
  hubHtml() {
    const next = this.nextTemplate();
    const status = this.todayStatus();
    const bests = this.bests();
    const history = this.g.workouts.slice(-10).reverse();

    // How many gym days this week, out of my goal of 4.
    const done = Game.weekSummary().workouts;
    const week = `<div class="dim small gym-week">This week: <b>${done} of ${this.WEEKLY_GOAL}</b> gym days${done >= this.WEEKLY_GOAL ? " · goal hit" : ""}</div>`;

    let today;
    if (status === "workout") {
      const w = this.g.workouts[this.g.workouts.length - 1];
      today = `<div class="gym-done"><span class="check-dot"></span><div><b>${esc(w.name)} done</b><div class="dim small">+${w.xp} XP today. Nice work.</div></div></div>`;
    } else if (status === "rest") {
      today = `<div class="gym-done"><span class="check-dot"></span><div><b>Rest day</b><div class="dim small">Recover well. Streak is safe.</div></div></div>`;
    } else {
      today = `
        <div class="label dim">Next up</div>
        <div class="gym-next-name">${esc(next.name)}</div>
        <div class="dim small">${next.id === "legs" ? "Easy day: in and out. " : ""}${next.exercises.map(esc).join(" · ")}</div>
        <button class="btn big" data-act="start" data-id="${next.id}">Start ${esc(next.name)}</button>
        <button class="link-btn" data-act="rest-day">Log rest day</button>`;
    }

    const routines = this.g.templates.map((t) => `
      <div class="routine panel">
        <button class="routine-main" data-act="start" data-id="${t.id}">
          <b>${esc(t.name)}</b><span class="dim small">${t.exercises.length} exercises</span>
        </button>
        <button class="q-edit" data-act="edit-template" data-id="${t.id}" aria-label="Edit">✎</button>
      </div>`).join("");

    const bestNames = Object.keys(bests);
    const prs = bestNames.length
      ? bestNames.map((n) => `<div class="pb"><span>${esc(n)}</span><b class="mono">${bests[n].w} lb × ${bests[n].r}</b></div>`).join("")
      : `<div class="dim small">Finish a workout to see your best lifts here.</div>`;

    const hist = history.length
      ? history.map((w) => {
          const sets = w.exercises.reduce((a, e) => a + e.sets.length, 0);
          const volume = w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + s.w * s.r, 0), 0);
          return `<div class="hist"><div><b>${esc(w.name)}</b> <span class="dim small">${Day.label(w.day)}</span></div>
            <div class="dim small mono">${sets} sets · ${volume.toLocaleString()} lb${w.prs.length ? ` · ${w.prs.length} PR` : ""} · +${w.xp} XP</div></div>`;
        }).join("")
      : `<div class="dim small">No workouts yet.</div>`;

    return `
      <header class="top">
        <button class="back" data-go="home" aria-label="Back">&lsaquo;</button>
        <div class="top-mid"><div class="label">Gym</div><div class="date">${Day.label()}</div></div>
        <span class="spacer"></span>
      </header>
      <section class="panel gym-today">${today}${week}</section>
      <div class="coach-box" id="coach-gym"></div>
      <h3 class="section-title">Routines</h3>
      <section class="routines">${routines}</section>
      <h3 class="section-title">Personal bests</h3>
      <section class="panel pbs">${prs}</section>
      <h3 class="section-title">History</h3>
      <section class="panel hists">${hist}</section>`;
  },

  // The workout in progress.
  workoutHtml() {
    const cur = this.g.current;
    const bests = this.bests();
    const started = new Date(cur.start).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const done = cur.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);

    const exercises = cur.exercises.map((ex, e) => `
      <section class="ex panel">
        <div class="ex-head">
          <div><b>${esc(ex.name)}</b>${bests[ex.name] ? `<div class="dim small mono">Best ${bests[ex.name].w} lb × ${bests[ex.name].r}</div>` : ""}</div>
          <button class="ex-x" data-act="remove-ex" data-e="${e}" aria-label="Remove exercise">×</button>
        </div>
        ${ex.sets.map((s, i) => `
          <div class="set ${s.done ? "done" : ""}">
            <span class="set-n mono">${i + 1}</span>
            <input class="num" type="number" inputmode="decimal" min="0" step="5" value="${s.w}" data-e="${e}" data-s="${i}" data-field="w" aria-label="Weight">
            <span class="unit">lb ×</span>
            <input class="num small-num" type="number" inputmode="numeric" min="0" value="${s.r}" data-e="${e}" data-s="${i}" data-field="r" aria-label="Reps">
            <button class="set-check" data-act="set" data-e="${e}" data-s="${i}" aria-label="Done">✓</button>
          </div>`).join("")}
        <button class="link-btn add-set" data-act="add-set" data-e="${e}">+ Add set</button>
      </section>`).join("");

    return `
      <header class="top">
        <button class="back" data-go="home" aria-label="Back">&lsaquo;</button>
        <div class="top-mid"><div class="label">${esc(cur.name)}</div><div class="date">Started ${started} · ${done} sets</div></div>
        <span class="spacer"></span>
      </header>
      <div class="coach-box" id="coach-gym"></div>
      ${exercises}
      <button class="btn ghost wide" data-act="add-ex">+ Add exercise</button>
      <button class="btn big wide" data-act="finish">Finish workout</button>
      <button class="link-btn wide danger-text" data-act="discard">Discard workout</button>
      <div class="rest-space"></div>`;
  },

  // ---------- Buttons ----------

  init() {
    const view = document.getElementById("view-gym");

    // One click handler for the whole screen, using each button's data-act.
    view.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act], [data-go]");
      if (!b) return;
      if (b.dataset.go) return App.go(b.dataset.go);
      const e = Number(b.dataset.e);
      const s = Number(b.dataset.s);
      switch (b.dataset.act) {
        case "start": return this.start(b.dataset.id);
        case "rest-day": return this.logRest();
        case "edit-template": return this.editTemplate(b.dataset.id);
        case "set": return this.toggleSet(e, s);
        case "add-set": return this.addSet(e);
        case "remove-ex": return this.removeExercise(e);
        case "add-ex": return this.openText("Add exercise", "", false, (t) => t.trim() && this.addExercise(t.trim()));
        case "finish": return this.finish();
        case "discard":
          // Needs two taps so it can't happen by accident.
          if (b.dataset.armed) return this.discard();
          b.dataset.armed = "1";
          b.textContent = "Tap again to discard";
          return;
      }
    });

    // Typing a weight or reps.
    view.addEventListener("change", (ev) => {
      const i = ev.target;
      if (i.dataset.field) this.setValue(Number(i.dataset.e), Number(i.dataset.s), i.dataset.field, i.value);
    });

    document.getElementById("rest-minus").onclick = () => this.adjustRest(-15);
    document.getElementById("rest-plus").onclick = () => this.adjustRest(15);
    document.getElementById("rest-skip").onclick = () => this.stopRest();

    document.getElementById("gym-form").onsubmit = (ev) => {
      ev.preventDefault();
      App.closeSheet("gym-sheet");
      if (this.sheetSave) this.sheetSave(document.getElementById("gs-text").value);
    };
    document.getElementById("gs-cancel").onclick = () => App.closeSheet("gym-sheet");
  },
};

// Makes typed text safe to put into the page.
function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
