// modules/tribe.js
// The Tribe: caveman AI agents that live in AI OS.
//   Chief (home screen tile) sees everything and gives orders to the others.
//   Quest keeper lives in Daily Quests. Gym brute lives in Gym.
// The agents' brain is my own small server (server/coach-worker.js), which
// holds the Claude API key. This file runs the agents' actions on the phone,
// and asks me first (Allow / Deny) before anything risky.

const Tribe = {
  AGENTS: {
    chief: { role: "Chief", color: "#ffb547", module: null },
    quests: { role: "Quest keeper", color: "#3cf2c8", module: "quests" },
    gym: { role: "Gym brute", color: "#ff7a59", module: "gym" },
    supps: { role: "Medicine man", color: "#a6e36b", module: "supps" },
    library: { role: "Lore keeper", color: "#b39dff", module: "library" },
    scent: { role: "Scent tracker", color: "#f28fb0", module: "colognes" },
    sleep: { role: "Sleep keeper", color: "#8fc1e8", module: "sleep" },
    finance: { role: "Money keeper", color: "#b8c97a", module: "finance" },
    chef: { role: "Fire cook", color: "#f0c08a", module: "chef" },
  },

  // Actions that need my OK first. Everything else the agents just do.
  NEEDS_OK: ["uncomplete_quest", "edit_quest", "delete_quest", "finish_workout", "log_rest_day", "edit_routine", "untake_supplement", "edit_supplement", "delete_supplement", "finish_book", "edit_book", "delete_book", "delete_epic", "buy_reward", "delete_cologne", "set_bedtime", "delete_spend", "delete_todo"],

  // Ranks grow with the XP each agent's area has earned.
  RANKS: [[0, "Pebble"], [100, "Flint"], [300, "Bone"], [700, "Stone"], [1500, "Mammoth"], [3000, "Fire"], [6000, "Legend"]],

  MAX_STEPS: 8, // most actions an agent may take for one message

  // Quick-tap questions for each agent.
  PROMPTS: {
    chief: ["Plan my night", "Something's coming up", "Gym or clean my room?", "How am I doing this week?"],
    quests: ["Check in on my quests", "What's on my to-do list?", "Suggest a new quest"],
    gym: ["Plan targets for my next workout", "Feedback on my last workout"],
    supps: ["What's left to take tonight?", "What does each one do?"],
    library: ["What should I read next?", "Quiz me on my notes"],
    scent: ["Find me an underrated niche scent", "What should I wear tonight?"],
    sleep: ["How many episodes fit today?", "How did I sleep this week?"],
    finance: ["How much fun money is left?", "Where did my money go this week?"],
    chef: ["Make me a fresh plan for this week", "What do I pack tonight?"],
  },

  // Each agent's chat: "api" is the exact conversation sent to the server,
  // "view" is what's drawn on screen. Kept in memory only.
  chats: {},
  busy: {},
  selected: "chief", // who I'm talking to on the Tribe screen

  chat(agent) {
    if (!this.chats[agent]) this.chats[agent] = { api: [], view: [] };
    return this.chats[agent];
  },

  name(agent) {
    return App.data.tribe.names[agent];
  },

  enabled() {
    const s = App.data.coach;
    return Boolean(s.url && s.passcode);
  },

  // ---------- Ranks and status ----------

  agentXp(agent) {
    const xp = App.xp();
    if (agent === "quests") return xp.all - xp.gym;
    if (agent === "gym") return xp.gym;
    if (agent === "supps") return this.suppsXp();
    if (agent === "scent") return App.data.colognes.items.filter((c) => c.researched).length * 25; // rank grows with colognes researched
    if (agent === "library") return Object.values(App.data.log).reduce((sum, d) => sum + (d.read || []).reduce((a, r) => a + r.xp, 0), 0);
    if (agent === "sleep") return Object.values(App.data.log).reduce((sum, d) => sum + (d.sleep || []).reduce((a, s) => a + s.xp, 0), 0);
    if (agent === "chef") return Object.keys(App.data.chef.plan?.cooked || {}).length * 20; // grows with cook nights done this week
    if (agent === "finance") return Object.values(App.data.log).reduce((sum, d) => sum + (d.money || []).reduce((a, s) => a + s.xp, 0), 0) + App.data.finance.entries.length * 2; // grows with money wins and honest logging
    return xp.all;
  },

  // XP earned from the supplements quest, over all days.
  suppsXp() {
    const q = App.data.quests.find((x) => x.auto === "supps");
    if (!q) return 0;
    return Object.values(App.data.log).reduce((sum, day) => sum + ((day.done || {})[q.id]?.xp || 0), 0);
  },

  rank(agent) {
    const xp = this.agentXp(agent);
    let r = this.RANKS[0];
    for (const step of this.RANKS) if (xp >= step[0]) r = step;
    const next = this.RANKS[this.RANKS.indexOf(r) + 1];
    return { name: r[1], xp, next: next ? next[0] : null };
  },

  status(agent) {
    if (agent === "quests") {
      const left = App.data.quests.length - Quests.doneCount();
      return left ? `${left} quest${left > 1 ? "s" : ""} left tonight` : "All quests done. Fire good.";
    }
    if (agent === "gym") {
      if (App.data.gym.current) return `${App.data.gym.current.name} in progress`;
      return Gym.todayStatus() ? "Trained today. Rest muscles." : `Next: ${Gym.nextTemplate().name} day`;
    }
    if (agent === "supps") return Supps.statusText();
    if (agent === "library") return Library.statusText();
    if (agent === "scent") return Colognes.statusText();
    if (agent === "sleep") return Sleep.statusText();
    if (agent === "finance") return Finance.statusText();
    if (agent === "chef") return Chef.statusText();
    return `Watching over level ${App.level().level}`;
  },

  // ---------- What the agents know ----------

  // A short summary of my progress, with ids so agents can act on things.
  context() {
    const xp = App.xp();
    const lv = App.level(xp.all);
    const g = App.data.gym;
    const sets = (ex) => ex.sets.map((s) => `${s.w}x${s.r}`).join(", ");
    const data = {
      now: new Date().toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }),
      aboutDaniel: App.data.profile.text || "Not filled in yet",
      dayResetsIn: Day.timeLeft(),
      level: lv.level,
      xpToNextLevel: lv.need - lv.into,
      bodyXp: xp.body,
      mindsetXp: xp.mind,
      streakDays: App.streak(),
      todaysQuests: App.data.quests.map((q) => ({ id: q.id, title: q.title, stat: q.stat, xp: q.xp, done: Quests.isDone(q.id) })),
      gym: {
        todayStatus: Gym.todayStatus() || "not trained yet",
        workoutsThisWeek: `${Game.weekSummary().workouts} of ${Gym.WEEKLY_GOAL}`,
        nextRoutine: Gym.nextTemplate().id,
        routines: g.templates.map((t) => ({ id: t.id, name: t.name, exercises: t.exercises })),
        recentWorkouts: g.workouts.slice(-4).map((w) => ({
          day: w.day, routine: w.name, personalBests: w.prs,
          exercises: w.exercises.map((ex) => `${ex.name}: ${sets(ex)}`),
        })),
        personalBests: Object.fromEntries(Object.entries(Gym.bests()).map(([n, b]) => [n, `${b.w}x${b.r}`])),
      },
      library: Library.books.slice(-15).map((b) => ({
        id: b.id, title: b.title, author: b.author || undefined, status: b.status,
        page: b.page || 0, pages: b.pages || undefined,
        notes: b.notes.slice(-3).map((n) => n.text.slice(0, 150)),
      })),
      pagesReadTonight: Library.pagesToday(),
      sleep: Sleep.context(),
      dayPlans: DayPlan.context(),
      todos: Todos.context(),
      reportCards: Report.context(),
      money: Finance.context(),
      chef: Chef.context(),
      thisWeek: Game.weekSummary(),
      lastWeek: Game.weekSummary(Game.toKey(new Date(Game.toDate(Game.weekDays()[0]).getTime() - 3 * 864e5))),
      weeklyHunt: (({ name, hp, dmg, daysLeft, won }) => ({ beast: name, hp, damageDone: dmg, daysLeft, won }))(Game.hunt()),
      monthlyBoss: (({ name, strikes, need, daysLeft, thisWeek, won }) => ({ boss: name, strikes, strikesNeeded: need, daysLeft, struckThisWeek: thisWeek, won,
        rule: "One strike per week in which Daniel finishes at least one epic quest step" }))(Game.boss()),
      visionStone: Vision.isEmpty() ? "Not carved yet" : {
        creed: Vision.v.creed,
        lines: Object.fromEntries(Vision.PHASES.filter(([id]) => Vision.v.lines[id]).map(([id, name]) => [name, Vision.v.lines[id]])),
        carved: Vision.v.carved,
      },
      title: { current: Titles.current().name, earned: Titles.earned().map((p) => p.name), note: "Call Daniel by his current title now and then" },
      artifacts: Artifacts.a.items.slice().sort((x, y) => (x.day > y.day ? 1 : -1)).slice(-8).map((x) => `${x.day}: ${Artifacts.KINDS[x.kind]}, ${x.detail}`),
      nightJournal: { scale: "energy 1 (drained) to 5 (fired up)", nights: Game.journal() },
      stats: Object.fromEntries(Game.stats().map((s) => [s.name, `level ${s.level}`])),
      epicQuests: Ascension.e.quests.map((q) => ({
        id: q.id, title: q.title, phase: q.phase, complete: Boolean(q.done),
        steps: q.milestones.map((m, i) => `${i}: ${m.text}${m.done ? " (done)" : ""}`),
      })),
      weeklyGoals: Ascension.goals().map((g, i) => `${i}: ${g.text}${g.done ? " (done)" : ""}`),
      councilSetsGoalsFor: Ascension.councilWeek() === Game.weekDays()[0] ? "this week" : "next week",
      shells: Shop.balance(),
      nightSky: { stars: Sky.nights().length, starsPerConstellation: Sky.PER, constellations: Array.from({ length: Math.floor(Sky.nights().length / Sky.PER) }, (_, i) => Sky.name(i)) },
      bet: (() => {
        const bet = Bets.current();
        return bet ? `${bet.target} ${Bets.KINDS[bet.kind].unit} this week (so far ${Bets.progress(bet)}), ${bet.stake} shells staked to win ${bet.stake * 2}` : "No bet this week";
      })(),
      expeditions: Object.keys(this.AGENTS).filter((a) => Expeditions.trip(a)).map((a) => `${this.name(a)}: ${Expeditions.statusText(a)}`),
      shopRewards: Shop.s.rewards.map((r) => ({ id: r.id, name: r.name, price: r.price })),
      colognes: Colognes.items.slice(-30).map((c) => ({
        id: c.id, name: c.name, house: c.house || undefined, list: Colognes.STATUS[c.status],
        researched: c.researched || false, verdict: c.verdict, seasons: c.seasons, price: c.price,
      })),
      supplements: Supps.items.map((s) => ({
        id: s.id, name: s.name, when: s.slot, amount: s.amount || undefined,
        servingsLeft: typeof s.left === "number" ? s.left : undefined, takenToday: Supps.isTaken(s.id),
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

  // Fresh app data, added to each message the app sends in a chat. Claude
  // refuses a chat whose earlier part changed (its hidden "thinking" is tied to
  // it), so new data is always added at the end instead of rewriting the start.
  dataBlock() {
    return { type: "text", text: `<app_data>\n${this.context()}\n</app_data>` };
  },

  // brief = true asks for a plain answer with no actions (Ugo's briefing).
  async call(agent, messages, brief = false) {
    const res = await fetch(App.data.coach.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Coach-Pass": App.data.coach.passcode },
      // Chats carry the app data inside their messages (see dataBlock), so the
      // server's system prompt stays the same all chat long. Only the one-shot
      // briefing sends it separately.
      body: JSON.stringify({ agent, names: App.data.tribe.names, context: brief ? this.context() : "", messages, brief }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
    return data;
  },

  // Run an agent until it has finished acting. "api" is its conversation,
  // "show" draws progress into a chat. Returns the agent's last words.
  async run(agent, api, show) {
    let lastText = "";
    for (let step = 0; step < this.MAX_STEPS; step++) {
      const res = await this.call(agent, api);
      // Keep Claude's reply exactly as it came, so the next request is valid.
      api.push({ role: "assistant", content: res.content });

      const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
      if (text) {
        lastText = text;
        show({ kind: "agent", agent, text });
      }
      if (res.stop_reason === "refusal") {
        show({ kind: "agent", agent, text: "Ugh. Me can't help with that one." });
        return lastText;
      }
      if (res.stop_reason !== "tool_use") return lastText;

      // Do every action the agent asked for, then report back in one message.
      const results = [];
      for (const use of res.content.filter((b) => b.type === "tool_use")) {
        const out = await this.act(agent, use, show);
        results.push({ type: "tool_result", tool_use_id: use.id, content: out.text, ...(out.error ? { is_error: true } : {}) });
      }
      api.push({ role: "user", content: [...results, this.dataBlock()] });
    }
    show({ kind: "note", text: "Stopped after many actions. Ask again to continue." });
    return lastText;
  },

  // One action. Risky ones wait for my Allow / Deny.
  async act(agent, use, show) {
    const label = this.describe(use);
    if (this.NEEDS_OK.includes(use.name)) {
      const ok = await new Promise((resolve) => show({ kind: "ask", agent, text: label, resolve }));
      if (!ok) {
        show({ kind: "action", agent, text: `${label} (you said no)`, denied: true });
        return { text: "Daniel said no. Don't do this unless he asks." };
      }
    }
    try {
      const result = await this.TOOLS[use.name].call(this, use.input || {}, show);
      if (use.name !== "ask_agent") show({ kind: "action", agent, text: label });
      this.refreshScreens();
      return { text: result };
    } catch (err) {
      show({ kind: "action", agent, text: `${label} failed: ${err.message}`, denied: true });
      return { text: err.message, error: true };
    }
  },

  // Plain-words label for an action, shown in the chat.
  describe(use) {
    const i = use.input || {};
    const q = App.data.quests.find((x) => x.id === i.quest_id);
    const t = App.data.gym.templates.find((x) => x.id === i.routine_id);
    const sp = Supps.items.find((x) => x.id === i.supp_id);
    const bk = Library.book(i.book_id);
    const ep = Ascension.epic(i.epic_id);
    const rw = Shop.s.rewards.find((x) => x.id === i.reward_id);
    const co = Colognes.item(i.cologne_id);
    switch (use.name) {
      case "complete_quest": return `Ticked "${q ? q.title : "quest"}"`;
      case "uncomplete_quest": return `Un-tick "${q ? q.title : "quest"}"`;
      case "add_quest": return `Added quest "${i.title}" (+${i.xp} XP)`;
      case "edit_quest": return `Edit quest "${q ? q.title : "quest"}"${i.title ? ` → "${i.title}"` : ""}${i.xp ? ` (${i.xp} XP)` : ""}`;
      case "delete_quest": return `Delete quest "${q ? q.title : "quest"}"`;
      case "start_workout": return `Started ${t ? t.name : "workout"}`;
      case "set_targets": return `Set targets: ${(i.targets || []).map((x) => `${x.exercise} ${x.weight}×${x.reps}`).join(", ")}`;
      case "add_exercise": return `Added ${i.name} to the workout`;
      case "finish_workout": return "Finish the workout";
      case "log_rest_day": return "Log today as a rest day";
      case "edit_routine": return `Change ${t ? t.name : "routine"} to: ${(i.exercises || []).join(", ")}`;
      case "take_supplement": return `Ticked ${sp ? sp.name : "supplement"}`;
      case "untake_supplement": return `Un-tick ${sp ? sp.name : "supplement"}`;
      case "add_supplement": return `Added ${i.name} (${Supps.slotName(i.when)})`;
      case "edit_supplement": return `Change ${sp ? sp.name : "supplement"}:${i.name ? ` name "${i.name}"` : ""}${i.when ? ` ${Supps.slotName(i.when)}` : ""}${i.amount ? ` ${i.amount}` : ""}`;
      case "delete_supplement": return `Delete ${sp ? sp.name : "supplement"}`;
      case "set_stock": return `${sp ? sp.name : "Supplement"}: ${i.servings_left} servings left`;
      case "add_book": return `Added "${i.title}" to the library`;
      case "log_reading": return `Logged reading in "${bk ? bk.title : "book"}"${i.page ? ` (page ${i.page})` : i.pages_read ? ` (${i.pages_read} pages)` : ""}`;
      case "add_note": return `Note on "${bk ? bk.title : "book"}": ${String(i.text || "").slice(0, 60)}`;
      case "finish_book": return `Mark "${bk ? bk.title : "book"}" as finished`;
      case "edit_book": return `Change "${bk ? bk.title : "book"}"${i.title ? ` → "${i.title}"` : ""}${i.status ? ` (${Library.STATUS[i.status] || i.status})` : ""}`;
      case "delete_book": return `Delete "${bk ? bk.title : "book"}"`;
      case "set_weekly_goals": return `Set goals: ${(i.goals || []).join(" · ")}`;
      case "tick_weekly_goal": return `Ticked goal: ${Ascension.goals()[i.index]?.text || "goal"}`;
      case "add_epic": return `New epic quest: ${i.title}`;
      case "tick_epic_step": return `Ticked step: ${ep?.milestones[i.step]?.text || "step"} (${ep ? ep.title : "epic"})`;
      case "delete_epic": return `Delete epic quest "${ep ? ep.title : "epic"}"`;
      case "add_reward": return `New reward: ${i.name} (${i.price} shells)`;
      case "buy_reward": return `Spend ${rw ? rw.price : "?"} shells on "${rw ? rw.name : "reward"}"`;
      case "save_cologne": return `Researched ${i.name}${i.house ? ` by ${i.house}` : ""}${i.verdict ? ` · ${Colognes.VERDICTS[i.verdict] || i.verdict}` : ""}`;
      case "move_cologne": return `Moved ${co ? co.name : "cologne"} to ${Colognes.STATUS[i.list] || i.list}`;
      case "delete_cologne": return `Delete ${co ? co.name : "cologne"} from the shop`;
      case "log_sleep": return `Logged sleep${i.asleep_at ? ` · asleep ${i.asleep_at}` : ""}${i.woke_at ? ` · woke ${i.woke_at}` : ""}`;
      case "start_me_time": return `Me time: ${i.episodes} × ${i.minutes_per_episode} min`;
      case "set_bedtime": return `Change bedtime to asleep by ${i.time}`;
      case "log_spend": return `Logged ${Finance.money(i.amount || 0)}${i.what ? ` · ${i.what}` : ""} (${Finance.CATS[i.category]?.name || i.category})`;
      case "sleep_on_it": return `Sleep on it: ${i.what} (${Finance.money(i.price || 0)})`;
      case "mark_bought": return `Bought after sleeping on it: ${App.data.finance.waits.find((w) => w.id === i.wait_id)?.what || "item"}`;
      case "let_it_go": return `Let it go: ${App.data.finance.waits.find((w) => w.id === i.wait_id)?.what || "item"}`;
      case "set_meal_plan": return `New meal plan: ${(i.dishes || []).map((d) => d.name).join(", ")}`;
      case "tick_shopping_item": return `Got ${i.item}`;
      case "delete_spend": { const e = App.data.finance.entries.find((x) => x.id === i.spend_id); return `Delete ${e ? `${Finance.money(e.amount)} ${e.what}` : "spend"}`; }
      case "ask_agent": return `Order to ${this.name(i.agent)}`;
      case "add_todo": return `To-do: ${i.text}${i.day && DayPlan.days().includes(i.day) ? ` (${DayPlan.when(i.day)})` : i.day ? ` (${i.day})` : ""}`;
      case "tick_todo": return `Done: ${Todos.item(i.todo_id)?.text || "to-do"}`;
      case "move_todo": return `Moved "${Todos.item(i.todo_id)?.text || "to-do"}" to ${i.day ? (DayPlan.days().includes(i.day) ? DayPlan.when(i.day) : i.day) : "any day"}`;
      case "delete_todo": return `Drop to-do "${Todos.item(i.todo_id)?.text || "to-do"}"`;
      case "plan_day": return `Day plan (${DayPlan.days().includes(i.day) ? DayPlan.when(i.day) : i.day}): ${i.event || ""}${i.bedtime ? ` · asleep by ${DayPlan.validTime(i.bedtime) ? DayPlan.clock(i.bedtime) : i.bedtime}` : ""}`;
      default: return use.name;
    }
  },

  // The actions themselves. Each returns a short result for the agent.
  TOOLS: {
    complete_quest({ quest_id }) {
      const q = App.data.quests.find((x) => x.id === quest_id);
      if (!q) throw new Error("No quest with that id");
      if (Quests.isDone(q.id)) return "Already done.";
      Quests.today().done[q.id] = { xp: q.xp, stat: q.stat };
      const all = Quests.checkBonus();
      App.save();
      App.toast(`+${q.xp} XP`);
      return `Done, +${q.xp} XP.${all ? ` All quests cleared, bonus +${Quests.BONUS_XP} XP!` : ""}`;
    },
    uncomplete_quest({ quest_id }) {
      if (!Quests.isDone(quest_id)) return "It wasn't done.";
      delete Quests.today().done[quest_id];
      Quests.checkBonus();
      App.save();
      return "Un-ticked.";
    },
    add_quest({ title, stat, xp }) {
      title = String(title || "").trim().slice(0, 60);
      if (!title) throw new Error("Quest needs a title");
      App.data.quests.push({ id: "q" + Date.now(), title, stat: stat === "mind" ? "mind" : "body", xp: Math.max(1, Math.min(100, Math.round(xp) || 10)) });
      Quests.checkBonus();
      App.save();
      return "Added.";
    },
    edit_quest({ quest_id, title, stat, xp }) {
      const q = App.data.quests.find((x) => x.id === quest_id);
      if (!q) throw new Error("No quest with that id");
      if (title) q.title = String(title).slice(0, 60);
      if (stat === "body" || stat === "mind") q.stat = stat;
      if (xp) q.xp = Math.max(1, Math.min(100, Math.round(xp)));
      App.save();
      return "Changed.";
    },
    delete_quest({ quest_id }) {
      if (!App.data.quests.some((x) => x.id === quest_id)) throw new Error("No quest with that id");
      App.data.quests = App.data.quests.filter((x) => x.id !== quest_id);
      delete Quests.today().done[quest_id];
      Quests.checkBonus();
      App.save();
      return "Deleted.";
    },
    start_workout({ routine_id }) {
      if (App.data.gym.current) return `A ${App.data.gym.current.name} workout is already in progress.`;
      if (!App.data.gym.templates.some((t) => t.id === routine_id)) throw new Error("No routine with that id");
      Gym.start(routine_id);
      return "Workout started.";
    },
    set_targets({ targets }) {
      if (!App.data.gym.current) Gym.start(Gym.nextTemplate().id);
      const cur = App.data.gym.current;
      let used = 0;
      for (const t of targets || []) {
        const ex = cur.exercises.find((e) => e.name.toLowerCase() === String(t.exercise).toLowerCase());
        if (!ex) continue;
        ex.sets.forEach((s) => { if (!s.done) Object.assign(s, { w: Number(t.weight) || s.w, r: Number(t.reps) || s.r }); });
        used++;
      }
      App.save();
      return `Targets set for ${used} of ${(targets || []).length} exercises in ${cur.name}.`;
    },
    add_exercise({ name }) {
      if (!App.data.gym.current) throw new Error("No workout in progress");
      Gym.addExercise(String(name).slice(0, 40));
      return "Added.";
    },
    finish_workout() {
      const cur = App.data.gym.current;
      if (!cur) throw new Error("No workout in progress");
      if (!cur.exercises.some((e) => e.sets.some((s) => s.done))) throw new Error("No sets ticked yet");
      Gym.finish();
      return "Workout finished and XP given.";
    },
    log_rest_day() {
      if (Gym.todayStatus()) return "Today is already logged.";
      Gym.logRest();
      return "Rest day logged.";
    },
    edit_routine({ routine_id, exercises }) {
      const t = App.data.gym.templates.find((x) => x.id === routine_id);
      if (!t) throw new Error("No routine with that id");
      const list = (exercises || []).map((x) => String(x).trim().slice(0, 40)).filter(Boolean);
      if (!list.length) throw new Error("Empty list");
      t.exercises = list;
      App.save();
      return "Routine changed.";
    },
    take_supplement({ supp_id }) {
      if (!Supps.items.some((x) => x.id === supp_id)) throw new Error("No supplement with that id");
      if (Supps.isTaken(supp_id)) return "Already ticked.";
      const bonus = Supps.setTaken(supp_id, true);
      App.save();
      return `Ticked.${Supps.allTaken() ? " All supplements taken, quest done." : ""}${bonus ? ` All quests cleared, bonus +${Quests.BONUS_XP} XP!` : ""}`;
    },
    untake_supplement({ supp_id }) {
      if (!Supps.isTaken(supp_id)) return "It wasn't ticked.";
      Supps.setTaken(supp_id, false);
      App.save();
      return "Un-ticked.";
    },
    add_supplement({ name, when, amount, servings_left }) {
      if (!String(name || "").trim()) throw new Error("Needs a name");
      Supps.upsert(null, { name, slot: when, amount: amount || "", left: servings_left ?? null });
      App.save();
      return "Added.";
    },
    edit_supplement({ supp_id, name, when, amount }) {
      if (!Supps.items.some((x) => x.id === supp_id)) throw new Error("No supplement with that id");
      Supps.upsert(supp_id, { name, slot: when, amount });
      App.save();
      return "Changed.";
    },
    delete_supplement({ supp_id }) {
      if (!Supps.items.some((x) => x.id === supp_id)) throw new Error("No supplement with that id");
      Supps.remove(supp_id);
      App.save();
      return "Deleted.";
    },
    set_stock({ supp_id, servings_left }) {
      if (!Supps.items.some((x) => x.id === supp_id)) throw new Error("No supplement with that id");
      Supps.upsert(supp_id, { left: Number(servings_left) });
      App.save();
      return "Stock updated.";
    },
    add_book({ title, author, pages, status }) {
      if (!String(title || "").trim()) throw new Error("Needs a title");
      Library.upsert(null, { title, author: author || "", pages: pages ?? null, status: status === "reading" ? "reading" : "want" });
      App.save();
      return "Added.";
    },
    log_reading({ book_id, page, pages_read }) {
      const r = Library.logReading(book_id, { page, pagesRead: pages_read });
      App.save();
      return `Logged ${r.read} pages, +${r.xp} XP.`;
    },
    add_note({ book_id, text }) {
      Library.addNote(book_id, text);
      App.save();
      return "Note saved.";
    },
    finish_book({ book_id }) {
      if (!Library.book(book_id)) throw new Error("No book with that id");
      if (!Library.finish(book_id)) return "Already finished.";
      App.save();
      return `Finished, +${Library.FINISH_XP} XP.`;
    },
    edit_book({ book_id, title, author, pages, status }) {
      if (!Library.book(book_id)) throw new Error("No book with that id");
      Library.upsert(book_id, { title, author, pages, status });
      App.save();
      return "Changed.";
    },
    delete_book({ book_id }) {
      if (!Library.book(book_id)) throw new Error("No book with that id");
      Library.remove(book_id);
      App.save();
      return "Deleted.";
    },
    // Times come as "HH:MM" (24-hour); each means the most recent such moment.
    log_sleep({ asleep_at, woke_at }) {
      const t = (x) => { const v = Sleep.hhmm(x); if (isNaN(v.h) || v.h > 23 || v.m > 59) throw new Error("Use HH:MM, 24-hour"); return v; };
      if (!asleep_at && !woke_at) throw new Error("Give asleep_at or woke_at");
      const woke = woke_at ? Sleep.lastAt(t(woke_at)) : null;
      const asleep = asleep_at ? Sleep.lastAt(t(asleep_at), woke || Date.now()) : null;
      let n = Sleep.open();
      if (asleep && !n) n = Sleep.asleepNow(asleep);
      if (n && asleep) { n.asleep = asleep; Sleep.syncXp(n); }
      if (woke) { n = Sleep.awakeNow(woke); if (asleep && !n.asleep) { n.asleep = asleep; Sleep.syncXp(n); } }
      App.save();
      return `Logged. ${n.asleep ? `Asleep ${Sleep.clock(n.asleep)}${Sleep.onTarget(n) ? " (on time)" : " (late)"}` : ""}${n.woke ? `, woke ${Sleep.clock(n.woke)}` : ""}.`;
    },
    start_me_time({ episodes, minutes_per_episode }) {
      const m = Sleep.startMeTime(episodes, minutes_per_episode);
      App.save();
      return `Me time set: stop at ${Sleep.clock(m.stopAt)}.`;
    },
    set_bedtime({ time }) {
      const v = Sleep.hhmm(time);
      if (isNaN(v.h) || v.h > 23 || v.m > 59) throw new Error("Use HH:MM, 24-hour");
      Sleep.s.bedtime = `${v.h}:${String(v.m).padStart(2, "0")}`;
      App.save();
      return `Bedtime is now asleep by ${Sleep.clock(Sleep.bedtime())}.`;
    },
    set_meal_plan({ dishes }) {
      const p = Chef.setPlan(dishes);
      App.save();
      const l = Chef.list();
      return `Plan saved: ${p.dishes.length} dishes, shopping about ${Finance.money(Math.round(l.total))} of ${Finance.money(App.data.finance.food)} grocery money.`;
    },
    tick_shopping_item({ item }) {
      Chef.ensure();
      const x = Chef.list().buy.find((b) => b.item.toLowerCase().includes(String(item || "").toLowerCase()));
      if (!x) throw new Error("Not on this week's list");
      if (!App.data.chef.plan.got[x.key]) Chef.toggleGot(x.key);
      App.save();
      return `Ticked ${x.item}.`;
    },
    log_spend({ amount, what, category }) {
      if (Finance.CATS[category]?.fun && category !== "cash" && Number(amount) > App.data.finance.waitOver) {
        throw new Error(`Over $${App.data.finance.waitOver}: if he hasn't bought it yet, use sleep_on_it. If he already bought it, he can log it himself in Finance.`);
      }
      Finance.add({ amount, what, cat: category });
      App.save();
      return `Logged. Fun money left this week: ${Finance.money(Finance.funLeft())}.`;
    },
    sleep_on_it({ what, price }) {
      const w = Finance.wait(what, price);
      App.save();
      return `On the list (id ${w.id}). He can decide after ${Finance.readyText(w)}.`;
    },
    mark_bought({ wait_id }) {
      Finance.bought(wait_id);
      App.save();
      return `Logged as bought. Fun money left: ${Finance.money(Finance.funLeft())}.`;
    },
    let_it_go({ wait_id }) {
      Finance.letGo(wait_id);
      App.save();
      return `Let go, +${Finance.LET_GO_XP} XP.`;
    },
    delete_spend({ spend_id }) {
      if (!App.data.finance.entries.some((e) => e.id === spend_id)) throw new Error("No spend with that id");
      Finance.remove(spend_id);
      App.save();
      return "Deleted.";
    },
    save_cologne(input) {
      const { name, house, niche, description, notes, when_to_wear, seasons, verdict, verdict_why, price, similar, sources, list } = input;
      const c = Colognes.save(null, { name, house, niche, description, notes, when_to_wear, seasons, verdict, verdict_why, price, similar, sources, status: list });
      App.save();
      return `Saved card for ${c.name} (id ${c.id}).`;
    },
    move_cologne({ cologne_id, list }) {
      const c = Colognes.item(cologne_id);
      if (!c) throw new Error("No cologne with that id");
      if (!Colognes.STATUS[list]) throw new Error("List must be shelf, wish or seen");
      c.status = list;
      App.save();
      return `Moved to ${Colognes.STATUS[list]}.`;
    },
    delete_cologne({ cologne_id }) {
      if (!Colognes.item(cologne_id)) throw new Error("No cologne with that id");
      Colognes.remove(cologne_id);
      App.save();
      return "Deleted.";
    },
    set_weekly_goals({ goals }) {
      const n = Ascension.setGoals(goals);
      App.save();
      return `${n} goals set for ${Ascension.councilWeek() === Game.weekDays()[0] ? "this week" : "next week"}.`;
    },
    tick_weekly_goal({ index }) {
      Ascension.setGoal(Number(index), true);
      App.save();
      return `Ticked, +${Ascension.GOAL_XP} XP.`;
    },
    add_epic({ title, phase, steps }) {
      if (!String(title || "").trim()) throw new Error("Needs a title");
      Ascension.upsert(null, { title, phase, milestones: steps || [] });
      App.save();
      return "Epic quest added.";
    },
    tick_epic_step({ epic_id, step }) {
      if (!Ascension.epic(epic_id)) throw new Error("No epic quest with that id");
      const r = Ascension.setMilestone(epic_id, Number(step), true);
      App.save();
      return r === "epic" ? `Step done, and the whole epic quest is complete! +${Ascension.EPIC_XP} XP.` : `Step done, +${Ascension.MILESTONE_XP} XP.`;
    },
    delete_epic({ epic_id }) {
      if (!Ascension.epic(epic_id)) throw new Error("No epic quest with that id");
      Ascension.e.quests = Ascension.e.quests.filter((q) => q.id !== epic_id);
      App.save();
      return "Deleted.";
    },
    add_reward({ name, price }) {
      if (!String(name || "").trim()) throw new Error("Needs a name");
      Shop.upsert(null, { name, price });
      App.save();
      return "Reward added to the shop.";
    },
    buy_reward({ reward_id }) {
      const r = Shop.buy(reward_id);
      App.save();
      return `Bought "${r.name}". ${Shop.balance()} shells left.`;
    },
    // To-dos (idea 17). Kran keeps them; deleting asks me first.
    add_todo({ text, day }) {
      const x = Todos.add(text, day || null);
      App.save();
      return `Added (id ${x.id})${x.due ? ` for ${DayPlan.when(x.due)}` : ""}.`;
    },
    tick_todo({ todo_id }) {
      if (!Todos.setDone(todo_id, true)) return "Already done.";
      App.save();
      App.toast(`+${Todos.XP} XP`);
      return `Done, +${Todos.XP} XP.`;
    },
    move_todo({ todo_id, day }) {
      Todos.move(todo_id, day || null);
      App.save();
      return "Moved.";
    },
    delete_todo({ todo_id }) {
      if (!Todos.item(todo_id)) throw new Error("No to-do with that id");
      Todos.remove(todo_id);
      App.save();
      return "Dropped.";
    },
    // Ugo rearranges a day on his own (idea 15). Undo is on the day view.
    plan_day({ day, event, why, bedtime, blocks }) {
      const p = DayPlan.save({ day, event, why, bedtime, blocks });
      App.save();
      App.toast(`${this.name("chief")} rearranged your day`);
      return `Saved. ${DayPlan.when(p.day)}: ${p.blocks.length} steps${p.bedtime ? `, asleep by ${DayPlan.clock(p.bedtime)} that day` : ", usual bedtime"}. Daniel sees it on his home screen and can undo it.`;
    },
    // The Chief gives an order: the member runs with its own fresh conversation,
    // and its actions show up in the Chief's chat.
    async ask_agent({ agent, task }, show) {
      if (!this.AGENTS[agent] || agent === "chief") throw new Error("Unknown tribe member");
      show({ kind: "order", agent, text: task });
      const api = [{ role: "user", content: [this.dataBlock(), { type: "text", text: `Order from Chief ${this.name("chief")}: ${task}` }] }];
      const report = await this.run(agent, api, show);
      return report || "Done.";
    },
  },

  // ---------- Chat ----------

  async send(agent, text) {
    text = text.trim();
    if (!text || this.busy[agent]) return;
    const chat = this.chat(agent);
    chat.view.push({ kind: "user", text });
    chat.api.push({ role: "user", content: [this.dataBlock(), { type: "text", text }] });
    this.busy[agent] = true;
    this.refresh(agent);
    Village.thinking(agent, true);

    const show = (item) => {
      chat.view.push(item);
      this.refresh(agent);
      Village.react({ agent, ...item }); // the cavemen act it out in the village
    };
    try {
      await this.run(agent, chat.api, show);
    } catch (err) {
      // Start the conversation over, so a half-finished one can't break the next message.
      chat.api = [];
      show({ kind: "error", text: navigator.onLine ? `Error: ${err.message}` : "You're offline. The tribe needs internet." });
    }
    this.busy[agent] = false;
    this.refresh(agent);
    Village.thinking(agent, false);
  },

  answer(agent, index, ok) {
    const item = this.chat(agent).view[index];
    if (!item || item.answered) return;
    item.answered = ok ? "allowed" : "denied";
    this.refresh(agent);
    item.resolve(ok);
  },

  // ---------- Drawing ----------

  // Put an agent's chat card into an empty box on a screen.
  mount(agent, el) {
    if (!el) return;
    el.dataset.agent = agent;
    el.classList.add("tribe-box");
    if (!this.enabled()) {
      el.innerHTML = agent === "chief" || el.id === "tribe-chief" ? this.setupHtml() : "";
      return;
    }
    el.innerHTML = this.chatHtml(agent);
    if (!el.dataset.wired) this.wire(el);
    const log = el.querySelector(".coach-log");
    if (log) log.scrollTop = log.scrollHeight;
  },

  refresh(agent) {
    document.querySelectorAll(`.tribe-box[data-agent="${agent}"]`).forEach((el) => this.mount(agent, el));
  },

  // After an agent changes something, redraw whatever screen is showing.
  refreshScreens() {
    const showing = (id) => !document.getElementById("view-" + id).classList.contains("hidden");
    if (showing("quests")) Quests.render();
    else if (showing("gym")) Gym.render();
    else if (showing("supps")) Supps.render();
    else if (showing("library")) Library.render();
    else if (showing("sleep")) Sleep.render();
    else if (showing("finance")) Finance.render();
    else if (showing("chef")) Chef.render();
    else if (showing("colognes")) Colognes.render();
    else if (showing("ascension")) Ascension.render();
    else if (showing("shop")) Shop.render();
    else if (showing("tribe")) this.renderStats();
    else if (showing("home")) App.renderHome();
  },

  head(agent, size = 40) {
    return `<span class="caveman" style="--c:${this.AGENTS[agent].color};width:${size}px;height:${size}px">${this.FACES[agent]}</span>`;
  },

  chatHtml(agent) {
    const chat = this.chat(agent);
    const items = chat.view.map((m, i) => {
      if (m.kind === "user") return `<div class="msg user">${esc(m.text)}</div>`;
      if (m.kind === "agent") return `<div class="msg assistant">${m.agent !== agent ? `<b class="who" style="color:${this.AGENTS[m.agent].color}">${esc(this.name(m.agent))}:</b> ` : ""}${esc(m.text)}</div>`;
      if (m.kind === "order") return `<div class="msg order">${this.head(m.agent, 22)}<span>Order to <b>${esc(this.name(m.agent))}</b>: ${esc(m.text)}</span></div>`;
      if (m.kind === "action") return `<div class="msg action${m.denied ? " denied" : ""}">${this.head(m.agent, 22)}<span>${esc(m.text)}</span></div>`;
      if (m.kind === "ask") {
        const btns = m.answered
          ? `<span class="dim small">${m.answered === "allowed" ? "Allowed" : "Denied"}</span>`
          : `<button class="chip" data-act="deny" data-i="${i}">Deny</button><button class="chip allow" data-act="allow" data-i="${i}">Allow</button>`;
        return `<div class="msg ask">${this.head(m.agent, 22)}<span><b>${esc(this.name(m.agent))}</b> wants to: ${esc(m.text)}</span><div class="ask-btns">${btns}</div></div>`;
      }
      if (m.kind === "note") return `<div class="msg note dim small">${esc(m.text)}</div>`;
      return `<div class="msg assistant error">${esc(m.text)}</div>`;
    }).join("");

    const typing = this.busy[agent] ? `<div class="msg assistant typing"><i></i><i></i><i></i></div>` : "";
    const chips = chat.view.length ? "" : `<div class="coach-chips">${this.PROMPTS[agent].map((p) => `<button class="chip" data-act="prompt">${p}</button>`).join("")}</div>`;
    return `
      <section class="panel coach" style="--c:${this.AGENTS[agent].color}">
        <div class="coach-head">${this.head(agent, 34)}
          <div><b>${esc(this.name(agent))}</b><div class="label" style="color:var(--c)">${this.AGENTS[agent].role}</div></div>
          ${chat.view.length ? `<button class="link-btn coach-clear" data-act="clear">New chat</button>` : ""}</div>
        ${items || typing ? `<div class="coach-log">${items}${typing}</div>` : ""}
        ${chips}
        <form class="coach-form">
          <input name="q" placeholder="Talk to ${esc(this.name(agent))}…" autocomplete="off" maxlength="500" ${this.busy[agent] ? "disabled" : ""}>
          <button class="btn" ${this.busy[agent] ? "disabled" : ""}>Send</button>
        </form>
      </section>`;
  },

  setupHtml() {
    return `<section class="panel coach"><b>The tribe is asleep.</b>
      <p class="small dim">Connect the tribe's server in <b>Settings &amp; backup</b> (bottom of the home screen) to wake them up.</p></section>`;
  },

  wire(el) {
    el.dataset.wired = "1";
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act]");
      if (!b || !el.contains(b)) return;
      ev.stopPropagation(); // keep the Gym screen's own click handler out of it
      const agent = el.dataset.agent;
      const act = b.dataset.act;
      if (act === "prompt") this.send(agent, b.textContent);
      if (act === "allow" || act === "deny") this.answer(agent, Number(b.dataset.i), act === "allow");
      if (act === "clear" && !this.busy[agent]) { this.chats[agent] = null; this.refresh(agent); }
    });
    el.addEventListener("submit", (ev) => {
      ev.preventDefault();
      this.send(el.dataset.agent, ev.target.q.value);
    });
  },

  // ---------- The Tribe screen (home tile) ----------

  render() {
    Village.render(document.getElementById("tribe-camp"));
    this.renderStats(true);
    Sky.render();
    document.getElementById("tribe-wall").innerHTML = Game.wallHtml();
    Artifacts.render();
    this.mount(this.selected, document.getElementById("tribe-chief"));
  },

  // Pick who to talk to on the Tribe screen.
  select(agent) {
    this.selected = agent;
    document.querySelectorAll("#tribe-camp .villager").forEach((v) => v.classList.toggle("selected", v.dataset.agent === agent));
    this.renderStats();
    this.mount(agent, document.getElementById("tribe-chief"));
  },

  // The card under the village: the picked caveman's rank, status and links.
  renderStats(animate = false) {
    const a = this.selected;
    const r = this.rank(a);
    const pct = r.next ? Math.min(100, (r.xp / r.next) * 100) : 100;
    const mod = this.AGENTS[a].module;
    const where = mod ? MODULES.find((m) => m.id === mod) : null;
    document.getElementById("tribe-members").innerHTML = `
      <div class="member panel${animate ? " anim" : ""}" style="--c:${this.AGENTS[a].color};--i:0">
        <div class="member-main">
          ${this.head(a, 54)}
          <span class="member-text">
            <b>${esc(this.name(a))}</b> <span class="label" style="color:var(--c)">${this.AGENTS[a].role}</span>
            <span class="small dim">${esc(Expeditions.statusText(a) || this.status(a))}</span>
            <span class="rank mono">${r.name} rank · ${r.xp} XP</span>
            <span class="bar thin"><i style="width:${pct}%;background:var(--c)"></i></span>
            <span class="member-links">
              ${where ? `<button class="link-btn member-go" data-go-agent="${a}">Open ${esc(where.name)} ›</button>` : ""}
              ${a !== "chief" && !Expeditions.trip(a) ? `<button class="link-btn member-go" data-exp="${a}">Send on expedition ›</button>` : ""}
            </span>
          </span>
        </div>
        <button class="q-edit" data-rename="${a}" aria-label="Rename">✎</button>
      </div>`;
  },

  // ---------- The decision room (home screen) ----------
  // When I'm stuck ("gym or clean my room?", "should I buy this?"), Ugo checks
  // my sleep, money left and next workout, then gives one answer, one reason.

  decideHtml() {
    if (!this.enabled()) return "";
    return `<section class="panel decide" style="--c:${this.AGENTS.chief.color}">
      <span class="label" style="color:var(--c)">Stuck on a choice?</span>
      <form class="decide-form" data-decide-form>
        <input name="q" maxlength="200" placeholder="Should I buy the $80 headphones?" aria-label="Ask Ugo to decide">
        <button class="btn" type="submit">Decide</button>
      </form>
      <div class="sl-row wrap"><button class="chip" data-decide="Gym or clean my room tonight?">Gym or clean my room?</button>
      <button class="chip" data-decide="Should I eat out tonight or eat my packed box?">Eat out or my box?</button></div>
    </section>`;
  },

  decide(text) {
    text = String(text || "").trim();
    if (!text) return;
    this.selected = "chief";
    App.go("tribe");
    this.send("chief", `Decision room: ${text}`);
  },

  // ---------- Ugo's nightly briefing (home screen) ----------

  briefingHtml() {
    if (!this.enabled()) return "";
    const b = App.data.game.briefing;
    const today = b && b.day === Day.key();
    if (today && b.hidden) return "";
    if (!today && !this.briefLoading) return "";
    const text = today ? `<p>${esc(b.text)}</p>` : `<p class="dim">${esc(this.name("chief"))} is thinking about your night…</p>`;
    return `
      <div class="brief panel" style="--c:${this.AGENTS.chief.color}">
        ${this.head("chief", 44)}
        <div class="brief-text">
          <span class="label" style="color:var(--c)">${esc(this.name("chief"))}'s briefing</span>
          ${text}
          ${today ? `<button class="link-btn brief-go" data-go="tribe">Talk to ${esc(this.name("chief"))} ›</button>` : ""}
        </div>
        ${today ? `<button class="brief-x" data-act="brief-close" aria-label="Hide">✕</button>` : ""}
      </div>`;
  },

  // Fetch tonight's briefing once per day. On Mondays it starts with last week's recap.
  async briefing() {
    const key = Day.key();
    const b = App.data.game.briefing;
    if (!this.enabled() || this.briefLoading || (b && b.day === key) || this.briefFailed === key) return;
    this.briefLoading = true;
    this.redrawHomeExtra();
    const monday = Game.weekDays(key)[0] === key;
    // 3 short lines, each built on my real data (my ask, Dec 2026).
    const ask = "Nightly briefing: Daniel just opened the app. Write exactly 3 short lines, one per line, no greeting, no sign-off, each under 20 words and built on his real data (aboutDaniel and the rest):\n" +
      "1. Sleep: his bedtime tonight (asleep by 1 PM at the latest, 11 AM to noon is a good day) and how many episodes of me time fit before it.\n" +
      "2. Gym: what's next (gym.nextRoutine) and where he is on his 4 gym days this week; lighter if he slept badly or his night journal energy is low; legs is the easy day.\n" +
      "3. Money or food: one specific move tonight, with a real number: the box to pack (chef.tonight), or his fun money left (money.funMoneyLeftThisWeek), or a sleep-on-it item ready to decide. Coffee at home, no gas-station croissant and energy drink.\n" +
      (Todos.tonight().length ? `A to-do is due tonight (todos.open): end line 3 with the one that matters most, e.g. "Then: ${Todos.tonight()[0].text}."\n` : "") +
      "If a line could be sent to anyone, rewrite it." +
      (monday ? " It's a new week: begin line 2 or 3 with a few words on last week (lastWeek data)." : "") +
      this.whyAsk();
    try {
      const res = await this.call("chief", [{ role: "user", content: ask }], true);
      const text = (res.content || []).filter((x) => x.type === "text").map((x) => x.text).join("\n").trim();
      if (text) App.data.game.briefing = { day: key, text };
      Storage.save(App.data);
    } catch {
      this.briefFailed = key; // try again next time the app opens
    }
    this.briefLoading = false;
    this.redrawHomeExtra();
  },

  // Tie the briefing to my vision stone. When I'm slipping (streak broken, or
  // low energy in the night journal), Ugo reminds me of my own why, in my words.
  whyAsk() {
    if (Vision.isEmpty()) return "";
    const recent = Game.journal(3).map((j) => j.energy);
    const lowEnergy = recent.length >= 2 && recent.reduce((a, b) => a + b, 0) / recent.length <= 2;
    const hadStreak = Boolean(App.data.log[Day.previous(Day.previous(Day.key()))]?.bonus);
    const broken = App.streak() === 0 && hadStreak;
    if (!(lowEnergy || broken)) return "";
    return ` He's been slipping (${[broken && "streak just broke", lowEnergy && "low energy in his night journal"].filter(Boolean).join(", ")}): end one line with a few of his own words from his vision stone (visionStone data).`;
  },

  redrawHomeExtra() {
    if (document.getElementById("view-home").classList.contains("hidden")) return;
    document.getElementById("home-extra").innerHTML = this.briefingHtml() + Report.homeHtml() + DayPlan.homeHtml() + Sleep.homeHtml() + this.decideHtml() + Finance.homeHtml() + Game.homeHtml();
  },

  initScreen() {
    document.getElementById("tribe-wall").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-badge]");
      if (b) Game.badgeInfo(b.dataset.badge);
    });
    document.getElementById("tribe-camp").addEventListener("click", (ev) => {
      const v = ev.target.closest(".villager");
      if (v) this.select(v.dataset.agent);
      else if (ev.target.closest("[data-act=vision]")) Vision.open();
      else if (ev.target.closest("[data-act=paintings]")) App.toast(Village.paintingsText());
      else if (ev.target.closest("[data-act=market]")) App.go("shop");
    });
    document.getElementById("tribe-members").addEventListener("click", (ev) => {
      const go = ev.target.closest("[data-go-agent]");
      const ren = ev.target.closest("[data-rename]");
      const exp = ev.target.closest("[data-exp]");
      if (exp) return Expeditions.open(exp.dataset.exp);
      if (ren) {
        const a = ren.dataset.rename;
        Gym.openText(`Rename your ${this.AGENTS[a].role}`, this.name(a), false, (t) => {
          t = t.trim().slice(0, 20);
          if (!t) return;
          App.data.tribe.names[a] = t;
          App.save();
          this.render();
        });
      } else if (go) {
        App.go(this.AGENTS[go.dataset.goAgent].module);
      }
    });
  },

  // ---------- Settings (in the Settings & backup sheet) ----------

  initSettings() {
    const url = document.getElementById("c-url");
    const pass = document.getElementById("c-pass");
    url.value = App.data.coach.url;
    pass.value = App.data.coach.passcode;
    document.getElementById("c-save").onclick = () => {
      App.data.coach = { url: url.value.trim(), passcode: pass.value.trim() };
      App.save();
      App.toast(this.enabled() ? "Tribe connected" : "Tribe turned off");
      App.closeSheet("backup");
    };
  },

  // ---------- The caveman faces (original drawings, simple SVG) ----------

  FACES: {
    // Chief: old and wise. White wild hair, long beard, bone in the hair, fur collar.
    chief: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M8 62c2-10 10-16 24-16s22 6 24 16z" fill="#7a5a3a"/>
      <path d="M10 60c4-3 6-1 9-4 3 3 5 0 8 3 3-3 6 0 9-3 3 3 6 0 9 3 3-3 5-1 9 1" stroke="#5a3f27" stroke-width="2" fill="none"/>
      <path d="M13 26c-3-10 4-20 19-20s22 10 19 20c3 4 2 9-2 10H15c-4-1-5-6-2-10z" fill="#e9e4da"/>
      <ellipse cx="32" cy="31" rx="13" ry="14" fill="#c98a5a"/>
      <path d="M19 24c4-3 9-3 12-1M33 23c3-2 8-2 12 1" stroke="#f3efe7" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="26.5" cy="29" r="1.8" fill="#1b130c"/><circle cx="37.5" cy="29" r="1.8" fill="#1b130c"/>
      <path d="M30 31c0 3 4 3 4 0" stroke="#a46a40" stroke-width="2" fill="none"/>
      <path d="M19 35c0 12 6 22 13 22s13-10 13-22c-3 3-6 4-13 4s-10-1-13-4z" fill="#f3efe7"/>
      <path d="M27 38c3 2 7 2 10 0" stroke="#c9c2b5" stroke-width="2" fill="none"/>
      <g transform="rotate(-25 46 12)"><rect x="38" y="10" width="16" height="4" rx="2" fill="#f7f1e3"/><circle cx="38" cy="10.5" r="2.6" fill="#f7f1e3"/><circle cx="38" cy="13.5" r="2.6" fill="#f7f1e3"/><circle cx="54" cy="10.5" r="2.6" fill="#f7f1e3"/><circle cx="54" cy="13.5" r="2.6" fill="#f7f1e3"/></g>
      <circle cx="32" cy="9" r="2.4" fill="var(--c)"/></svg>`,
    // Quest keeper: sharp-eyed, dark hair in a topknot held by a stick, teal face paint.
    quests: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M10 62c2-9 10-14 22-14s20 5 22 14z" fill="#3b4a3f"/>
      <path d="M14 56l4 6M22 52l2 10M42 52l-2 10M50 56l-4 6" stroke="#2a352d" stroke-width="2"/>
      <ellipse cx="32" cy="32" rx="14" ry="16" fill="#b9784c"/>
      <path d="M17 30c-1-11 6-18 15-18s16 7 15 18c-3-6-8-9-15-9s-12 3-15 9z" fill="#2a1d14"/>
      <ellipse cx="32" cy="9" rx="6" ry="5" fill="#2a1d14"/>
      <path d="M22 4l20 9" stroke="#d8b98a" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M21 26l9 2M34 28l9-2" stroke="#2a1d14" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="26" cy="31" r="1.9" fill="#120c07"/><circle cx="38" cy="31" r="1.9" fill="#120c07"/>
      <path d="M19 35h6M19 38h5M39 35h6M40 38h5" stroke="var(--c)" stroke-width="2" stroke-linecap="round"/>
      <path d="M31 33l-1 5h3" stroke="#93582f" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M27 43c3 2 7 2 10 0" stroke="#6b3b1d" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M30 54l2 4 2-4" fill="var(--c)"/></svg>`,
    // Gym brute: huge jaw, one big eyebrow, spiky hair, stubble, tusk necklace.
    gym: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M4 62c2-10 12-16 28-16s26 6 28 16z" fill="#8a5a3c"/>
      <path d="M18 50c4 5 9 7 14 7s10-2 14-7" stroke="#f2ead8" stroke-width="2" fill="none"/>
      <path d="M24 53l-2 6 4-4zM40 53l2 6-4-4zM32 57l-2 5h4z" fill="#f2ead8"/>
      <path d="M17 30c0-11 6-18 15-18s15 7 15 18v6c0 9-7 14-15 14s-15-5-15-14z" fill="#a86a43"/>
      <path d="M16 26l2-12 5 6 3-10 5 8 4-9 3 9 5-7 2 9 4-3-1 9c-5-5-10-7-16-7s-11 2-16 7z" fill="#24170f"/>
      <path d="M19 27c4-3 9-3 13-1 4-2 9-2 13 1-2 2-5 1-8 1-2 0-3 1-5 1s-3-1-5-1c-3 0-6 1-8-1z" fill="#24170f"/>
      <circle cx="26" cy="31" r="1.9" fill="#120c07"/><circle cx="38" cy="31" r="1.9" fill="#120c07"/>
      <path d="M29 33c-1 3 0 5 3 5s4-2 3-5" fill="#8e5532"/>
      <path d="M22 40c0 6 4 9 10 9s10-3 10-9" fill="#8e5532" opacity="0.5"/>
      <path d="M25 42c3 3 11 3 14 0" stroke="#3a1f10" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <circle cx="47" cy="38" r="3" fill="var(--c)" opacity="0.35"/></svg>`,
    // Medicine man: small and quick, messy red hair with a leaf crown,
    // berry-dye dots on the cheeks, herb pouch strap.
    supps: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M12 62c2-9 9-13 20-13s18 4 20 13z" fill="#4f6b3a"/>
      <path d="M20 50l22 12" stroke="#8a6a48" stroke-width="3"/>
      <path d="M14 54l5 2-3 4zM48 54l-5 2 3 4z" fill="#3d5530"/>
      <ellipse cx="32" cy="33" rx="13" ry="15" fill="#c48a5e"/>
      <path d="M17 31c-3-12 4-20 15-20s18 8 15 20c-1-5-3-7-5-8 0 3-2 4-3 4 0-3-2-5-4-6-1 3-3 4-5 4 0-2-1-4-3-4-2 2-4 3-6 3-1 2-3 4-4 7z" fill="#a4472a"/>
      <path d="M14 22c5-3 9-1 12-6 2 4 6 4 9 0 3 4 7 4 9 0 3 4 6 4 8 6" stroke="var(--c)" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M22 16l-3-5 6 2zM42 16l3-5-6 2zM32 12l0-6 3 5z" fill="var(--c)"/>
      <circle cx="26.5" cy="32" r="2.1" fill="#120c07"/><circle cx="37.5" cy="32" r="2.1" fill="#120c07"/>
      <circle cx="27.2" cy="31.3" r="0.7" fill="#fff"/><circle cx="38.2" cy="31.3" r="0.7" fill="#fff"/>
      <circle cx="21" cy="38" r="1.6" fill="#b07ae0"/><circle cx="24" cy="40" r="1.3" fill="#b07ae0"/><circle cx="43" cy="38" r="1.6" fill="#b07ae0"/><circle cx="40" cy="40" r="1.3" fill="#b07ae0"/>
      <path d="M31 34l-1 4h3" stroke="#94603b" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M27 42c2 3 8 3 10 0" stroke="#6b3b1d" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
    // Sleep keeper: a sleepy old caveman with droopy eyes, a floppy fur
    // nightcap with a glowing moon-stone tassel, and a short grey beard.
    sleep: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M10 62c2-9 10-13 22-13s20 4 22 13z" fill="#3e4a5e"/>
      <path d="M12 58c4-2 6 0 9-3 3 3 6 0 9-2 3 2 6 0 9 2 3-2 6 0 9 3" stroke="#2c3546" stroke-width="2" fill="none"/>
      <ellipse cx="32" cy="34" rx="14" ry="15" fill="#c08a60"/>
      <path d="M17 30C15 16 24 9 34 10c9 1 15 7 14 17-5-5-11-7-17-7-6 0-10 4-14 10z" fill="#55607a"/>
      <path d="M44 16c6 2 10 8 11 16" stroke="#55607a" stroke-width="6" fill="none" stroke-linecap="round"/>
      <circle cx="55" cy="35" r="3.6" fill="var(--c)"/>
      <path d="M17 28c4-3 10-4 15-4s11 1 15 4" stroke="#e6e0d2" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path d="M22 33c2 2 6 2 8 0M34 33c2 2 6 2 8 0" stroke="#120c07" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M23 37c2 1 5 1 7 0M35 37c2 1 5 1 7 0" stroke="#9c6a45" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <path d="M31 36l-1 4h3" stroke="#94603b" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M20 41c1 9 6 13 12 13s11-4 12-13c-3 2-7 3-12 3s-9-1-12-3z" fill="#bdb7ad"/>
      <ellipse cx="32" cy="45" rx="2.6" ry="3" fill="#4a2a18"/></svg>`,
    // Money keeper: a stocky, careful caveman with a short dark beard, one eye
    // squinting (he's counting), a headband with a flat round pebble, and a
    // necklace of counting pebbles.
    finance: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M9 62c2-10 10-14 23-14s21 4 23 14z" fill="#5b5a3a"/>
      <ellipse cx="32" cy="33" rx="15" ry="15" fill="#b37a4e"/>
      <path d="M17 29c-2-11 5-18 15-18s17 7 15 18c-2-4-4-6-7-6l-2-4-2 4-4-5-3 5-3-4-2 4c-3 0-5 2-7 6z" fill="#2e2117"/>
      <path d="M17 25c10-3 20-3 30 0" stroke="#7a5a3a" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <ellipse cx="32" cy="23.5" rx="3.6" ry="2.6" fill="var(--c)"/>
      <path d="M23 31h6" stroke="#120c07" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="38" cy="31.5" r="2.2" fill="#120c07"/><circle cx="38.7" cy="30.8" r="0.7" fill="#fff"/>
      <path d="M22 28l6 1M35 27.5l6-1" stroke="#2e2117" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M31 33l-1 4h3" stroke="#8a5a36" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M19 38c1 8 6 12 13 12s12-4 13-12c-3 3-7 4-13 4s-10-1-13-4z" fill="#2e2117"/>
      <path d="M28 42c2 1.5 6 1.5 8 0" stroke="#b37a4e" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M17 51q15 9 30 0" stroke="#6b4a2c" stroke-width="1.2" fill="none"/>
      <circle cx="20" cy="53" r="2" fill="#a9a39a"/><circle cx="25" cy="55.6" r="2" fill="var(--c)"/><circle cx="32" cy="56.6" r="2.2" fill="#a9a39a"/><circle cx="39" cy="55.6" r="2" fill="var(--c)"/><circle cx="44" cy="53" r="2" fill="#a9a39a"/></svg>`,
    // Fire cook: round, cheerful, cheeks red from the fire, a knotted cloth
    // tied over his head, a wooden spoon tucked behind one ear.
    chef: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M8 62c2-10 11-14 24-14s22 4 24 14z" fill="#8a4f34"/>
      <path d="M22 50h20l-2 12H24z" fill="#efe3cc" opacity="0.9"/>
      <ellipse cx="32" cy="34" rx="16" ry="15" fill="#c98a5a"/>
      <path d="M15 28c0-10 7-16 17-16s17 6 17 16c-4-3-10-5-17-5s-13 2-17 5z" fill="var(--c)"/>
      <path d="M46 22c4-2 7 0 7 3-3 0-5 1-6 3z" fill="var(--c)"/>
      <path d="M12 30l9-14" stroke="#9a6a3c" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="11" cy="31.5" rx="2.6" ry="3.4" fill="#9a6a3c"/>
      <path d="M23 32c1.5-2 4.5-2 6 0M35 32c1.5-2 4.5-2 6 0" stroke="#120c07" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <circle cx="22" cy="38" r="3" fill="#e0604f" opacity="0.45"/><circle cx="42" cy="38" r="3" fill="#e0604f" opacity="0.45"/>
      <path d="M31 34l-1 4h3" stroke="#94603b" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M24 42c4 5 12 5 16 0" stroke="#6b3b1d" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M22 41c3-2 6-2 10 0 4-2 7-2 10 0" stroke="#3a2718" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`,
    // Scent tracker: lean, with a big hooked nose for sniffing the wind, a dark
    // topknot with a pink flower in it, half-closed eyes (smelling), shell earring.
    scent: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M12 62c2-9 10-14 20-14s18 5 20 14z" fill="#6a3f5a"/>
      <path d="M22 50c3 4 7 5 10 5s7-1 10-5" stroke="#4f2e43" stroke-width="2" fill="none"/>
      <ellipse cx="32" cy="33" rx="12.5" ry="15" fill="#c08a5f"/>
      <path d="M19 30c0-11 6-17 13-17s13 6 13 17c-3-6-7-9-13-9s-10 3-13 9z" fill="#2e1f1a"/>
      <ellipse cx="32" cy="11" rx="6" ry="5" fill="#2e1f1a"/>
      <circle cx="38" cy="8" r="3.4" fill="var(--c)"/><circle cx="38" cy="8" r="1.3" fill="#ffe08a"/>
      <path d="M22.5 31.5q3.5 -2.5 7 0M34.5 31.5q3.5 -2.5 7 0" stroke="#120c07" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M32 31c-1 5-4 8-3 11 1 2 5 2 6 0" fill="#b07a50" stroke="#8e5a35" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M27 45c3 2 7 2 10 0" stroke="#6b3b1d" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M19.5 36c-1.5 3 0 5 1.5 6" stroke="#f2ead8" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M44 24c3-1 5 0 6 2M45 21c3-2 6-1 7 1" stroke="var(--c)" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.7"/></svg>`,
    // Lore keeper: tall and calm, long dark hair tied back, round bone glasses,
    // a bark scroll tucked behind one ear.
    library: `<svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M11 62c2-9 10-14 21-14s19 5 21 14z" fill="#4a3f5e"/>
      <path d="M24 49l8 8 8-8" stroke="#3a3149" stroke-width="2" fill="none"/>
      <path d="M15 34c-2-14 5-23 17-23s19 9 17 23c2 8 0 16-4 18-1-10-2-16-4-19z" fill="#2b2233"/>
      <ellipse cx="32" cy="33" rx="12.5" ry="15" fill="#b98258"/>
      <path d="M19 28c2-9 7-13 13-13s11 4 13 13c-4-5-8-7-13-7s-9 2-13 7z" fill="#2b2233"/>
      <circle cx="26.5" cy="32" r="4.6" fill="none" stroke="#f2ead8" stroke-width="1.8"/>
      <circle cx="37.5" cy="32" r="4.6" fill="none" stroke="#f2ead8" stroke-width="1.8"/>
      <path d="M31.1 32h1.8" stroke="#f2ead8" stroke-width="1.6"/>
      <circle cx="26.5" cy="32" r="1.6" fill="#120c07"/><circle cx="37.5" cy="32" r="1.6" fill="#120c07"/>
      <path d="M31 36l-1 4h3" stroke="#8e5a35" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M28 43c2 1.5 6 1.5 8 0" stroke="#6b3b1d" stroke-width="2" fill="none" stroke-linecap="round"/>
      <g transform="rotate(-20 48 22)"><rect x="44" y="12" width="8" height="18" rx="2" fill="#d8c39a"/><path d="M46 16h4M46 20h4M46 24h3" stroke="var(--c)" stroke-width="1.2"/></g></svg>`,
  },
};
