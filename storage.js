// storage.js
// ALL saving and loading happens in this file. It uses localStorage, a small
// storage box built into the browser on this device. If we ever move to cloud
// sync, only this file needs to change.

const Storage = {
  KEY: "aios-data",
  VERSION: 9,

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

  // Starter gym routines (push / pull / legs). Editable in the app.
  starterGym() {
    return {
      templates: [
        { id: "push", name: "Push", exercises: ["Bench Press", "Overhead Press", "Incline Dumbbell Press", "Lateral Raise", "Triceps Pushdown"] },
        { id: "pull", name: "Pull", exercises: ["Lat Pulldown", "Barbell Row", "Seated Cable Row", "Face Pull", "Biceps Curl"] },
        { id: "legs", name: "Legs", exercises: ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raise"] },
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
