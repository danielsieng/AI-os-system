// storage.js
// ALL saving and loading happens in this file. It uses localStorage, a small
// storage box built into the browser on this device. Sync between my phone
// and Mac (through my Cloudflare server) also lives here, at the bottom.

const Storage = {
  KEY: "aios-data",
  VERSION: 17,

  // What a brand-new app starts with.
  fresh() {
    return this.upgrade({
      version: 1,
      quests: [
        { id: "q1", title: "Take a shower after I wake up", stat: "body", xp: 10 },
        { id: "q2", title: "Get to work on time", stat: "mind", xp: 20 },
        { id: "q3", title: "Take my supplements", stat: "body", xp: 10 },
        { id: "q4", title: "Do skincare before bed", stat: "body", xp: 10 },
      ],
      // One entry per day, e.g.
      // "2026-12-13": { done: { q1: { xp: 10, stat: "body" } }, bonus: 25, gym: [{ id, xp }], rest: true }
      // We remember how much XP each completion gave, so editing a quest's XP
      // later never changes past results.
      log: {},
    });
  },

  // What the tribe knows about me. Editable in Settings & backup, so I can
  // change it any time. Every caveman reads it (Tribe.context()).
  STARTER_PROFILE: `I own a donut shop and work nights: in about 9 PM (sometimes 10 PM on Sunday), out about 8:30 to 9 AM, seven nights a week. My hours are mostly fixed. When they slip, it's my habits, not the shop.
Sleep is my root problem. Good day: asleep by 11 AM to noon. Bad day: asleep at 4 or 5 PM, wake at 9 or 10 PM, late for work. Target: asleep by 1 PM at the latest.
What breaks my sleep: binge-watching shows or YouTube on my iPad after work, because I feel I don't get enough me time. A show hooks me; it isn't about a rough shift. I ignore reminders mid-binge, so help has to come before I press play ("how many episodes today?"). Bedtime stays fixed; me time is whatever fits before it.
Gym: goal is strong and shredded. About 4 gym days a week, after my shift, moderate so I can still sleep. Push / pull / legs in order. I skip legs because I don't see them as important, so legs is the easy day (leg press, a few machines, in and out).
Food: honestly bad. One real meal a day (like chicken breast, rice, potato), the rest is snacks and pastries. Low on protein. Gas-station coffee always comes with croissants and an energy drink. Plan: coffee at home, straight to work, and pack a second real meal at the same time. I like Asian food and eat anything.
Money (personal only, the shop is separate): I don't track and want to spend less. Most goes on food, then random stuff. No bank connection. Fun money cap: $100 a week (eating out and random stuff, not bills or groceries). Anything over $50: wait a day.
Decisions I get stuck on: cleaning my room vs. the gym, and buying this or that. Give me one straight answer with one reason, not a pros-and-cons list.
YouTube (later): anime character breakdowns (who they are and the main takeaway). First pick: Ashito Aoi from Ao Ashi.
How to talk to me: short and specific. Every line uses my real data. If a message could have been sent to anyone, it's slop.`,

  // Legs is my easy day (I skip legs when it's hard).
  EASY_LEGS: ["Leg Press", "Leg Extension", "Leg Curl", "Calf Raise"],
  OLD_LEGS: ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raise"],

  // Starter gym routines (push / pull / legs). Editable in the app.
  starterGym() {
    return {
      templates: [
        { id: "push", name: "Push", exercises: ["Bench Press", "Overhead Press", "Incline Dumbbell Press", "Lateral Raise", "Triceps Pushdown"] },
        { id: "pull", name: "Pull", exercises: ["Lat Pulldown", "Barbell Row", "Seated Cable Row", "Face Pull", "Biceps Curl"] },
        // Legs is the easy day: machines only, in and out.
        { id: "legs", name: "Legs", exercises: this.EASY_LEGS.slice() },
      ],
      workouts: [], // finished workouts, oldest first
      current: null, // the workout in progress, if any
      restSeconds: 90,
    };
  },

  // My supplements. Times of day: wake, meal, any, bed. "left" = servings
  // left in the bottle (null = not tracking).
  starterSupps() {
    const s = (id, name, slot) => ({ id, name, slot, amount: "", left: null });
    return {
      items: [
        s("creatine", "Creatine", "any"),
        s("omega3", "Omega-3 fish oil", "meal"),
        s("d3k2", "Vitamin D3 + K2", "meal"),
        s("theanine", "L-Theanine", "wake"),
        s("magnesium", "Magnesium", "bed"),
        s("ashwagandha", "Ashwagandha", "bed"),
        s("protein", "Protein powder", "any"),
      ],
    };
  },

  // Starter rewards for the Shell Shop (editable). 1 shell = 10 XP.
  starterShop() {
    const r = (id, name, price) => ({ id, name, price });
    return {
      rewards: [
        r("r1", "1 hour of gaming, guilt-free", 30),
        r("r2", "Sleep in, no alarm", 40),
        r("r3", "Cheat meal", 60),
        r("r4", "Order takeout", 80),
        r("r5", "New gym gear", 250),
        r("r6", "Buy a new game", 400),
      ],
      bought: [],
    };
  },

  load() {
    try {
      const text = localStorage.getItem(this.KEY);
      if (!text) return this.fresh();
      return this.upgrade(JSON.parse(text));
    } catch (err) {
      console.warn("Could not read saved data", err);
      return this.fresh();
    }
  },

  save(data) {
    localStorage.setItem(this.KEY, JSON.stringify(data));
    Sync.changed(); // send it to my other devices a few seconds later
  },

  // If the shape of saved data changes in a future version, convert old data
  // here instead of wiping it.
  upgrade(data) {
    if (!data.version) data.version = 1;
    if (!data.quests) data.quests = [];
    if (!data.log) data.log = {};
    // AI Coach connection (empty = coach hidden). Set in Settings & backup.
    if (!data.coach) data.coach = { url: "", passcode: "" };
    // The Tribe's agent names (renamable on the Tribe screen).
    if (!data.tribe) data.tribe = { names: { chief: "Ugo", quests: "Kran", gym: "Bonk" } };

    // Version 1 -> 2: add the Gym module and its daily quest. Nothing old is removed.
    if (data.version < 2) {
      if (!data.gym) data.gym = this.starterGym();
      if (!data.quests.some((q) => q.auto === "gym")) {
        data.quests.push({ id: "gym", title: "Go to the gym (or rest day)", stat: "body", xp: 15, auto: "gym" });
      }
      data.version = 2;
    }

    // Version 2 -> 3: add the Supplements module and Tuk. My existing
    // "Take my supplements" quest becomes the one that ticks itself.
    if (data.version < 3) {
      if (!data.supps) data.supps = this.starterSupps();
      if (!data.quests.some((q) => q.auto === "supps")) {
        const q = data.quests.find((x) => /supplement/i.test(x.title));
        if (q) q.auto = "supps";
        else data.quests.push({ id: "supps", title: "Take my supplements", stat: "body", xp: 10, auto: "supps" });
      }
      data.version = 3;
    }
    if (!data.tribe.names.supps) data.tribe.names.supps = "Tuk";

    // Version 3 -> 4: the fun layer (hunts, badges, sounds, Ugo's briefing),
    // the Library module and Mook. Nothing old is removed.
    if (data.version < 4) {
      if (!data.game) data.game = { hunts: [], badges: {}, sound: true, briefing: null };
      if (!data.library) data.library = { books: [] };
      data.version = 4;
    }
    if (!data.tribe.names.library) data.tribe.names.library = "Mook";

    // Version 4 -> 5: the Shell Shop and epic quests with weekly goals.
    if (data.version < 5) {
      if (!data.shop) data.shop = this.starterShop();
      if (!data.epic) data.epic = { quests: [], weeks: {} };
      data.version = 5;
    }

    // Version 5 -> 6: the monthly boss (night journal entries live in each day's log).
    if (data.version < 6) {
      if (!data.game.bosses) data.game.bosses = [];
      data.version = 6;
    }

    // Version 6 -> 7: the vision stone, titles and the trophy cave (artifacts).
    // Nothing old changes; past wins become artifacts the first time the app runs.
    if (data.version < 7) {
      if (!data.vision) data.vision = { creed: "", lines: { body: "", mind: "", money: "", youtube: "" }, carved: null, history: [] };
      if (!data.titles) data.titles = { names: {}, shown: null, held: [] };
      if (!data.artifacts) data.artifacts = { items: [], seeded: false };
      data.version = 7;
    }

    // Version 7 -> 8: the Cologne Shop and Snuk, the Scent tracker.
    if (data.version < 8) {
      if (!data.colognes) data.colognes = { items: [] };
      data.version = 8;
    }
    // Version 8 -> 9: the night sky, expeditions and bets (modules/adventures.js).
    if (data.version < 9) {
      if (!data.sky) data.sky = { names: {}, done: 0, seeded: false };
      if (!data.expeditions) data.expeditions = { trips: [] };
      if (!data.bets) data.bets = { items: [] };
      data.version = 9;
    }
    if (!data.tribe.names.scent) data.tribe.names.scent = "Snuk";

    // Version 9 -> 10: "About me" profile for the tribe, and legs becomes the
    // easy day. The Legs routine only changes if it is still the untouched
    // starter list (my own edits are kept); workout history is never touched.
    if (data.version < 10) {
      if (!data.profile) data.profile = { text: this.STARTER_PROFILE };
      const legs = data.gym && data.gym.templates.find((t) => t.id === "legs");
      if (legs && legs.exercises.join("|") === this.OLD_LEGS.join("|")) legs.exercises = this.EASY_LEGS.slice();
      data.version = 10;
    }

    // Version 10 -> 11: the Sleep keeper and Dozo. Bedtime "13:00" = asleep by 1 PM.
    if (data.version < 11) {
      if (!data.sleep) data.sleep = { bedtime: "13:00", windDown: 15, episodeMin: 30, nights: [], metime: [] };
      data.version = 11;
    }
    if (!data.tribe.names.sleep) data.tribe.names.sleep = "Dozo";

    // Version 11 -> 12: Finance and Pebbo. Fun money $100 a week, wait a day over $50,
    // grocery money $75 a week (the Chef plans meals around it).
    if (data.version < 12) {
      if (!data.finance) data.finance = { cap: 100, waitOver: 50, food: 75, entries: [], waits: [], rewarded: [] };
      data.version = 12;
    }
    if (!data.tribe.names.finance) data.tribe.names.finance = "Pebbo";

    // Version 12 -> 13: the Chef and Sizz. The plan is made the first time the Chef opens.
    if (data.version < 13) {
      if (!data.chef) data.chef = { plan: null, shuffle: 0 };
      data.version = 13;
    }
    if (!data.tribe.names.chef) data.tribe.names.chef = "Sizz";

    // Version 13 -> 14: the "Coffee made, meal packed?" quest (my pick, Dec 2026).
    // Coffee at home instead of the gas station, and a real meal packed for work.
    // Past days keep their streak (it's stored per day), so only nights from now on need it.
    if (data.version < 14) {
      if (!data.quests.some((q) => q.id === "coffee")) {
        data.quests.push({ id: "coffee", title: "Coffee made, meal packed?", stat: "body", xp: 15 });
      }
      data.version = 14;
    }

    // Version 14 -> 15: Ugo rearranges my day (idea 15). One plan per app day,
    // made by Ugo; it can move that one day's bedtime. Nothing old changes.
    if (data.version < 15) {
      if (!data.days) data.days = { plans: [] };
      data.version = 15;
    }

    // Version 15 -> 16: to-do list for real life (idea 17). One-off tasks,
    // apart from daily quests; XP goes into each day's log as log[day].todo.
    if (data.version < 16) {
      if (!data.todos) data.todos = { items: [] };
      data.version = 16;
    }

    // Version 16 -> 17: weekly report cards (idea 18), kept for looking back.
    if (data.version < 17) {
      if (!data.reports) data.reports = { cards: [] };
      data.version = 17;
    }
    return data;
  },

  // Backup: download everything as a file.
  exportFile(data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ai-os-backup-${Day.key()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },

  // Restore: read a backup file and return its data (or throw if it's not valid).
  async importFile(file) {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.quests) || typeof data.log !== "object") {
      throw new Error("That file isn't an AI OS backup.");
    }
    return this.upgrade(data);
  },
};

