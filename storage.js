// storage.js
// ALL saving and loading happens in this file. It uses localStorage, a small
// storage box built into the browser on this device. If we ever move to cloud
// sync, only this file needs to change.

const Storage = {
  KEY: "aios-data",
  VERSION: 2,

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
