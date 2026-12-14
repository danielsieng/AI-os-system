// modules/supps.js
// The Supplements module: tick off what I take each day (by time of day),
// see what each supplement does, and get warned when a bottle runs low.
// Taking everything ticks my "Take my supplements" daily quest by itself.
// My tribe member here is Tuk, the medicine man.

const Supps = {
  // Times of day, in the order of my night (I wake around 5 PM).
  SLOTS: [
    { id: "wake", name: "When I wake up" },
    { id: "meal", name: "With a meal" },
    { id: "any", name: "Any time" },
    { id: "bed", name: "Before bed" },
  ],
  LOW: 7, // warn when this many servings or fewer are left
  editingId: null,

  get items() {
    return App.data.supps.items;
  },

  // What I took today: { creatine: true, ... } (lives in the day's log).
  taken() {
    const day = Quests.today();
    if (!day.supps) day.supps = {};
    return day.supps;
  },

  isTaken(id) {
    return Boolean(this.taken()[id]);
  },

  takenCount() {
    return this.items.filter((s) => this.isTaken(s.id)).length;
  },

  allTaken() {
    return this.items.length > 0 && this.takenCount() === this.items.length;
  },

  slotName(id) {
    return (this.SLOTS.find((s) => s.id === id) || this.SLOTS[2]).name;
  },

  // ---------- Ticking ----------

  // Tick or un-tick one supplement. Used by my taps and by Tuk.
  // Returns true if this finished all supplements AND all quests (bonus).
  setTaken(id, on) {
    const s = this.items.find((x) => x.id === id);
    if (!s || this.isTaken(id) === on) return false;
    if (on) this.taken()[id] = true;
    else delete this.taken()[id];
    // Count down the bottle (and back up if I un-tick by mistake).
    if (typeof s.left === "number") s.left = Math.max(0, s.left + (on ? -1 : 1));
    return on && this.allTaken() ? Quests.autoComplete("supps") : false;
  },

  toggle(id) {
    const on = !this.isTaken(id);
    const questBefore = this.questDone();
    const bonus = this.setTaken(id, on);
    if (on) Game.sound("tick");
    App.save();
    this.render();
    if (bonus) App.celebrate("Daily Quest Complete", `Supplements done · Bonus +${Quests.BONUS_XP} XP`, `+${Quests.BONUS_XP}`);
    else if (!questBefore && this.questDone()) App.toast("All taken. Quest done!");
    else if (on && this.isLow(this.items.find((x) => x.id === id))) App.toast("Running low. Time to restock.");
  },

  questDone() {
    const q = App.data.quests.find((x) => x.auto === "supps");
    return Boolean(q && Quests.isDone(q.id));
  },

  isLow(s) {
    return s && typeof s.left === "number" && s.left <= this.LOW;
  },

  // One line for the home tile, the Tribe screen and Tuk.
  statusText() {
    const left = this.items.length - this.takenCount();
    const low = this.items.filter((s) => this.isLow(s));
    if (low.length) return `Low: ${low.map((s) => s.name).join(", ")}`;
    return left ? `${left} left to take tonight` : "All taken. Body happy.";
  },

  // ---------- Drawing the screen ----------

  render(animate = false) {
    const list = document.getElementById("s-list");
    let i = 0;
    list.innerHTML = this.SLOTS.map((slot) => {
      const items = this.items.filter((s) => (s.slot || "any") === slot.id);
      if (!items.length) return "";
      return `<div class="section-title">${slot.name}</div>
        <ul class="quests">${items.map((s) => this.rowHtml(s, animate, i++)).join("")}</ul>`;
    }).join("") || `<p class="empty dim">No supplements yet. Tap + to add one.</p>`;

    const done = this.takenCount();
    const total = this.items.length;
    document.getElementById("s-done").textContent = done;
    document.getElementById("s-total").textContent = total;
    document.getElementById("s-bar").style.width = total ? `${(done / total) * 100}%` : "0%";
    document.getElementById("s-hint").textContent = total && done === total ? "All taken. Quest done." : this.statusText();
    document.getElementById("s-reset").textContent = `Resets in ${Day.timeLeft()}`;
    Tribe.mount("supps", document.getElementById("coach-supps"));
  },

  rowHtml(s, animate, i) {
    let stock = "";
    if (typeof s.left === "number") {
      stock = s.left === 0 ? `<span class="s-low">Out</span>` : `<span class="${this.isLow(s) ? "s-low" : ""}">${s.left} left</span>`;
    }
    const meta = [s.amount ? esc(s.amount) : "", stock].filter(Boolean).join(" · ");
    return `
      <li class="quest panel${this.isTaken(s.id) ? " done" : ""}${animate ? " anim" : ""}" style="--i:${i}">
        <button class="q-main" data-act="tick" data-id="${s.id}">
          <span class="q-check"></span>
          <span class="q-text">
            <span class="q-title">${esc(s.name)}</span>
            ${meta ? `<span class="s-meta small dim">${meta}</span>` : ""}
          </span>
        </button>
        <button class="q-edit s-info" data-act="info" data-id="${s.id}" aria-label="What it does">i</button>
        <button class="q-edit" data-act="edit" data-id="${s.id}" aria-label="Edit">✎</button>
      </li>`;
  },

  // ---------- Info card ----------

  showInfo(id) {
    const s = this.items.find((x) => x.id === id);
    const info = this.INFO[this.infoKey(s.name)];
    const box = document.getElementById("si-body");
    if (!info) {
      box.innerHTML = `<div class="label">${esc(s.name)}</div>
        <p class="small dim">No info card for this one yet. Ask ${esc(Tribe.name("supps"))} what it does.</p>`;
    } else {
      const list = (items) => `<ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;
      box.innerHTML = `
        <div class="label">${esc(s.name)}</div>
        <p>${info.what}</p>
        <div class="si-head">Benefits</div>${list(info.benefits)}
        <div class="si-head">Good to know</div>${list(info.notes)}
        <div class="si-evidence"><b>Evidence:</b> ${info.evidence}</div>
        <p class="small dim">Sources: ${info.sources}</p>`;
    }
    box.insertAdjacentHTML("beforeend", `<p class="small dim">General info, not medical advice. Check with a doctor or pharmacist if you take medicine or have a health condition.</p>`);
    App.openSheet("supp-info");
  },

  // Match a supplement's name to an info card, e.g. "Fish oil" -> omega3.
  infoKey(name) {
    const n = name.toLowerCase();
    if (n.includes("creatine")) return "creatine";
    if (n.includes("omega") || n.includes("fish")) return "omega3";
    if (n.includes("d3") || n.includes("vitamin d")) return "d3k2";
    if (n.includes("magnes")) return "magnesium";
    if (n.includes("ashwa")) return "ashwagandha";
    if (n.includes("theanine")) return "theanine";
    if (n.includes("protein") || n.includes("whey")) return "protein";
    return null;
  },

  // ---------- Add / edit sheet ----------

  openSheet(id = null) {
    this.editingId = id;
    const s = this.items.find((x) => x.id === id);
    document.getElementById("ss-title").textContent = s ? "Edit supplement" : "New supplement";
    document.getElementById("ss-name").value = s ? s.name : "";
    document.getElementById("ss-slot").value = s ? s.slot : "any";
    document.getElementById("ss-amount").value = s ? s.amount || "" : "";
    document.getElementById("ss-left").value = s && typeof s.left === "number" ? s.left : "";
    const del = document.getElementById("ss-delete");
    del.style.display = s ? "" : "none";
    del.textContent = "Delete";
    del.dataset.armed = "";
    App.openSheet("supp-sheet");
    if (!s) document.getElementById("ss-name").focus();
  },

  // Add or change a supplement. Used by the sheet and by Tuk.
  upsert(id, { name, slot, amount, left }) {
    let s = this.items.find((x) => x.id === id);
    if (!s) {
      s = { id: "s" + Date.now(), name: "", slot: "any", amount: "", left: null };
      this.items.push(s);
    }
    if (name !== undefined) s.name = String(name).trim().slice(0, 40) || s.name;
    if (slot !== undefined && this.SLOTS.some((x) => x.id === slot)) s.slot = slot;
    if (amount !== undefined) s.amount = String(amount).trim().slice(0, 30);
    if (left !== undefined) s.left = left === "" || left === null || isNaN(left) ? null : Math.max(0, Math.round(left));
    return s;
  },

  remove(id) {
    App.data.supps.items = this.items.filter((x) => x.id !== id);
    delete this.taken()[id];
  },

  save() {
    const name = document.getElementById("ss-name").value.trim();
    if (!name) return;
    const leftText = document.getElementById("ss-left").value.trim();
    this.upsert(this.editingId, {
      name,
      slot: document.getElementById("ss-slot").value,
      amount: document.getElementById("ss-amount").value,
      left: leftText === "" ? null : Number(leftText),
    });
    App.save();
    App.closeSheet("supp-sheet");
    this.render();
  },

  init() {
    document.getElementById("s-list").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act]");
      if (!b) return;
      if (b.dataset.act === "tick") this.toggle(b.dataset.id);
      if (b.dataset.act === "info") this.showInfo(b.dataset.id);
      if (b.dataset.act === "edit") this.openSheet(b.dataset.id);
    });
    document.getElementById("s-add").onclick = () => this.openSheet(null);
    document.getElementById("supp-form").onsubmit = (ev) => { ev.preventDefault(); this.save(); };
    document.getElementById("ss-cancel").onclick = () => App.closeSheet("supp-sheet");
    document.getElementById("si-close").onclick = () => App.closeSheet("supp-info");
    document.getElementById("ss-delete").onclick = (ev) => {
      // Needs two taps so it can't happen by accident.
      const b = ev.target;
      if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Tap again"; return; }
      this.remove(this.editingId);
      App.save();
      App.closeSheet("supp-sheet");
      this.render();
    };
  },

  // ---------- What each supplement does ----------
  // Short, plain-words summaries written from research in Dec 2026.
  // General info only: no doses, since those are for a doctor to say.

  INFO: {
    creatine: {
      what: "A natural compound your muscles use for short, hard efforts like a heavy set. Your body makes some, and meat and fish have some. Creatine monohydrate is the most studied supplement in sports.",
      benefits: [
        "More strength and power in short, hard sets",
        "Helps build muscle together with lifting",
        "Early research on brain benefits, not proven yet",
      ],
      notes: [
        "Timing barely matters. Taking it every day is what counts, so \"whenever I can\" is fine.",
        "May add a little water weight in the muscles. That's normal.",
        "Well tolerated in many studies. It can raise a kidney blood test number (creatinine), so tell your doctor you take it before blood work.",
      ],
      evidence: "Strong for strength and muscle.",
      sources: "Merck Manual (creatine), Mayo Clinic.",
    },
    omega3: {
      what: "Fish oil gives you EPA and DHA, omega-3 fats found in fatty fish like salmon. Your body makes very little of them on its own.",
      benefits: [
        "Lowers triglycerides (a type of fat in the blood)",
        "Supports heart health, shown best in people with higher heart risk",
        "Linked to brain and eye health, mostly from eating fish. Pill results are mixed.",
      ],
      notes: [
        "Take with a meal so it absorbs better and causes fewer fishy burps.",
        "High amounts can raise bleeding risk if you take blood thinners.",
      ],
      evidence: "Good for triglycerides, mixed for the rest.",
      sources: "NIH Office of Dietary Supplements (omega-3 fact sheet).",
    },
    d3k2: {
      what: "Vitamin D3 helps you absorb calcium and supports bones, muscles and the immune system. Skin makes it from sunlight. K2 helps steer calcium into bones.",
      benefits: [
        "Fixes low vitamin D, which is common when you get little sun (night shifts!)",
        "Supports bones and muscles",
        "D3 with K2 may help bone density a little (studied mostly in older adults)",
      ],
      notes: [
        "Both are fat-soluble: take them with a meal that has some fat.",
        "Too much vitamin D over a long time can be harmful. A blood test shows whether you need it.",
        "K2 works against warfarin-type blood thinners.",
      ],
      evidence: "Strong for D3 if you're low, limited for adding K2.",
      sources: "NIH Office of Dietary Supplements (vitamin K), Science-Based Medicine review.",
    },
    magnesium: {
      what: "A mineral used in hundreds of body processes, including muscles, nerves and sleep. Many people get less than they need from food.",
      benefits: [
        "May help sleep a little, mostly in people who are low in magnesium",
        "Needed for normal muscle and nerve function",
        "Glycinate and similar forms are gentle on the stomach",
      ],
      notes: [
        "The research on sleep is mixed and not very strong.",
        "Too much can cause loose stools.",
        "Ask a doctor first if you have kidney problems.",
      ],
      evidence: "Mixed for sleep.",
      sources: "2026 systematic review of magnesium and sleep trials (via NutraIngredients).",
    },
    ashwagandha: {
      what: "The root of a plant used in traditional Indian (Ayurvedic) medicine, sold as an extract.",
      benefits: [
        "May lower stress and anxiety after 6 to 8 weeks",
        "Lowered cortisol (a stress hormone) in some studies",
        "Might help you fall asleep and sleep longer (weaker evidence, small effect)",
      ],
      notes: [
        "Rare cases of liver injury have been reported.",
        "Can affect the thyroid, and may interact with thyroid, blood pressure, diabetes and sleep medicines.",
        "Studied for up to about 3 months. Safety past that isn't well known.",
      ],
      evidence: "Moderate for stress, weak for sleep.",
      sources: "NIH Office of Dietary Supplements (ashwagandha fact sheet).",
    },
    theanine: {
      what: "An amino acid from tea leaves. It's the reason green tea feels calm instead of jittery.",
      benefits: [
        "Calm focus without drowsiness, especially together with coffee",
        "May help you fall asleep and wake up feeling refreshed (13 small trials)",
        "Can take the edge off caffeine jitters",
      ],
      notes: [
        "Very well tolerated.",
        "The studies are small. Better trials are still needed.",
        "It's set to \"When I wake up\" for focus with coffee. If you use it for sleep, move it to \"Before bed\".",
      ],
      evidence: "Promising, but small studies.",
      sources: "Systematic review of L-theanine and sleep (Nutritional Neuroscience, 2026).",
    },
    protein: {
      what: "Powdered protein, usually whey (from milk) or a plant blend. It's food, just quick and easy.",
      benefits: [
        "An easy way to reach your daily protein for building muscle",
        "Whey digests fast and is rich in leucine, which switches on muscle building",
        "Helps keep muscle when you're cutting calories",
      ],
      notes: [
        "Total protein per day matters most. Timing matters less.",
        "Lifters usually aim for about 0.6 to 0.9 g per lb of body weight a day, spread over meals.",
        "If dairy upsets your stomach, try whey isolate or plant protein.",
      ],
      evidence: "Strong (as a way to get enough protein).",
      sources: "International Society of Sports Nutrition position stand on protein.",
    },
  },
};
