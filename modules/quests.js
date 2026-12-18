// modules/quests.js
// The Daily Quests module: list today's quests, complete them, earn XP,
// and add/edit/delete quests.

const Quests = {
  BONUS_XP: 25, // extra XP for finishing every quest in a day
  editingId: null, // which quest the edit sheet is open for (null = new quest)

  // Today's log entry, created if it doesn't exist yet.
  today() {
    const key = Day.key();
    if (!App.data.log[key]) App.data.log[key] = { done: {} };
    return App.data.log[key];
  },

  isDone(id) {
    return Boolean(this.today().done[id]);
  },

  doneCount() {
    return App.data.quests.filter((q) => this.isDone(q.id)).length;
  },

  // Tap a quest: complete it, or undo it if it was already done.
  toggle(id) {
    const quest = App.data.quests.find((q) => q.id === id);
    const day = this.today();
    const levelBefore = App.level().level;

    if (day.done[id]) {
      delete day.done[id];
    } else {
      day.done[id] = { xp: quest.xp, stat: quest.stat };
      App.toast(`+${quest.xp} XP${Vision.tag(quest.stat)}`); // shows which line of my why it fed
      Game.sound("tick");
    }

    const justFinished = this.checkBonus();
    App.save();
    this.render();

    const levelNow = App.level().level;
    const leveled = levelNow > levelBefore;
    if (justFinished) {
      App.celebrate("Daily Quest Complete",
        `Bonus +${this.BONUS_XP} XP` + (leveled ? ` · Level ${levelNow} reached` : ""), `+${this.BONUS_XP}`);
    } else if (leveled) {
      App.celebrate("Level Up", `You reached level ${levelNow}`, `LV ${levelNow}`);
    }
  },

  // Tick a quest automatically, e.g. the gym quest when a workout is finished.
  // Returns true if this completed the whole day (bonus earned).
  autoComplete(kind) {
    const quest = App.data.quests.find((q) => q.auto === kind);
    if (!quest || this.isDone(quest.id)) return false;
    this.today().done[quest.id] = { xp: quest.xp, stat: quest.stat };
    return this.checkBonus();
  },

  // Give the bonus when every quest is done; take it back if not.
  // Returns true only at the moment the bonus is first earned.
  checkBonus() {
    const day = this.today();
    const total = App.data.quests.length;
    const allDone = total > 0 && this.doneCount() === total;
    if (allDone && !day.bonus) {
      day.bonus = this.BONUS_XP;
      return true;
    }
    if (!allDone) delete day.bonus;
    return false;
  },

  // ---------- Drawing the screen ----------

  // animate = true plays the entrance animation (only when opening the screen,
  // not on every tap).
  render(animate = false) {
    const list = document.getElementById("quest-list");
    const quests = App.data.quests;
    const done = this.doneCount();

    list.innerHTML = "";
    quests.forEach((q, i) => {
      const li = document.createElement("li");
      li.className = "quest panel" + (this.isDone(q.id) ? " done" : "") + (animate ? " anim" : "");
      li.style.setProperty("--i", i); // used to stagger the entrance animation
      li.innerHTML = `
        <button class="q-main">
          <span class="q-check"></span>
          <span class="q-text">
            <span class="q-title"></span>
            <span class="q-tag ${q.stat}">${q.stat === "body" ? "Body" : "Mindset"}</span>
          </span>
          <span class="q-xp mono">+${q.xp}</span>
        </button>
        <button class="q-edit" aria-label="Edit">✎</button>`;
      li.querySelector(".q-title").textContent = q.title; // textContent keeps typed text safe
      li.querySelector(".q-main").onclick = () => this.toggle(q.id);
      li.querySelector(".q-edit").onclick = () => this.openSheet(q.id);
      list.appendChild(li);
    });

    if (quests.length === 0) {
      list.innerHTML = `<li class="empty dim">No quests yet. Tap + to add one.</li>`;
    }

    document.getElementById("q-done").textContent = done;
    document.getElementById("q-total").textContent = quests.length;
    document.getElementById("q-bar").style.width = quests.length ? `${(done / quests.length) * 100}%` : "0%";
    document.getElementById("q-hint").textContent =
      quests.length && done === quests.length
        ? "Cleared. Bonus earned."
        : `Clear all for +${this.BONUS_XP} bonus XP`;
    document.getElementById("reset-label").textContent = `Resets in ${Day.timeLeft()}`;
    Todos.render(); // the to-do list sits under the quests
    Tribe.mount("quests", document.getElementById("coach-quests"));
  },

  // ---------- Add / edit sheet ----------

  openSheet(id = null) {
    this.editingId = id;
    const q = App.data.quests.find((x) => x.id === id);
    document.getElementById("sheet-title").textContent = q ? "Edit quest" : "New quest";
    document.getElementById("f-title").value = q ? q.title : "";
    document.getElementById("f-stat").value = q ? q.stat : "body";
    document.getElementById("f-xp").value = q ? q.xp : 10;
    const del = document.getElementById("f-delete");
    del.style.display = q ? "" : "none";
    del.textContent = "Delete";
    del.dataset.armed = "";
    App.openSheet("sheet");
    if (!q) document.getElementById("f-title").focus();
  },

  save() {
    const title = document.getElementById("f-title").value.trim();
    if (!title) return;
    const stat = document.getElementById("f-stat").value;
    const xp = Math.max(1, Math.min(500, parseInt(document.getElementById("f-xp").value, 10) || 10));

    const existing = App.data.quests.find((q) => q.id === this.editingId);
    if (existing) Object.assign(existing, { title, stat, xp });
    else App.data.quests.push({ id: "q" + Date.now(), title, stat, xp });

    this.checkBonus();
    App.save();
    App.closeSheet("sheet");
    this.render();
  },

  // Delete needs two taps so it can't happen by accident.
  remove() {
    const btn = document.getElementById("f-delete");
    if (!btn.dataset.armed) {
      btn.dataset.armed = "1";
      btn.textContent = "Tap again to delete";
      return;
    }
    const id = this.editingId;
    App.data.quests = App.data.quests.filter((q) => q.id !== id);
    delete this.today().done[id]; // past days keep their XP
    this.checkBonus();
    App.save();
    App.closeSheet("sheet");
    this.render();
  },

  // Hook up the buttons once when the app starts.
  init() {
    document.getElementById("btn-add").onclick = () => this.openSheet();
    document.getElementById("quest-form").onsubmit = (e) => {
      e.preventDefault();
      this.save();
    };
    document.getElementById("f-cancel").onclick = () => App.closeSheet("sheet");
    document.getElementById("f-delete").onclick = () => this.remove();
  },
};
