// modules/ascension.js
// My main quest, up close: epic quests (big goals with milestones) and three
// goals for each week. Every Sunday the tribe holds a council: Ugo looks at
// my week and sets the next week's three goals. Opened from the Ascension
// banner on the home screen.

const Ascension = {
  MILESTONE_XP: 20, // each milestone ticked
  EPIC_XP: 150, // finishing a whole epic quest
  GOAL_XP: 20, // each weekly goal
  PHASE_STAT: { body: "body", mind: "mind", money: null, youtube: null },
  editingId: null,

  get e() {
    return App.data.epic;
  },

  epic(id) {
    return this.e.quests.find((q) => q.id === id);
  },

  // Give XP today, remembering what it was for (so an un-tick today can take it back).
  giveXp(xp, stat, ref) {
    const day = Quests.today();
    day.epic = day.epic || [];
    day.epic.push({ xp, stat, ref });
  },

  takeBackXp(ref) {
    const day = Quests.today();
    if (day.epic) day.epic = day.epic.filter((x) => x.ref !== ref);
  },

  // ---------- Epic quests ----------

  upsert(id, { title, phase, milestones }) {
    let q = this.epic(id);
    if (!q) {
      q = { id: "e" + Date.now(), title: "", phase: "body", milestones: [], added: Day.key(), done: null };
      this.e.quests.push(q);
    }
    if (title !== undefined) q.title = String(title).trim().slice(0, 70) || q.title;
    if (phase && phase in this.PHASE_STAT) q.phase = phase;
    if (Array.isArray(milestones)) {
      // Keep the ticks of milestones whose text didn't change.
      const old = Object.fromEntries(q.milestones.map((m) => [m.text, m.done]));
      q.milestones = milestones.map((t) => String(t).trim().slice(0, 70)).filter(Boolean).slice(0, 12)
        .map((text) => ({ text, done: old[text] || null }));
    }
    return q;
  },

  // Tick or un-tick a milestone. Returns "epic" if that finished the epic.
  setMilestone(id, i, on) {
    const q = this.epic(id);
    const m = q && q.milestones[i];
    if (!m) throw new Error("No such milestone");
    if (Boolean(m.done) === on) return null;
    const stat = this.PHASE_STAT[q.phase];
    if (on) {
      m.done = Day.key();
      this.giveXp(this.MILESTONE_XP, stat, `${q.id}:${i}`);
      if (!q.done && q.milestones.every((x) => x.done)) {
        q.done = Day.key();
        this.giveXp(this.EPIC_XP, stat, `${q.id}:done`);
        return "epic";
      }
    } else {
      m.done = null;
      this.takeBackXp(`${q.id}:${i}`);
      if (q.done) { q.done = null; this.takeBackXp(`${q.id}:done`); }
    }
    return "ok";
  },

  tapMilestone(id, i) {
    const q = this.epic(id);
    const result = this.setMilestone(id, i, !q.milestones[i].done);
    App.save();
    this.render();
    if (result === "epic") App.celebrate("Epic Quest Complete", `${q.title} · +${this.EPIC_XP + this.MILESTONE_XP} XP`, `+${this.EPIC_XP}`);
    else if (q.milestones[i].done) { App.toast(`Milestone! +${this.MILESTONE_XP} XP${Vision.tag(q.phase)}`); Game.sound("tick"); }
  },

  // ---------- Weekly goals ----------

  // The council sets goals for the week ahead: on Sunday that's next week.
  councilWeek() {
    const today = Day.key();
    const days = Game.weekDays(today);
    if (today !== days[6]) return days[0];
    const d = Game.toDate(today);
    return Game.toKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12));
  },

  goals(week = Game.weekDays()[0]) {
    return this.e.weeks[week] || [];
  },

  setGoals(goals, week = this.councilWeek()) {
    const list = (goals || []).map((g) => String(g).trim().slice(0, 80)).filter(Boolean).slice(0, 3);
    if (!list.length) throw new Error("No goals given");
    // The report card's fix (idea 18) always stays one of the 3.
    const fix = this.goals(week).find((g) => g.fix);
    const rest = list.filter((t) => !fix || t.toLowerCase() !== fix.text.toLowerCase()).map((text) => ({ text, done: null }));
    this.e.weeks[week] = (fix ? [fix, ...rest] : rest).slice(0, 3);
    return this.e.weeks[week].length;
  },

  setGoal(i, on, week = Game.weekDays()[0]) {
    const g = this.goals(week)[i];
    if (!g) throw new Error("No such goal");
    if (Boolean(g.done) === on) return;
    g.done = on ? Day.key() : null;
    if (on) this.giveXp(this.GOAL_XP, null, `goal:${week}:${i}`);
    else this.takeBackXp(`goal:${week}:${i}`);
  },

  // Ugo runs the council in the Tribe screen, so I can watch the tribe do it.
  holdCouncil() {
    if (!Tribe.enabled()) return App.toast("Wake up the tribe first (Settings & backup)");
    App.go("tribe");
    Tribe.select("chief");
    const sunday = this.councilWeek() !== Game.weekDays()[0];
    const fix = Report.fixFor(this.councilWeek());
    Tribe.send("chief", `Hold the weekly tribe council${sunday ? " for next week" : " for this week"}. Look at my night journal energy and my report card too, and set goals that fit how I've been feeling.${fix ? ` Keep the report card's fix "${fix.text}" as one of the 3 goals.` : ""}`);
  },

  isCouncilNight() {
    const today = Day.key();
    // Held = next week has its 3 goals (the report card's fix alone doesn't count).
    return today === Game.weekDays(today)[6] && this.goals(this.councilWeek()).filter((g) => !g.fix).length === 0;
  },

  // ---------- Drawing the screen ----------

  render(animate = false) {
    const week = Game.weekDays()[0];
    const goals = this.goals(week);
    const next = this.councilWeek() !== week ? this.goals(this.councilWeek()) : [];
    const goalRow = (g, i, w) => `
      <button class="goal${g.done ? " done" : ""}" data-act="goal" data-i="${i}" data-week="${w}">
        <span class="q-check"></span><span>${esc(g.text)}</span><span class="q-xp mono">+${this.GOAL_XP}</span>
      </button>`;
    document.getElementById("asc-week").innerHTML = `
      <div class="label">This week's goals</div>
      ${goals.length ? goals.map((g, i) => goalRow(g, i, week)).join("") : `<p class="small dim">No goals yet. Hold a tribe council and ${esc(Tribe.name("chief"))} will set three, or add your own.</p>`}
      ${next.length ? `<div class="label dim" style="margin-top:8px">Next week</div>${next.map((g) => `<div class="small dim">• ${esc(g.text)}</div>`).join("")}` : ""}
      <div class="asc-actions">
        <button class="btn" data-act="council">${this.isCouncilNight() ? "🔥 Council night: hold it" : "Hold tribe council"}</button>
        <button class="btn ghost" data-act="add-goal">+ Goal</button>
      </div>
      <p class="small dim">Best on Sunday: ${esc(Tribe.name("chief"))} reviews your week and sets next week's three goals.</p>
      ${Report.pastHtml()}`;

    const phases = [["body", "Body"], ["mind", "Mindset"], ["money", "Money"], ["youtube", "YouTube"]];
    let i = 0;
    const html = phases.map(([id, name]) => {
      const list = this.e.quests.filter((q) => q.phase === id);
      if (!list.length) return "";
      return `<div class="section-title">${name}</div>${list.map((q) => this.epicHtml(q, animate, i++)).join("")}`;
    }).join("");
    document.getElementById("asc-epics").innerHTML = html ||
      `<p class="empty dim">No epic quests yet. Tap + to add a big goal, like "Bench 225 lb" or "Read 12 books this year", with steps to get there.</p>`;
  },

  epicHtml(q, animate, i) {
    const done = q.milestones.filter((m) => m.done).length;
    const total = q.milestones.length;
    return `
      <div class="epic panel${q.done ? " finished" : ""}${animate ? " anim" : ""}" style="--i:${i}">
        <div class="epic-top">
          <div class="epic-text"><b>${esc(q.title)}</b>
            <span class="small dim mono">${q.done ? `Complete · ${Day.label(q.done)}` : `${done}/${total} steps · +${this.EPIC_XP} XP at the end`}</span></div>
          <button class="q-edit" data-act="edit" data-id="${q.id}" aria-label="Edit">✎</button>
        </div>
        <div class="bar thin"><i style="width:${total ? (done / total) * 100 : 0}%"></i></div>
        ${q.milestones.map((m, mi) => `
          <button class="goal${m.done ? " done" : ""}" data-act="step" data-id="${q.id}" data-i="${mi}">
            <span class="q-check"></span><span>${esc(m.text)}</span></button>`).join("")}
      </div>`;
  },

  openSheet(id = null) {
    this.editingId = id;
    const q = this.epic(id);
    document.getElementById("ep-title").textContent = q ? "Edit epic quest" : "New epic quest";
    document.getElementById("ep-name").value = q ? q.title : "";
    document.getElementById("ep-phase").value = q ? q.phase : "body";
    document.getElementById("ep-steps").value = q ? q.milestones.map((m) => m.text).join("\n") : "";
    const del = document.getElementById("ep-delete");
    del.style.display = q ? "" : "none";
    del.textContent = "Delete";
    del.dataset.armed = "";
    App.openSheet("epic-sheet");
    if (!q) document.getElementById("ep-name").focus();
  },

  init() {
    const view = document.getElementById("view-ascension");
    view.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act]");
      if (!b) return;
      const act = b.dataset.act;
      if (act === "step") this.tapMilestone(b.dataset.id, Number(b.dataset.i));
      if (act === "edit") this.openSheet(b.dataset.id);
      if (act === "council") this.holdCouncil();
      if (act === "goal") {
        const g = this.goals(b.dataset.week)[Number(b.dataset.i)];
        this.setGoal(Number(b.dataset.i), !g.done, b.dataset.week);
        App.save();
        this.render();
        if (g.done) { App.toast(`Goal done! +${this.GOAL_XP} XP`); Game.sound("tick"); }
      }
      if (act === "add-goal") {
        const week = Game.weekDays()[0];
        if (this.goals(week).length >= 3) return App.toast("Three goals max. Tick or edit them first.");
        Gym.openText("Add a goal for this week", "", false, (t) => {
          if (!t.trim()) return;
          this.e.weeks[week] = this.goals(week).concat([{ text: t.trim().slice(0, 80), done: null }]);
          App.save();
          this.render();
        });
      }
    });
    document.getElementById("asc-add").onclick = () => this.openSheet(null);
    document.getElementById("epic-form").onsubmit = (ev) => {
      ev.preventDefault();
      const title = document.getElementById("ep-name").value.trim();
      if (!title) return;
      this.upsert(this.editingId, {
        title,
        phase: document.getElementById("ep-phase").value,
        milestones: document.getElementById("ep-steps").value.split("\n"),
      });
      App.save();
      App.closeSheet("epic-sheet");
      this.render();
    };
    document.getElementById("ep-cancel").onclick = () => App.closeSheet("epic-sheet");
    document.getElementById("ep-delete").onclick = (ev) => {
      const btn = ev.target;
      if (!btn.dataset.armed) { btn.dataset.armed = "1"; btn.textContent = "Tap again"; return; }
      this.e.quests = this.e.quests.filter((q) => q.id !== this.editingId);
      App.save();
      App.closeSheet("epic-sheet");
      this.render();
    };
  },
};
