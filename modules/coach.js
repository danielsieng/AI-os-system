// modules/coach.js
// The AI Coach card that appears inside Daily Quests and Gym.
// The app never talks to Claude directly: it sends my message and a short
// summary of my progress to my own small server (server/coach-worker.js),
// which holds the API key. The card stays hidden until that server is set up.

const Coach = {
  // Chat so far, per screen. Kept in memory only (cleared when the app closes).
  threads: { quests: [], gym: [] },
  busy: { quests: false, gym: false },

  // Quick-tap questions for each screen.
  PROMPTS: {
    quests: ["Check in on my night", "Suggest a new quest"],
    gym: ["Plan targets for my next workout", "Feedback on my last workout"],
  },

  settings() {
    return App.data.coach;
  },

  enabled() {
    const s = this.settings();
    return Boolean(s.url && s.passcode);
  },

  // ---------- What the coach knows about me ----------

  // A short summary of my progress. Only what the coach needs, to keep it cheap.
  context() {
    const xp = App.xp();
    const lv = App.level(xp.all);
    const data = {
      now: new Date().toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }),
      dayResetsIn: Day.timeLeft(),
      level: lv.level,
      xpToNextLevel: lv.need - lv.into,
      bodyXp: xp.body,
      mindsetXp: xp.mind,
      streakDays: App.streak(),
      todaysQuests: App.data.quests.map((q) => ({ title: q.title, stat: q.stat, done: Quests.isDone(q.id) })),
    };

    const g = App.data.gym;
    const sets = (ex) => ex.sets.map((s) => `${s.w}x${s.r}`).join(", ");
    data.gym = {
      todayStatus: Gym.todayStatus() || "not yet",
      nextRoutine: { name: Gym.nextTemplate().name, exercises: Gym.nextTemplate().exercises },
      recentWorkouts: g.workouts.slice(-4).map((w) => ({
        day: w.day,
        routine: w.name,
        exercises: w.exercises.map((ex) => `${ex.name}: ${sets(ex)}`),
        personalBests: w.prs,
      })),
    };
    if (g.current) {
      data.gym.workoutInProgress = {
        routine: g.current.name,
        exercises: g.current.exercises.map((ex) => `${ex.name}: ${ex.sets.map((s) => `${s.w}x${s.r}${s.done ? " done" : ""}`).join(", ")}`),
      };
    }
    return JSON.stringify(data);
  },

  // ---------- Talking to the server ----------

  async send(mode, text) {
    text = text.trim();
    if (!text || this.busy[mode]) return;
    const thread = this.threads[mode];
    thread.push({ role: "user", text });
    this.busy[mode] = true;
    this.refresh(mode);

    try {
      const res = await fetch(this.settings().url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Coach-Pass": this.settings().passcode },
        body: JSON.stringify({
          mode,
          context: this.context(),
          messages: thread.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
      thread.push({ role: "assistant", text: data.reply, quests: data.quests || [], targets: data.targets || [] });
    } catch (err) {
      thread.pop(); // take my message back out so I can retry
      thread.push({ role: "assistant", error: true, text: navigator.onLine ? `Coach error: ${err.message}` : "You're offline. The coach needs internet." });
    }
    this.busy[mode] = false;
    this.refresh(mode);
  },

  // ---------- Using the coach's suggestions ----------

  addQuest(q) {
    const xp = Math.max(1, Math.min(500, Math.round(q.xp) || 10));
    App.data.quests.push({ id: "q" + Date.now(), title: String(q.title).slice(0, 60), stat: q.stat === "mind" ? "mind" : "body", xp });
    Quests.checkBonus();
    App.save();
    Quests.render();
    App.toast("Quest added");
  },

  // Fill the coach's target weights into the workout (starting it if needed).
  useTargets(targets) {
    if (!App.data.gym.current) Gym.start(Gym.nextTemplate().id);
    const cur = App.data.gym.current;
    let used = 0;
    for (const t of targets) {
      const ex = cur.exercises.find((e) => e.name.toLowerCase() === String(t.exercise).toLowerCase());
      if (!ex) continue;
      ex.sets.forEach((s) => {
        if (!s.done) Object.assign(s, { w: Number(t.weight) || s.w, r: Number(t.reps) || s.r });
      });
      used++;
    }
    App.save();
    Gym.render();
    App.toast(used ? `Targets set for ${used} exercises` : "No matching exercises");
  },

  // ---------- Drawing the card ----------

  // Put the coach card inside a screen. el is the empty box where it goes.
  mount(mode, el) {
    if (!el) return;
    if (!this.enabled()) {
      el.innerHTML = "";
      return;
    }
    el.innerHTML = this.html(mode);
    el.dataset.mode = mode;
    if (!el.dataset.wired) this.wire(el);
    const log = el.querySelector(".coach-log");
    if (log) log.scrollTop = log.scrollHeight;
  },

  // Redraw every coach card for a screen that's showing.
  refresh(mode) {
    document.querySelectorAll(`.coach-box[data-mode="${mode}"]`).forEach((el) => this.mount(mode, el));
  },

  html(mode) {
    const thread = this.threads[mode];
    const msgs = thread.map((m, i) => {
      let extra = "";
      if (m.quests?.length) {
        extra += m.quests.map((q, j) => `<button class="chip" data-act="add-quest" data-i="${i}" data-j="${j}">+ ${esc(q.title)} <span class="mono">${q.xp} XP</span></button>`).join("");
      }
      if (m.targets?.length) {
        extra += `<div class="targets">${m.targets.map((t) => `<div><span>${esc(t.exercise)}</span><b class="mono">${t.weight} lb × ${t.reps}</b></div>`).join("")}</div>
          <button class="chip" data-act="use-targets" data-i="${i}">Use these targets</button>`;
      }
      return `<div class="msg ${m.role}${m.error ? " error" : ""}">${esc(m.text)}${extra ? `<div class="msg-extra">${extra}</div>` : ""}</div>`;
    }).join("");

    const typing = this.busy[mode] ? `<div class="msg assistant typing"><i></i><i></i><i></i></div>` : "";
    const chips = thread.length ? "" : `<div class="coach-chips">${this.PROMPTS[mode].map((p) => `<button class="chip" data-act="prompt">${p}</button>`).join("")}</div>`;

    return `
      <section class="panel coach">
        <div class="coach-head"><span class="coach-orb"></span><span class="label">Coach</span>
          ${thread.length ? `<button class="link-btn coach-clear" data-act="clear">New chat</button>` : ""}</div>
        ${msgs || typing ? `<div class="coach-log">${msgs}${typing}</div>` : ""}
        ${chips}
        <form class="coach-form">
          <input name="q" placeholder="Ask your coach…" autocomplete="off" maxlength="500" ${this.busy[mode] ? "disabled" : ""}>
          <button class="btn" ${this.busy[mode] ? "disabled" : ""}>Send</button>
        </form>
      </section>`;
  },

  // Buttons inside a coach card (hooked up once per box).
  wire(el) {
    el.dataset.wired = "1";
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act]");
      if (!b || !el.contains(b)) return;
      ev.stopPropagation(); // keep the Gym screen's own click handler out of it
      const mode = el.dataset.mode;
      const msg = this.threads[mode][Number(b.dataset.i)];
      if (b.dataset.act === "prompt") this.send(mode, b.textContent);
      if (b.dataset.act === "clear") { this.threads[mode] = []; this.refresh(mode); }
      if (b.dataset.act === "add-quest") { this.addQuest(msg.quests[Number(b.dataset.j)]); b.disabled = true; }
      if (b.dataset.act === "use-targets") this.useTargets(msg.targets);
    });
    el.addEventListener("submit", (ev) => {
      ev.preventDefault();
      this.send(el.dataset.mode, ev.target.q.value);
    });
  },

  // ---------- Settings (in the Settings & backup sheet) ----------

  initSettings() {
    const url = document.getElementById("c-url");
    const pass = document.getElementById("c-pass");
    url.value = this.settings().url;
    pass.value = this.settings().passcode;
    document.getElementById("c-save").onclick = () => {
      App.data.coach = { url: url.value.trim(), passcode: pass.value.trim() };
      App.save();
      App.toast(this.enabled() ? "Coach connected" : "Coach turned off");
      App.closeSheet("backup");
    };
  },
};
