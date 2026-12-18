// app.js
// Starts the app: loads saved data, draws the home screen, switches between
// screens, and works out level, XP and streak.

// The home screen tiles. To add a module later: build its file in modules/,
// then set ready: true here.
const MODULES = [
  { id: "quests", name: "Daily Quests", tab: "Quests", ready: true, icon: "M5 6h14M5 12h14M5 18h9" },
  { id: "gym", name: "Gym", ready: true, icon: "M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" },
  { id: "sleep", name: "Sleep keeper", tab: "Sleep", ready: true, icon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5zM15 4h3l-3 3h3" },
  { id: "chef", name: "Chef", ready: true, icon: "M4 11h16M5 11v5a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4v-5M9 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4" },
  { id: "mate", name: "Mate", ready: false, icon: "M4 20h16M6 20V10l6-5 6 5v10M10 20v-5h4v5" },
  { id: "tribe", name: "Tribe", ready: true, icon: "M12 3c2 3 4 4 4 7a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-2-1-4 0-6zM5 21l14-4M5 17l14 4" },
  { id: "supps", name: "Supplements", tab: "Supps", ready: true, icon: "M8.5 15.5l7-7a3.5 3.5 0 0 0-5-5l-7 7a3.5 3.5 0 0 0 5 5zM7 7l5 5" },
  { id: "library", name: "Library", ready: true, icon: "M4 5c3-1 5-1 8 1 3-2 5-2 8-1v14c-3-1-5-1-8 1-3-2-5-2-8-1zM12 6v14" },
  { id: "colognes", name: "Cologne Shop", tab: "Colognes", ready: true, icon: "M10 3h4v3h-4zM9 6h6l2 3v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9zM9 13h6" },
  { id: "finance", name: "Finance", tab: "Money", ready: true, icon: "M4 19h16M6 16v-4M10 16V8M14 16v-6M18 16V5" },
  { id: "youtube", name: "YouTube", ready: false, icon: "M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM10 9v6l5-3z" },
  { id: "news", name: "News", ready: false, icon: "M5 5h14v14H5zM8 9h8M8 12h8M8 15h5" },
  { id: "stocks", name: "Stocks", ready: false, icon: "M4 17l5-5 4 3 7-8M15 7h5v5" },
];

// The phases of the main quest, in order. Unlock more by changing unlocked.
const PHASES = [
  { id: "body", name: "Body", unlocked: true },
  { id: "mind", name: "Mindset", unlocked: true },
  { id: "money", name: "Money", unlocked: false },
  { id: "youtube", name: "YouTube", unlocked: false },
];

const App = {
  data: null,

  save() {
    Storage.save(this.data);
    // Look for new badges or a won hunt, just after the screen updates.
    clearTimeout(this.checkTimer);
    this.checkTimer = setTimeout(() => {
      Game.check();
      this.refreshSides(); // on a wide screen, keep home and the shop up to date
    }, 60);
  },

  // ---------- XP, level, streak ----------

  // Total XP from every day ever logged, plus XP per stat.
  xp() {
    const total = { all: 0, body: 0, mind: 0, gym: 0 };
    for (const day of Object.values(this.data.log)) {
      for (const d of Object.values(day.done || {})) {
        total.all += d.xp;
        total[d.stat] = (total[d.stat] || 0) + d.xp;
      }
      for (const g of day.gym || []) {
        total.all += g.xp; // gym workouts count toward Body
        total.body += g.xp;
        total.gym += g.xp;
      }
      for (const r of day.read || []) {
        total.all += r.xp; // reading counts toward Mindset
        total.mind += r.xp;
      }
      for (const s of [...(day.sleep || []), ...(day.money || []), ...(day.todo || [])]) {
        total.all += s.xp; // asleep on time (Body), kept my Me time word, money wins, to-dos (Mindset)
        total[s.stat] += s.xp;
      }
      for (const e of day.epic || []) {
        total.all += e.xp; // epic quest steps and weekly goals
        if (e.stat) total[e.stat] += e.xp;
      }
      total.all += day.bonus || 0;
      total.all += day.hunt || 0; // weekly hunt rewards
      total.all += day.boss || 0; // monthly boss rewards
      if (day.journal) {
        total.all += day.journal.xp; // night journal counts toward Mindset
        total.mind += day.journal.xp;
      }
    }
    return total;
  },

  // Level formula, all in one place so it's easy to tune.
  // Level 1 -> 2 needs 50 XP, and each level after needs 25 more than the last.
  level(totalXp = this.xp().all) {
    let level = 1;
    let need = 50;
    let left = totalXp;
    while (left >= need) {
      left -= need;
      level++;
      need += 25;
    }
    return { level, into: left, need };
  },

  // Days in a row with every quest cleared. Today only counts once it's cleared,
  // so the streak isn't "broken" while today is still in progress.
  streak() {
    let key = Day.key();
    if (!this.data.log[key]?.bonus) key = Day.previous(key);
    let count = 0;
    while (this.data.log[key]?.bonus) {
      count++;
      key = Day.previous(key);
    }
    return count;
  },

  // ---------- Screens ----------

  go(view) {
    this.renderTabs(view);
    if (this.isWide()) return this.goWide(view);
    document.querySelectorAll(".view").forEach((v) => v.classList.add("hidden"));
    const el = document.getElementById("view-" + view);
    el.classList.remove("hidden");
    this.enter(el);
    window.scrollTo(0, 0);
    this.renderView(view);
    if (view !== "gym") Gym.stopRest();
  },

  // ---------- Tab bar along the top: one tab per built module ----------

  HOME_ICON: "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5",

  renderTabs(view) {
    const bar = document.getElementById("tabbar");
    // Epic quests and the shell shop open from home, so Home stays lit for them.
    const active = ["ascension", "shop"].includes(view) ? "home" : view;
    const tabs = [{ id: "home", tab: "Home", icon: this.HOME_ICON }, ...MODULES.filter((m) => m.ready)];
    bar.innerHTML = tabs.map((m) => `
      <button class="tab${m.id === active ? " on" : ""}" data-tab="${m.id}"${m.id === active ? ' aria-current="page"' : ""}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${m.icon}"/></svg>
        <span>${m.tab || m.name}</span>
      </button>`).join("");
    const on = bar.querySelector(".tab.on");
    if (on) on.scrollIntoView({ inline: "nearest", block: "nearest" }); // keep the lit tab in sight
  },

  enter(el) {
    el.classList.remove("enter");
    void el.offsetWidth; // restart the entrance animation
    el.classList.add("enter");
  },

  // ---------- Wide screens (MacBook, iPad Pro sideways): three panels side by side ----------
  // Left: home. Middle: the module I open (epic quests when nothing else is open). Right: Shell Shop.
  // Phones keep the normal one-screen-at-a-time layout.

  WIDE: 1180, // screen width in points where the three panels start
  middle: "ascension",
  solo: null, // a module opened from the tab bar or a tile fills the whole screen

  // Home keeps the three panels (epic quests or the shop beside it);
  // every module gets a full page of its own.
  isSolo(view) {
    return !["home", "ascension", "shop"].includes(view);
  },

  isWide() {
    return window.innerWidth >= this.WIDE;
  },

  goWide(view) {
    const wasSolo = Boolean(this.solo);
    this.solo = this.isSolo(view) ? view : null;
    if (view === "home") view = "ascension"; // a Back button puts epic quests back in the middle
    if (!this.solo && view !== "shop") this.middle = view;
    // First time on a wide screen, or back from a full-page module: draw all three panels.
    if (!document.body.classList.contains("wide") || (wasSolo && !this.solo)) return this.renderWide();
    this.layoutWide();
    const el = document.getElementById("view-" + view);
    this.enter(el);
    el.scrollTop = 0;
    this.renderView(view);
    if (view !== "gym") Gym.stopRest();
  },

  // Show home, the middle module and the shop; hide everything else.
  layoutWide() {
    document.body.classList.add("wide");
    document.body.classList.toggle("solo", Boolean(this.solo));
    const shown = this.solo ? [this.solo] : ["home", "shop", this.middle];
    document.querySelectorAll(".view").forEach((v) => {
      const id = v.id.slice(5); // "view-home" -> "home"
      v.classList.toggle("hidden", !shown.includes(id));
      v.classList.toggle("mid", !this.solo && id === this.middle);
    });
  },

  // Draw all three panels (start, coming back to the app, window resized).
  renderWide() {
    this.layoutWide();
    this.renderTabs(this.solo || "home");
    if (this.solo) return this.renderView(this.solo);
    document.getElementById("tiles").classList.remove("calm"); // tiles power on again
    this.renderHome();
    Shop.render(true);
    this.renderView(this.middle);
  },

  // After something changes, redraw the side panels without replaying their animations.
  refreshSides() {
    if (!document.body.classList.contains("wide") || this.solo) return;
    document.getElementById("tiles").classList.add("calm");
    this.renderHome();
    if (this.middle !== "shop") Shop.render();
  },

  // When the window is resized across the line, switch layouts.
  onResize() {
    const wide = this.isWide();
    if (wide === document.body.classList.contains("wide")) return;
    if (wide) this.renderWide();
    else {
      document.body.classList.remove("wide", "solo");
      document.querySelectorAll(".view").forEach((v) => v.classList.remove("mid"));
      this.go(this.solo || (this.middle === "ascension" ? "home" : this.middle));
    }
  },

  renderView(view) {
    if (view === "home") {
      document.getElementById("tiles").classList.remove("calm");
      this.renderHome();
    }
    if (view === "quests") Quests.render(true);
    if (view === "gym") Gym.render(true);
    if (view === "tribe") Tribe.render();
    if (view === "supps") Supps.render(true);
    if (view === "library") Library.render(true);
    if (view === "sleep") Sleep.render();
    if (view === "finance") Finance.render();
    if (view === "chef") Chef.render();
    if (view === "colognes") Colognes.render(true);
    if (view === "shop") Shop.render(true);
    if (view === "ascension") Ascension.render(true);
  },

  renderHome() {
    const xp = this.xp();
    const lv = this.level(xp.all);
    const streak = this.streak();

    document.getElementById("greet").textContent = Day.greeting();
    document.getElementById("title-chip").textContent = Titles.current().name;
    document.getElementById("today-label").textContent = Day.label();
    document.getElementById("streak-chip").innerHTML =
      `<span class="flame"></span><b class="mono">${streak}</b><small>day${streak === 1 ? "" : "s"}</small>`;

    document.getElementById("level").textContent = lv.level;
    document.getElementById("xp-bar").style.width = `${(lv.into / lv.need) * 100}%`;
    document.getElementById("xp-text").textContent = `${lv.into} / ${lv.need} XP to level ${lv.level + 1}`;
    document.getElementById("phase-label").textContent = "Phase 1 · Body & Mindset";

    document.getElementById("phases").innerHTML = PHASES.map((p) =>
      `<div class="phase ${p.unlocked ? "" : "locked"}">
        <span>${p.name}</span>
        <b class="mono">${p.unlocked ? (xp[p.id] || 0) + " XP" : "Locked"}</b>
      </div>`).join("");

    document.getElementById("shell-chip").innerHTML = `<span class="shell-icon">${Shop.SHELL}</span><b class="mono">${Shop.balance()}</b>`;
    Report.check(); // Sunday's weekly report card (made once a week)
    document.getElementById("home-extra").innerHTML = Tribe.briefingHtml() + Report.homeHtml() + DayPlan.homeHtml() + Sleep.homeHtml() + Tribe.decideHtml() + Finance.homeHtml() + Game.homeHtml();
    Tribe.briefing(); // Ugo's nightly briefing (fetched once per day)

    const tiles = document.getElementById("tiles");
    tiles.innerHTML = "";
    MODULES.forEach((m, i) => {
      const t = document.createElement("button");
      t.className = "tile panel" + (m.ready ? "" : " locked");
      t.style.setProperty("--i", i);
      let badge = "Coming soon";
      if (m.id === "quests") badge = `${Quests.doneCount()}/${this.data.quests.length} today${Todos.open().length ? ` · ${Todos.statusText()}` : ""}`;
      if (m.id === "tribe") badge = Tribe.enabled() ? `${this.data.tribe.names.chief} & tribe` : "Asleep";
      if (m.id === "library") badge = Library.statusText();
      if (m.id === "sleep") badge = Sleep.statusText();
      if (m.id === "finance") badge = Finance.statusText();
      if (m.id === "chef") badge = Chef.statusText();
      if (m.id === "colognes") badge = Colognes.statusText();
      if (m.id === "supps") badge = `${Supps.takenCount()}/${Supps.items.length} taken`;
      if (m.id === "gym") badge = this.data.gym.current ? "In progress" : Gym.todayStatus() ? "Done today" : `Next: ${Gym.nextTemplate().name}`;
      t.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${m.icon}"/></svg>
        <span class="tile-name">${m.name}</span>
        <span class="tile-badge">${badge}</span>`;
      t.onclick = () => (m.ready ? this.go(m.id) : this.toast("Coming soon"));
      tiles.appendChild(t);
    });
  },

  // After an expedition comes home: redraw the screens that show it.
  refreshAfterAdventure() {
    const showing = (id) => !document.getElementById("view-" + id).classList.contains("hidden");
    if (showing("home")) { document.getElementById("tiles").classList.add("calm"); this.renderHome(); }
    if (showing("tribe")) Tribe.render();
  },

  // ---------- Pop-ups ----------

  openSheet(id) {
    document.getElementById(id).classList.remove("hidden");
  },
  closeSheet(id) {
    document.getElementById(id).classList.add("hidden");
  },

  toast(text) {
    const t = document.getElementById("toast");
    t.textContent = text;
    t.classList.remove("show");
    void t.offsetWidth;
    t.classList.add("show");
  },

  // Big celebration screen. If one is already showing, the next one waits its turn.
  celebrate(title, sub, ring = "") {
    const c = document.getElementById("celebrate");
    if (!c.classList.contains("hidden")) {
      this.celebrateQueue = (this.celebrateQueue || []).concat([[title, sub, ring]]);
      return;
    }
    // The whole tribe dances when the day's quests are cleared.
    const dance = /complete|down/i.test(title)
      ? `<div class="cel-tribe">${Object.keys(Tribe.AGENTS).map((a, i) => `<span style="--i:${i}">${Tribe.head(a, 46)}</span>`).join("")}</div>`
      : "";
    c.innerHTML = `${dance}<div class="cel-ring mono">${ring}</div>
      <div class="cel-title"></div><div class="cel-sub"></div>
      <div class="dim small">Tap to continue</div>`;
    c.querySelector(".cel-title").textContent = title;
    c.querySelector(".cel-sub").textContent = sub;
    c.classList.remove("hidden");
    Game.sound("win");
    c.onclick = () => {
      c.classList.add("hidden");
      const next = (this.celebrateQueue || []).shift();
      if (next) setTimeout(() => this.celebrate(...next), 200);
    };
  },

  // ---------- Boot intro ----------

  boot() {
    const boot = document.getElementById("boot");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finish = () => {
      if (boot.classList.contains("gone")) return;
      boot.classList.add("gone");
      document.body.classList.add("ready");
      this.go("home");
    };
    if (reduce) return finish();
    boot.onclick = finish;
    const steps = ["Initializing", "Loading quests", "Syncing Ascension", "Online"];
    steps.forEach((s, i) => setTimeout(() => (document.getElementById("boot-sub").textContent = s), i * 350));
    setTimeout(finish, 1500);
  },

  // ---------- Backup ----------

  initBackup() {
    document.getElementById("btn-backup").onclick = () => {
      Tribe.initSettings(); // show the current server settings
      document.getElementById("set-sound").checked = this.data.game.sound;
      document.getElementById("set-profile").value = this.data.profile.text;
      this.openSheet("backup");
    };
    document.getElementById("b-close").onclick = () => this.closeSheet("backup");
    document.getElementById("set-profile-save").onclick = () => {
      this.data.profile.text = document.getElementById("set-profile").value.trim();
      this.save();
      this.toast("The tribe knows you better now");
    };
    document.getElementById("set-sound").onchange = (e) => {
      this.data.game.sound = e.target.checked;
      this.save();
      Game.sound("tick");
    };
    document.getElementById("b-export").onclick = () => Storage.exportFile(this.data);
    document.getElementById("b-import").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        this.data = await Storage.importFile(file);
        this.save();
        this.closeSheet("backup");
        this.renderHome();
        this.toast("Backup restored");
      } catch (err) {
        this.toast(err.message || "Couldn't read that file");
      }
      e.target.value = "";
    };
  },

  start() {
    this.data = Storage.load();
    Sync.init(); // first, so it can bring in newer data from my other device
    Quests.init();
    Gym.init();
    Supps.init();
    Library.init();
    Sleep.init();
    Finance.init();
    Chef.init();
    Shop.init();
    Game.initJournal();
    Ascension.init();
    Vision.init();
    Colognes.init();
    Titles.init();
    DayPlan.init();
    Todos.init();
    Artifacts.init();
    Bets.init();
    setInterval(() => Expeditions.check(), 60000); // cavemen come home while the app is open
    this.initBackup();
    Tribe.initSettings();
    Tribe.initScreen();

    // Cards on the home screen (hunt, Ugo's briefing) are drawn later, so listen on their box.
    document.getElementById("home-extra").addEventListener("submit", (e) => {
      if (!e.target.matches("[data-decide-form]")) return;
      e.preventDefault();
      Tribe.decide(e.target.q.value);
    });
    document.getElementById("home-extra").addEventListener("click", (e) => {
      const go = e.target.closest("[data-go]");
      const close = e.target.closest("[data-act=brief-close]");
      const energy = e.target.closest("[data-energy]");
      const decide = e.target.closest("[data-decide]");
      if (decide) Tribe.decide(decide.dataset.decide);
      else if (e.target.closest("[data-sl]")) Sleep.onClick(e);
      else if (energy) Game.setEnergy(Number(energy.dataset.energy));
      else if (e.target.closest("[data-act=journal-note]")) Game.openNote();
      else if (e.target.closest("[data-act=vision]")) Vision.open();
      else if (e.target.closest("[data-act=dayplan]")) DayPlan.open(e.target.closest("[data-act=dayplan]").dataset.day);
      else if (e.target.closest("[data-act=council]")) Ascension.holdCouncil();
      else if (e.target.closest("[data-act=report-close]")) { Report.hide(); this.save(); this.renderHome(); }
      else if (e.target.closest("[data-act=exp-show]")) Expeditions.show(e.target.closest("[data-act=exp-show]").dataset.id);
      else if (close) { this.data.game.briefing.hidden = true; this.save(); this.renderHome(); }
      else if (go) this.go(go.dataset.go);
    });

    // The tab bar along the top
    this.renderTabs("home");
    document.getElementById("tabbar").addEventListener("click", (e) => {
      const t = e.target.closest("[data-tab]");
      if (t) this.go(t.dataset.tab);
    });

    document.getElementById("shell-chip").onclick = () => this.go("shop");
    document.getElementById("ascension").onclick = () => this.go("ascension");

    // Back buttons
    document.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => this.go(b.dataset.go)));
    // Tapping the dark area around a sheet closes it
    document.querySelectorAll(".sheet-wrap").forEach((w) =>
      w.addEventListener("click", (e) => e.target === w && w.classList.add("hidden")));

    // When I come back to the app (e.g. after the 4 PM reset), refresh the screen.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") this.refreshScreen();
    });

    window.addEventListener("resize", () => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => this.onResize(), 150);
    });

    this.boot();
    setTimeout(() => Game.check(), 2500); // badges earned before this version

    // Offline support (only works when served from a web address, not a local file)
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("service-worker.js");
    }
  },

  // Redraw whatever screen is showing (after the 4 PM reset, or new synced data).
  refreshScreen() {
    if (!document.body.classList.contains("ready")) return;
    if (document.body.classList.contains("wide")) return this.renderWide();
    const showing = (id) => !document.getElementById("view-" + id).classList.contains("hidden");
    if (showing("quests")) Quests.render();
    else if (showing("gym")) Gym.render();
    else if (showing("supps")) Supps.render();
    else if (showing("library")) Library.render();
    else if (showing("sleep")) Sleep.render();
    else if (showing("finance")) Finance.render();
    else if (showing("chef")) Chef.render();
    else if (showing("colognes")) Colognes.render();
    else if (showing("shop")) Shop.render();
    else if (showing("ascension")) Ascension.render();
    else if (showing("tribe")) Tribe.renderStats();
    else this.renderHome();
  },
};

// If starting fails (for example, half the files are from an older version),
// don't leave a frozen screen: offer a clean reload that fetches every file fresh.
try {
  App.start();
} catch (err) {
  console.error(err);
  const boot = document.getElementById("boot-sub");
  if (boot) boot.textContent = "Update needed · tap to reload";
  document.body.onclick = async () => {
    if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
    location.reload();
  };
}