// ---------- Sync between my devices (phone, iPad, Mac) ----------
// One shared copy of my data lives on my own Cloudflare server (the same one
// the Tribe uses, at "<server address>/sync"). Each device still keeps its own
// copy in localStorage, so the app works offline and syncs when it can.
//
// How it stays safe:
// - Every copy on the server has a number (rev) that goes up on each save.
//   This device remembers the last rev it saw and whether it has changes the
//   server doesn't have yet ("dirty").
// - When I open the app: if the server has something newer and this device
//   has no unsent changes, the server's copy is used.
// - If BOTH changed since the last sync, nothing is overwritten: the app asks
//   me which copy wins.
// - Before this device's data is ever replaced, the old copy is kept, and
//   "Undo last sync" in Settings & backup brings it back.
// - The server address and passcode stay on each device (never sent).

const Sync = {
  META: "aios-sync", // per device: { on, rev, dirty, last }
  BEFORE: "aios-data-before-sync", // this device's copy before the last sync replaced it
  WAIT: 4000, // send changes 4 seconds after the last save (fewer server writes)

  meta() {
    try {
      return { on: false, rev: 0, dirty: false, last: null, ...JSON.parse(localStorage.getItem(this.META) || "{}") };
    } catch {
      return { on: false, rev: 0, dirty: false, last: null };
    }
  },

  setMeta(changes) {
    localStorage.setItem(this.META, JSON.stringify({ ...this.meta(), ...changes }));
  },

  // Sync runs only when I switched it on and the server is filled in.
  enabled() {
    const c = App.data && App.data.coach;
    return Boolean(this.meta().on && c && c.url && c.passcode);
  },

  url(extra = "") {
    return App.data.coach.url.trim().replace(/\/+$/, "") + "/sync" + extra;
  },

  // A short name for this device, so the server can tell me who saved last.
  device() {
    const ua = navigator.userAgent;
    if (/iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return "iPad";
    if (/iPhone/.test(ua)) return "iPhone";
    if (/Macintosh/.test(ua)) return "Mac";
    return "Other device";
  },

  async call(method, extra = "", body) {
    const res = await fetch(this.url(extra), {
      method,
      headers: { "Content-Type": "application/json", "X-Coach-Pass": App.data.coach.passcode },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, json };
  },

  // Called by Storage.save(): remember there's something to send, send it soon.
  changed() {
    if (this.applying) return; // saving data that just came from the server
    // While the app starts, modules tidy up on their own (badges, titles...).
    // Those aren't my edits, so they mustn't make it look like both devices
    // changed. Hold them until the first look at the server is done.
    if (this.starting) return void (this.startEdits = true);
    this.setMeta({ dirty: true });
    this.edits = (this.edits || 0) + 1;
    if (!this.enabled()) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), this.WAIT);
  },

  // My data without this device's server settings.
  outgoing() {
    const copy = JSON.parse(JSON.stringify(App.data));
    delete copy.coach;
    return copy;
  },

  // Send this device's data. force = overwrite whatever the server has.
  async push(force = false) {
    if (!this.enabled() || this.busy) return;
    clearTimeout(this.timer);
    this.busy = true;
    const edits = this.edits || 0;
    try {
      const m = this.meta();
      const r = await this.call("PUT", "", { baseRev: m.rev, force, device: this.device(), data: this.outgoing() });
      if (r.ok) {
        // If I changed something while it was sending, stay dirty and send again.
        const more = (this.edits || 0) !== edits;
        this.setMeta({ rev: r.json.rev, dirty: more, last: new Date().toISOString(), error: null });
        if (more) this.timer = setTimeout(() => this.push(), this.WAIT);
      } else if (r.status === 409) {
        this.busy = false;
        return this.pull(); // another device saved first: work out who wins
      } else {
        this.setMeta({ error: r.json.error || `Server error ${r.status}` });
      }
    } catch {
      this.setMeta({ error: "Offline. Will sync later." });
    }
    this.busy = false;
    this.renderStatus();
  },

  // Look at the server's copy and bring this device up to date.
  async pull() {
    if (!this.enabled() || this.busy) return;
    this.busy = true;
    try {
      const m = this.meta();
      const r = await this.call("GET", "?since=" + m.rev);
      this.busy = false;
      if (!r.ok) {
        this.setMeta({ error: r.json.error || `Server error ${r.status}` });
        return this.renderStatus();
      }
      const server = r.json;
      if (server.same || server.rev === 0 || !server.data) {
        // Nothing new on the server (or it's empty): just send my changes.
        if (m.dirty || server.rev === 0) {
          if (server.rev === 0) this.setMeta({ rev: 0 });
          return this.push();
        }
        this.setMeta({ last: new Date().toISOString(), error: null });
        return this.renderStatus();
      }
      // The server has something newer.
      // A device that never synced but has its own progress must ask too.
      if ((!m.dirty && m.rev > 0) || this.isEmpty()) return this.apply(server);
      this.askWhichWins(server); // both changed
    } catch {
      this.busy = false;
      this.setMeta({ error: "Offline. Will sync later." });
      this.renderStatus();
    }
  },

  // A brand-new device with no XP and no workouts yet: it can safely take the server's copy.
  isEmpty() {
    return App.xp().all === 0 && !App.data.gym.workouts.length && !App.data.gym.current;
  },

  // Replace this device's data with the server's copy (old copy kept for Undo).
  apply(server) {
    const keep = App.data.coach;
    localStorage.setItem(this.BEFORE, JSON.stringify(App.data));
    const data = Storage.upgrade(server.data);
    data.coach = keep;
    this.applying = true;
    Storage.save(data);
    this.applying = false;
    this.applied = true;
    App.data = data;
    this.edits = 0;
    this.setMeta({ rev: server.rev, dirty: false, last: new Date().toISOString(), error: null });
    App.refreshScreen();
    this.renderStatus();
    App.toast(`Synced from your ${server.device || "other device"}`);
  },

  // Both devices changed since the last sync: I pick which copy wins.
  askWhichWins(server) {
    const sum = (d) => {
      const days = Object.keys(d.log || {}).filter((k) => Object.keys(d.log[k]).length).sort();
      return `${days.length} day${days.length === 1 ? "" : "s"} logged, last ${days.length ? days[days.length - 1] : "none"}`;
    };
    const when = server.savedAt ? new Date(server.savedAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }) : "earlier";
    const body = document.getElementById("sync-body");
    body.innerHTML = `
      <div class="label">Which copy wins?</div>
      <p class="small">This device and your ${esc(server.device || "other device")} both changed things since they last synced.</p>
      <p class="small dim">This ${esc(this.device())}: ${sum(App.data)}.<br>
      ${esc(server.device || "Other device")} (saved ${when}): ${sum(server.data)}.</p>
      <p class="small dim">The losing copy isn't lost: "Undo last sync" in Settings &amp; backup brings this device's copy back, and the server keeps a daily backup.</p>
      <div class="sheet-actions col">
        <button class="btn" id="sync-mine">Keep this ${esc(this.device())}'s copy</button>
        <button class="btn ghost" id="sync-theirs">Use the ${esc(server.device || "other device")}'s copy</button>
      </div>`;
    document.getElementById("sync-mine").onclick = () => {
      App.closeSheet("sync-sheet");
      this.push(true);
    };
    document.getElementById("sync-theirs").onclick = () => {
      App.closeSheet("sync-sheet");
      this.apply(server);
    };
    App.openSheet("sync-sheet");
  },

  // Put back this device's copy from before the last sync replaced it.
  undo() {
    const text = localStorage.getItem(this.BEFORE);
    if (!text) return App.toast("Nothing to undo");
    const keep = App.data.coach;
    App.data = Storage.upgrade(JSON.parse(text));
    App.data.coach = keep;
    localStorage.removeItem(this.BEFORE);
    Storage.save(App.data);
    this.push(true); // this copy wins everywhere
    App.refreshScreen();
    App.toast("Sync undone");
  },

  // The little status line in Settings & backup.
  renderStatus() {
    const el = document.getElementById("sync-status");
    if (!el) return;
    const m = this.meta();
    const c = App.data.coach;
    if (!m.on) el.textContent = "Off. Data stays on this device only.";
    else if (!c.url || !c.passcode) el.textContent = "Fill in the tribe server address and passcode above first.";
    else if (m.error) el.textContent = m.error;
    else if (m.dirty) el.textContent = "Changes waiting to sync…";
    else if (m.last) el.textContent = "Synced " + new Date(m.last).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
    else el.textContent = "Not synced yet.";
  },

  init() {
    const box = document.getElementById("set-sync");
    box.checked = this.meta().on;
    box.onchange = () => {
      this.setMeta({ on: box.checked, error: null });
      this.renderStatus();
      if (box.checked) this.pull();
    };
    document.getElementById("sync-now").onclick = () => this.pull();
    document.getElementById("sync-undo").onclick = () => this.undo();
    this.renderStatus();

    // Check for news when the app opens or comes back; send changes when I leave it.
    this.starting = true;
    this.pull().finally(() => {
      this.starting = false;
      // Nothing came from the server: the start-up tidying is a real change to send.
      if (this.startEdits && !this.applied) this.changed();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") this.pull();
      else if (this.meta().dirty) this.push();
    });
    window.addEventListener("online", () => this.pull());
  },
};
