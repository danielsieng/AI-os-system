// modules/village.js
// The Tribe's village: a small animated scene at the top of the Tribe screen.
// Each tribe member has a hut, walks around and does its job. When an agent
// really acts for me (ticks a quest, sets gym targets...), I see it happen here.
// This file only draws. It never changes my saved data.
//
// A new tribe member needs: a spot in SPOTS, a hut in HUTS, and a work
// animation in styles.css (".villager.working.a-<agent>").

const Village = {
  // Where things stand, in % of the scene: [from left, from top]. The top
  // number is where the feet touch the ground.
  SPOTS: {
    chief: { home: [50, 60], work: [42, 76] },
    quests: { home: [19, 72], work: [30, 72] },
    gym: { home: [83, 71], work: [71, 75] },
    supps: { home: [71, 51], work: [64, 57] },
    library: { home: [33, 51], work: [39, 60] },
    scent: { home: [90, 52], work: [84, 57] },
    sleep: { home: [7, 79], work: [11, 84] },
    finance: { home: [57, 73], work: [60, 80] },
    chef: { home: [93, 74], work: [57, 86] },
  },

  // Where each hut stands [x, y], so torches can go beside it as ranks grow.
  HUT_AT: { chief: [50, 55], quests: [18, 68], gym: [83, 66], supps: [72, 48], library: [33, 47], scent: [91, 47], sleep: [6, 61], finance: [64, 63], chef: [95, 66] },
  FIRE: [50, 80],
  STROLL: [[37, 86], [62, 88], [50, 92], [26, 82], [75, 84], [58, 66], [40, 64]],
  SPEED: 10, // % of the scene per second (a slow caveman stroll)

  // The village used to be a short 4:3 scene. Now it's taller, with the old
  // camp in the upper part and a river and meadow in front. All the old spots
  // are still written in the old numbers; Y() turns them into the new scene.
  Y(y) {
    return 6 + y * 0.74;
  },

  // Tribe folk who move in as my level grows: [level, id, name].
  NEWCOMERS: [[1, "kids", "Kids by the fire"], [2, "wolf", "Wolf pup"], [3, "fisher", "Fisher"], [5, "weaver", "Hide weaver"], [8, "farm", "Root farmer"], [12, "family", "A new family hut"]],

  // Short things each caveman mumbles when nothing is going on.
  LINES: {
    chief: ["Tribe strong tonight.", "Fire warm. Good night for work.", "Me watch over all."],
    quests: ["Me carve quests in stone.", "Stone never forget.", "Tick tick. Good."],
    gym: ["Rock heavy. Me lift anyway.", "Muscle grow. Ugh!", "Bonk need protein. Mammoth?"],
    supps: ["Me mix berries. Good for you.", "Fish oil smell bad. Still good.", "Tuk grind roots. Calm roots."],
    library: ["Scroll say: small steps, big mammoth.", "Me read by fire. Hmm.", "Knowledge is sharpest spear."],
    chef: ["Rice on. Meat hot. Good.", "Four boxes. Two meals. Every night.", "No croissant! Me pack you food.", "Fire ready. Who hungry?"],
    finance: ["Pebble in, pebble out. Me count.", "Hundred pebbles a week. No more.", "Big buy? Sleep on it.", "Croissant again? Hmm."],
    sleep: ["Yaaawn. Bed by one.", "Me guard the sleep cave.", "One more episode? No. Bed.", "Sun up. Cave dark. Good."],
    scent: ["Sniff sniff. Smoke and amber.", "Wind smell like rain on rocks.", "Rare flower. Very niche."],
  },

  v: {}, // the villagers: { el, x, y, timer, hold }
  running: false,
  quiet: 0,
  talkCount: 0, // while real work is shown, nobody chit-chats until this time

  calm() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  },

  visible() {
    return !document.getElementById("view-tribe").classList.contains("hidden");
  },

  // ---------- Drawing the scene ----------

  render(el) {
    this.stop();
    const night = this.isNight();
    const stars = Sky.villageHtml(); // one star for each night I cleared every quest
    el.className = `village ${night ? "night" : "dusk"}`;
    el.innerHTML = `
      <div class="v-stars">${stars}</div>
      <div class="v-moon"></div>
      ${this.LAND}
      ${this.place("hut chief-hut", 50, 55, this.HUTS.chief)}
      ${this.place("hut quests-hut", 18, 68, this.HUTS.quests)}
      ${this.place("hut gym-hut", 83, 66, this.HUTS.gym)}
      ${this.place("prop tablet", 38, 70, this.HUTS.tablet)}
      ${this.place("prop barbell", 62, 75, this.HUTS.barbell)}
      ${this.place("hut supps-hut", 72, 48, this.HUTS.supps)}
      ${this.place("prop mortar", 68, 56, this.HUTS.mortar)}
      ${this.place("hut library-hut", 33, 47, this.HUTS.library)}
      ${this.place("prop scrolls", 43, 60, this.HUTS.scrolls)}
      ${this.place("hut scent-hut", 91, 47, this.HUTS.scent)}
      ${this.place("hut sleep-hut", 6, 61, this.HUTS.sleep)}
      ${this.place("hut finance-hut", 64, 63, this.HUTS.finance)}
      ${this.place("hut chef-hut", 95, 66, this.HUTS.chef)}
      ${this.place("prop pot", 58, 82, this.HUTS.pot)}
      ${this.place("prop incense", 84, 58, this.HUTS.incense)}
      ${this.place("prop logs", 50, 84, this.HUTS.logs)}
      ${this.worldHtml()}
      ${this.growthHtml()}
      ${Vision.villageHtml()}
      <div class="fire v-fire${App.level().level >= 20 ? " big" : ""}" style="left:${this.FIRE[0]}%;top:${this.Y(this.FIRE[1])}%" aria-hidden="true"><i></i><i></i><i></i></div>
      ${Object.keys(Tribe.AGENTS).map((a) => this.villagerHtml(a)).join("")}
      <p class="v-hint">${Tribe.enabled() ? "Tap a caveman to talk" : "The tribe is asleep"}</p>`;

    this.v = {};
    for (const a of Object.keys(Tribe.AGENTS)) {
      const vEl = el.querySelector(`.villager[data-agent="${a}"]`);
      this.v[a] = { el: vEl, x: 0, y: 0, timer: null, hold: 0 };
      this.put(a, this.SPOTS[a].home);
    }
    this.wolf = el.querySelector(".v-wolf");
    this.follow(0);
    this.start();
  },

  // ---------- The village grows with me ----------

  // Village size follows my player level.
  TIERS: [[1, "Camp"], [5, "Village"], [10, "Big village"], [20, "Legend village"]],

  // Things my best-ever streak unlocks (they stay once earned).
  UNLOCKS: [
    [3, "Fire torches"], [7, "Totem pole"], [14, "Mammoth statue"], [30, "Stone circle"],
  ],

  tier() {
    const lv = App.level().level;
    let t = this.TIERS[0];
    for (const x of this.TIERS) if (lv >= x[0]) t = x;
    return t[1];
  },

  growthHtml() {
    const best = Game.bestStreak();
    const lv = App.level().level;
    let html = "";
    if (lv >= 5) html += this.place("prop fence", 62, 45, this.HUTS.fence);
    if (lv >= 10) html += this.place("prop bunting", 62, 40, this.HUTS.bunting);
    if (best >= 3) html += this.place("prop torch", 38, 84, this.HUTS.torch) + this.place("prop torch", 62, 84, this.HUTS.torch);
    if (best >= 7) html += this.place("prop totem", 93, 86, this.HUTS.totem);
    if (best >= 14) html += this.place("prop statue", 7, 88, Game.BEAST_SVG);
    if (best >= 30) html += [[30, 90], [40, 94], [60, 94], [70, 90]].map(([x, y]) => this.place("prop stone", x, y, this.HUTS.stone)).join("");

    // Huts get torches as their caveman's rank grows (Bone rank: one, Mammoth rank: two).
    for (const [a, [x, y]] of Object.entries(this.HUT_AT)) {
      const r = Tribe.RANKS.findIndex((s) => s[1] === Tribe.rank(a).name);
      if (r >= 2) html += this.place("prop torch small", x + 9, y + 1, this.HUTS.torch);
      if (r >= 4) html += this.place("prop torch small", x - 9, y + 1, this.HUTS.torch);
    }

    // Hunt trophies on a rack, and this week's beast at the edge of the woods.
    const won = Game.g.hunts.length;
    if (won) html += `<div class="prop trophies" style="left:22%;top:${this.Y(90)}%;width:${3 + Math.min(won, 5) * 2.4}%">${this.trophySvg(Math.min(won, 5))}</div>`;
    // Monthly boss trophies: a horned skull on a pole for each boss beaten.
    const bosses = Game.g.bosses.length;
    if (bosses) html += `<div class="prop trophies" style="left:80%;top:${this.Y(93)}%;width:${3 + Math.min(bosses, 4) * 2.6}%">${this.bossTrophySvg(Math.min(bosses, 4))}</div>`;
    const h = Game.hunt();
    if (!h.won) {
      html += `<div class="prop beast" style="left:90%;top:99%">${Game.BEAST_SVG}
        <span class="beast-hp"><i style="width:${100 - (h.dmg / h.hp) * 100}%"></i></span></div>`;
    }

    // Label: village size and the next thing to unlock.
    const next = this.UNLOCKS.find(([n]) => best < n);
    const newcomer = this.NEWCOMERS.find(([n]) => lv < n);
    html += `<div class="v-tier"><span class="v-tier-main"><b>${this.tier()}</b> · Lv ${lv}</span>${next ? `<span>Next: ${next[1]} at ${next[0]}-day streak</span>` : ""}${newcomer ? `<span>Moving in at Lv ${newcomer[0]}: ${newcomer[2]}</span>` : ""}</div>`;
    return html;
  },

  // ---------- The wider world: cave wall, river, tower, market, tribe folk ----------

  worldHtml() {
    const lv = App.level().level;
    const has = (id) => this.NEWCOMERS.some(([n, x]) => x === id && lv >= n);
    const h = new Date().getHours();
    const onShift = h >= 17 || h < 10; // my night shift: the watch lantern burns
    let html = "";
    html += `<button class="v-paintings" data-act="paintings" aria-label="Cave paintings">${this.paintingsSvg()}</button>`;
    html += this.at("prop v-bridge", 50, 93, this.HUTS.bridge);
    html += this.at(`prop v-tower${onShift ? " lit" : ""}`, 95, 82, this.HUTS.tower);
    html += `<button class="prop v-stall" data-act="market" style="left:13%;top:83%" aria-label="Shell market">${this.stallSvg()}</button>`;
    if (has("kids")) html += `<div class="v-kids" style="top:${this.Y(91)}%" aria-hidden="true"><span class="kid k1">${this.folk("#c48a5e", "#3a2718", "#7a5a3a", true)}</span><span class="kid k2">${this.folk("#a86a43", "#2a1d14", "#4f6b3a", true)}</span></div>`;
    if (has("wolf")) html += `<div class="prop v-wolf" aria-hidden="true">${this.HUTS.wolf}</div>`;
    if (has("fisher")) html += this.at("prop v-fisher", 75, 98, this.HUTS.fisher);
    if (has("weaver")) html += this.at("prop v-weaver", 31, 81, this.HUTS.rack + `<span class="weaver">${this.folk("#b9784c", "#5a4030", "#8a6a48")}</span>`);
    if (has("farm")) html += this.at("prop v-farm", 15, 99.5, this.HUTS.farm);
    if (has("family")) html += this.at("hut v-family", 72, 83, this.HUTS.family);
    return html;
  },

  // A small tribe person (not an agent): skin, hair, tunic colors.
  folk(skin, hair, fur, small = false) {
    return `<svg viewBox="0 0 20 30" aria-hidden="true">
      <rect x="6.5" y="19" width="3" height="9" rx="1.4" fill="${skin}"/><rect x="10.5" y="19" width="3" height="9" rx="1.4" fill="${skin}"/>
      <path d="M4 12h12l1.5 9-2.5-1.5-2 2-2-2-2 2-2-2-2.5 1.5z" fill="${fur}"/>
      <circle cx="10" cy="${small ? 8 : 7}" r="${small ? 5.4 : 5}" fill="${skin}"/>
      <path d="M4.6 7c0-4 2.6-6 5.4-6s5.4 2 5.4 6c-1.6-2-3.4-2.6-5.4-2.6S6.2 5 4.6 7z" fill="${hair}"/>
      <circle cx="8.2" cy="${small ? 8.4 : 7.4}" r="0.8" fill="#120c07"/><circle cx="11.8" cy="${small ? 8.4 : 7.4}" r="0.8" fill="#120c07"/></svg>`;
  },

  // The cave wall paints my real story: a hand print for every 5 levels, a
  // mammoth for each hunt won, a lifter for every 5 workouts, a bear for each
  // monthly boss, a scroll for each book finished.
  paintingsCount() {
    return {
      hands: Math.min(3, 1 + Math.floor(App.level().level / 5)),
      hunts: Math.min(4, Game.g.hunts.length),
      lifts: Math.min(4, Math.floor(App.data.gym.workouts.length / 5)),
      bosses: Math.min(3, Game.g.bosses.length),
      books: Math.min(3, App.data.library.books.filter((b) => b.status === "done").length),
    };
  },

  paintingsSvg() {
    const c = this.paintingsCount();
    const G = {
      hand: `<path d="M8 19v-6l-3-4M8 13V4M10.5 13V2.5M13 13.5V3.5M15 14.5l2.5-5M8 19c3 1 6 0 7-4.5" stroke-width="1.8"/>`,
      mammoth: `<path d="M3 14c0-5 4-8 8-8s7 3 7 7v6M6 13v6M14 14v5M3 14c-2 0-2 4-1 5" stroke-width="1.6"/><path d="M4 13c-2 2-1 5 1 5" stroke-width="1.2"/>`,
      lifter: `<circle cx="10" cy="7" r="1.8"/><path d="M10 9v5M10 14l-3 5M10 14l3 5M4 4h12M7 4l3 4M13 4l-3 4M3 2.5v3M17 2.5v3" stroke-width="1.5"/>`,
      bear: `<path d="M4 17c0-6 3-9 6-9s6 3 6 9M7 9 5 5M13 9l2-4M6 17v2M14 17v2" stroke-width="1.6"/><circle cx="8.5" cy="11" r="0.8"/><circle cx="11.5" cy="11" r="0.8"/>`,
      scroll: `<path d="M5 5h10v11H5zM4 4.5h12M4 16.5h12M7 8h6M7 11h5" stroke-width="1.3"/>`,
    };
    const list = [].concat(
      Array(c.hands).fill("hand"), Array(c.hunts).fill("mammoth"), Array(c.lifts).fill("lifter"),
      Array(c.bosses).fill("bear"), Array(c.books).fill("scroll")).slice(0, 15);
    const cells = list.map((g, i) => {
      const x = (i % 5) * 20 + (Math.floor(i / 5) % 2) * 6, y = Math.floor(i / 5) * 24 + 2;
      const tilt = ((i * 37) % 13) - 6;
      return `<g transform="translate(${x} ${y}) rotate(${tilt} 10 10)" class="${g === "hand" ? "pt-hand" : ""}">${G[g]}</g>`;
    }).join("");
    return `<svg viewBox="0 0 106 74" fill="none" stroke="#d98a4a" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${cells}</svg>`;
  },

  paintingsText() {
    const c = this.paintingsCount();
    const parts = [`${c.hands} hand print${c.hands > 1 ? "s" : ""} (1 per 5 levels)`];
    if (c.hunts) parts.push(`${c.hunts} mammoth${c.hunts > 1 ? "s" : ""} hunted`);
    if (c.lifts) parts.push(`${c.lifts} lifter${c.lifts > 1 ? "s" : ""} (1 per 5 workouts)`);
    if (c.bosses) parts.push(`${c.bosses} boss${c.bosses > 1 ? "es" : ""} slain`);
    if (c.books) parts.push(`${c.books} scroll${c.books > 1 ? "s" : ""} read`);
    return `Cave wall: ${parts.join(", ")}`;
  },

  // The shell market: a stall with my real shell count on its sign.
  stallSvg() {
    return `<svg viewBox="0 0 60 50" aria-hidden="true">
      <path d="M6 22v26M54 22v26" stroke="#6b4a2c" stroke-width="3"/>
      <path d="M2 22L8 8h44l6 14z" fill="#a9876a"/>
      <path d="M8 8l-2 14M18 8l-2 14M28 8v14M38 8l2 14M48 8l2 14" stroke="#ffb547" stroke-width="3" opacity="0.7"/>
      <path d="M2 22q4 4 8 0q4 4 8 0q4 4 8 0q4 4 8 0q4 4 8 0q4 4 8 0q4 4 8 0" fill="#8a6a48"/>
      <rect x="8" y="34" width="44" height="12" rx="2" fill="#6b4a2c"/>
      <circle cx="16" cy="33" r="3" fill="#f2e2c4"/><circle cx="23" cy="32.5" r="2.6" fill="#ffd9a0"/><circle cx="30" cy="33" r="3" fill="#f2e2c4"/><circle cx="37" cy="32.5" r="2.4" fill="#ffd9a0"/><circle cx="44" cy="33" r="3" fill="#f2e2c4"/>
      <rect x="18" y="-3" width="24" height="10" rx="2" fill="#2a1d14" stroke="#ffb547" stroke-width="1"/>
      <text x="30" y="4.6" font-size="7" font-weight="700" text-anchor="middle" fill="#ffb547" font-family="ui-monospace, monospace">${Shop.balance()}</text>
    </svg>`;
  },

  bossTrophySvg(n) {
    const poles = Array.from({ length: n }, (_, i) => {
      const x = 8 + i * 12;
      return `<path d="M${x} 30V14" stroke="#6b4a2c" stroke-width="2.4"/>
        <path d="M${x - 5} 8c-2-4-1-6 1-6M${x + 5} 8c2-4 1-6-1-6" stroke="#f2ead8" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <ellipse cx="${x}" cy="10" rx="5" ry="4.5" fill="#e8e0cc"/>
        <circle cx="${x - 2}" cy="10" r="1.1" fill="#ff5a7a"/><circle cx="${x + 2}" cy="10" r="1.1" fill="#ff5a7a"/>`;
    }).join("");
    return `<svg viewBox="0 0 ${4 + n * 12} 32" aria-hidden="true">${poles}</svg>`;
  },

  trophySvg(n) {
    const tusks = Array.from({ length: n }, (_, i) => `<path d="M${8 + i * 10} 22c0-10 4-15 9-17" stroke="#f2ead8" stroke-width="3" fill="none" stroke-linecap="round"/>`).join("");
    return `<svg viewBox="0 0 ${16 + n * 10} 30" aria-hidden="true"><rect x="2" y="22" width="${12 + n * 10}" height="4" rx="2" fill="#6b4a2c"/>${tusks}</svg>`;
  },

  isNight() {
    const h = new Date().getHours();
    return h >= 18 || h < 7;
  },

  place(cls, x, y, svg) {
    return `<div class="${cls}" style="left:${x}%;top:${this.Y(y)}%">${svg}</div>`;
  },

  // Like place(), but in the new scene's numbers (for the river and meadow).
  at(cls, x, y, svg, extra = "") {
    return `<div class="${cls}" style="left:${x}%;top:${y}%"${extra}>${svg}</div>`;
  },

  villagerHtml(a) {
    const look = this.LOOK[a];
    const selected = Tribe.selected === a ? " selected" : "";
    return `
      <button class="villager a-${a}${selected}${Expeditions.trip(a) ? " away" : ""}" data-agent="${a}" style="--c:${Tribe.AGENTS[a].color}" aria-label="Talk to ${esc(Tribe.name(a))}">
        <span class="v-bubble"></span>
        <span class="v-body">
          <span class="v-rock">${this.ROCK}</span>
          <span class="v-head">${Tribe.FACES[a]}</span>
          ${this.bodySvg(look)}
        </span>
        <span class="v-name">${esc(Tribe.name(a))}</span>
      </button>`;
  },

  // Body below the face: fur tunic, two arms, two legs and the agent's tool.
  bodySvg({ skin, fur, tool }) {
    return `<svg class="v-torso" viewBox="0 0 36 30" aria-hidden="true">
      <g class="leg l1"><rect x="11" y="15" width="5" height="11" rx="2" fill="${skin}"/><rect x="9" y="24.5" width="8" height="3.5" rx="1.7" fill="#3a2718"/></g>
      <g class="leg l2"><rect x="20" y="15" width="5" height="11" rx="2" fill="${skin}"/><rect x="19" y="24.5" width="8" height="3.5" rx="1.7" fill="#3a2718"/></g>
      <g class="arm a2"><rect x="3" y="1" width="5" height="13" rx="2.5" fill="${skin}"/></g>
      <path d="M7 0h22l3 17-3-2-3 3-3-2-3 3-3-2-3 3-3-2-3 3-3-3-3 2z" fill="${fur}"/>
      <path d="M10 5l3 3M21 4l3 3M15 10l2 2M24 11l2 2" stroke="rgba(0,0,0,.25)" stroke-width="1.2" stroke-linecap="round"/>
      <g class="arm a1"><rect x="28" y="1" width="5" height="13" rx="2.5" fill="${skin}"/>${tool}</g>
    </svg>`;
  },

  LOOK: {
    chief: { skin: "#c98a5a", fur: "#7a5a3a", tool: `<path d="M31 14L34 -16" stroke="#6b4a2c" stroke-width="2.4" stroke-linecap="round"/><circle cx="34.3" cy="-17" r="3" fill="var(--c)" class="v-glow"/>` },
    quests: { skin: "#b9784c", fur: "#3b4a3f", tool: `<path d="M30.5 13l2 -9" stroke="#d8b98a" stroke-width="2" stroke-linecap="round"/><circle cx="32.6" cy="3.6" r="1.4" fill="var(--c)" class="v-glow"/>` },
    supps: { skin: "#c48a5e", fur: "#4f6b3a", tool: `<path d="M30.5 13l1.5 -8" stroke="#9a8f86" stroke-width="3" stroke-linecap="round"/><circle cx="31" cy="15" r="2.4" fill="#8a6a48"/>` },
    library: { skin: "#b98258", fur: "#4a3f5e", tool: `<rect x="29" y="5" width="6" height="10" rx="1.5" fill="#d8c39a"/><path d="M30.5 8h3M30.5 11h3" stroke="var(--c)" stroke-width="1"/>` },
    scent: { skin: "#c08a5f", fur: "#6a3f5a", tool: `<rect x="29.5" y="6" width="5" height="8" rx="1.6" fill="var(--c)" opacity="0.85"/><rect x="30.7" y="3.6" width="2.6" height="2.8" fill="#3a3a44"/>` },
    chef: { skin: "#c98a5a", fur: "#8a4f34", tool: `<path d="M30.5 13l2 -10" stroke="#9a6a3c" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="32.8" cy="2.4" rx="2.4" ry="3" fill="#9a6a3c"/>` },
    finance: { skin: "#b37a4e", fur: "#5b5a3a", tool: `<circle cx="32" cy="9" r="3.6" fill="#8a8478"/><circle cx="30.5" cy="4.5" r="2.6" fill="var(--c)"/>` },
    sleep: { skin: "#c08a60", fur: "#3e4a5e", tool: `<circle cx="32" cy="4" r="3.4" fill="var(--c)" class="v-glow"/><path d="M33.5 1.5a3 3 0 1 0 1.5 4.5" fill="#3e4a5e"/>` },
    gym: { skin: "#a86a43", fur: "#8a5a3c", tool: `<path d="M30.5 13l3 -11" stroke="#f2ead8" stroke-width="3.4" stroke-linecap="round"/><circle cx="33.8" cy="1.5" r="2.6" fill="#f2ead8"/>` },
  },

  ROCK: `<svg viewBox="0 0 40 20" aria-hidden="true"><rect x="2" y="8" width="36" height="3.5" rx="1.7" fill="#8a5a3c"/><ellipse cx="5" cy="10" rx="5" ry="8" fill="#77716b"/><ellipse cx="35" cy="10" rx="5" ry="8" fill="#77716b"/></svg>`,

  // ---------- Moving the cavemen ----------

  // Jump straight to a spot (no walking).
  put(a, [x, y]) {
    const v = this.v[a];
    v.x = x; v.y = y;
    v.el.style.transition = "none";
    v.el.style.left = x + "%";
    v.el.style.top = this.Y(y) + "%";
    v.el.style.zIndex = Math.round(y);
    if (a === "chief") this.follow(0);
  },

  // The wolf pup trots after the Chief, a little behind him.
  follow(secs) {
    const c = this.v.chief;
    if (!this.wolf || !c) return;
    const side = c.el.classList.contains("left") ? 6 : -6;
    this.wolf.style.transition = secs ? `left ${secs}s linear 0.4s, top ${secs}s linear 0.4s` : "none";
    this.wolf.style.left = (c.x + side) + "%";
    this.wolf.style.top = (this.Y(c.y) + 1) + "%";
    this.wolf.style.zIndex = Math.round(c.y) + 1;
    this.wolf.classList.toggle("left", side > 0);
    this.wolf.classList.toggle("trot", secs > 0);
    clearTimeout(this.wolfTimer);
    if (secs) this.wolfTimer = setTimeout(() => this.wolf && this.wolf.classList.remove("trot"), (secs + 0.4) * 1000);
  },

  // Walk to a spot, then call "then".
  walk(a, [x, y], then) {
    const v = this.v[a];
    if (!v) return;
    clearTimeout(v.timer);
    const dx = x - v.x, dy = y - v.y;
    const secs = Math.hypot(dx, dy * 0.8) / this.SPEED;
    if (this.calm() || secs < 0.15) {
      this.put(a, [x, y]);
      v.timer = setTimeout(() => then && then(), 50);
      return;
    }
    this.mode(a, "walking");
    if (Math.abs(dx) > 1) v.el.classList.toggle("left", dx < 0);
    v.el.style.transition = `left ${secs}s linear, top ${secs}s linear`;
    v.el.style.left = x + "%";
    v.el.style.top = this.Y(y) + "%";
    v.el.style.zIndex = Math.round(Math.max(y, v.y));
    v.x = x; v.y = y;
    if (a === "chief") this.follow(secs);
    v.timer = setTimeout(() => {
      v.el.style.zIndex = Math.round(y);
      this.mode(a, "");
      then && then();
    }, secs * 1000);
  },

  mode(a, m) {
    const el = this.v[a].el;
    el.classList.remove("walking", "working", "sleeping", "talking");
    if (m) el.classList.add(m);
  },

  // Show a speech bubble for a while ("ms" = 0 keeps it until changed).
  say(a, text, ms = 4000) {
    const v = this.v[a];
    if (!v) return;
    const b = v.el.querySelector(".v-bubble");
    clearTimeout(v.sayTimer);
    b.textContent = text.length > 70 ? text.slice(0, 68) + "…" : text;
    // Near the left or right edge, the bubble leans inward so it isn't cut off.
    b.classList.toggle("edge-r", v.x > 80);
    b.classList.toggle("edge-l", v.x < 20);
    b.classList.toggle("show", Boolean(text));
    // The newest bubble goes on top of everything else.
    v.el.style.zIndex = text ? 150 + (++this.talkCount % 50) : Math.round(v.y);
    const hide = () => { b.classList.remove("show"); v.el.style.zIndex = Math.round(v.y); };
    if (text && ms) v.sayTimer = setTimeout(hide, ms);
  },

  // ---------- Everyday life (when nobody's talking to them) ----------

  start() {
    this.running = true;
    for (const a of Object.keys(this.v)) {
      if (!Tribe.enabled()) {
        // No server yet: the tribe sleeps by its huts.
        this.mode(a, "sleeping");
        this.say(a, "Zzz", 0);
      } else {
        this.v[a].timer = setTimeout(() => this.life(a), 400 + Math.random() * 1500);
      }
    }
  },

  stop() {
    this.running = false;
    for (const v of Object.values(this.v)) { clearTimeout(v.timer); clearTimeout(v.sayTimer); }
  },

  // Pick the next everyday thing to do, then do it.
  life(a) {
    const v = this.v[a];
    if (!this.running || !v) return;
    if (!this.visible()) return this.stop();
    // Busy with a real job (or the app is in the background): check again soon.
    if (Date.now() < v.hold || document.hidden) {
      v.timer = setTimeout(() => this.life(a), 1500);
      return;
    }
    const again = (secs) => { v.timer = setTimeout(() => this.life(a), secs * 1000); };
    const roll = Math.random();
    const spots = this.SPOTS[a];

    if (this.calm()) {
      // Reduce Motion: stand at the work spot, no walking around.
      this.put(a, spots.work);
      return;
    }
    if (roll < 0.45) {
      // Do my job at my work spot.
      this.walk(a, spots.work, () => {
        this.mode(a, "working");
        if (this.chatty() && Math.random() < 0.5) this.say(a, Math.random() < 0.5 ? Tribe.status(a) : this.pick(this.LINES[a]), 3500);
        again(5 + Math.random() * 5);
      });
    } else if (roll < 0.7) {
      // Stroll around the camp.
      this.walk(a, this.pick(this.STROLL), () => again(2 + Math.random() * 3));
    } else if (roll < 0.85) {
      // Warm up by the fire.
      const side = Math.random() < 0.5 ? -1 : 1;
      this.walk(a, [this.FIRE[0] + side * (9 + Math.random() * 4), this.FIRE[1] + 2 + Math.random() * 4], () => {
        this.v[a].el.classList.toggle("left", side > 0);
        if (this.chatty() && Math.random() < 0.4) this.say(a, this.pick(this.LINES[a]), 3000);
        again(4 + Math.random() * 4);
      });
    } else if (a === "chief") {
      // The Chief checks on someone's hut.
      const who = this.pick(Object.keys(this.SPOTS).filter((x) => x !== "chief"));
      const [x, y] = this.SPOTS[who].work;
      this.walk(a, [x + (x < 50 ? 7 : -7), y + 3], () => {
        if (this.chatty()) {
          this.say(a, `${Tribe.name(who)}! Work good?`, 2500);
          setTimeout(() => this.chatty() && this.say(who, "Ugh! Yes Chief.", 2500), 1200);
        }
        again(4);
      });
    } else {
      // Go home for a bit.
      this.walk(a, spots.home, () => again(3 + Math.random() * 3));
    }
  },

  chatty() {
    return Date.now() > this.quiet;
  },

  pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  },

  // ---------- Real work: called by the Tribe when an agent acts ----------

  // Do a job in front of my hut for a few seconds, with a bubble.
  job(a, text, secs = 5) {
    const v = this.v[a];
    if (!this.running || !v) return;
    v.hold = Date.now() + secs * 1000 + 8000;
    this.walk(a, this.SPOTS[a].work, () => {
      this.mode(a, "working");
      this.say(a, text, secs * 1000);
      v.timer = setTimeout(() => this.life(a), secs * 1000);
    });
    if (text) this.say(a, text, secs * 1000 + 3000);
  },

  // Something happened in a chat. Show it in the village.
  react(item) {
    if (!this.running || !Tribe.enabled()) return;
    this.quiet = Date.now() + 10000;
    const a = item.agent;
    if (item.kind === "order") {
      // The Chief walks over to give the order.
      const c = this.v.chief;
      const [x, y] = this.SPOTS[a].work;
      c.hold = Date.now() + 12000;
      this.walk("chief", [x + (x < 50 ? 14 : -14), y + 4], () => {
        this.mode("chief", "talking");
        this.say("chief", `${Tribe.name(a)}! ${item.text}`, 4500);
        c.timer = setTimeout(() => this.life("chief"), 5000);
      });
      this.job(a, "Ugh! On it, Chief.", 4);
    } else if (item.kind === "action") {
      this.job(a, item.denied ? "Ugh. Okay, me stop." : item.text, 5);
    } else if (item.kind === "ask") {
      this.job(a, "Need your OK!", 6);
    } else if (item.kind === "agent" && this.v[a]) {
      this.v[a].hold = Date.now() + 6000;
      this.mode(a, "talking");
      this.say(a, item.text.split("\n")[0], 5000);
    }
  },

  // An agent starts or stops thinking.
  thinking(a, on) {
    if (!this.running || !this.v[a]) return;
    this.quiet = Date.now() + 10000;
    if (on) {
      this.v[a].hold = Date.now() + 60000;
      this.mode(a, "talking");
      this.say(a, "Hmm… me think…", 0);
    } else {
      this.v[a].hold = Date.now() + 4000;
    }
  },

  // ---------- The drawings (original, simple SVG) ----------

  // Sky glow, far mountains, pine trees and the ground.
  // The land, in the new scene's numbers: far mountains, the painted cliff
  // with its waterfall, the camp ground, the river and the meadow.
  LAND: `<svg class="v-land" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 35 L9 26 L17 31 L27 19 L39 29 L51 23 L61 30 L73 18 L85 27 L100 22 V100 H0Z" fill="#111a30"/>
    <path d="M0 21 L7 17 L16 18 L23 22 L27 28 L28 50 L0 50Z" fill="#2c2733"/>
    <path d="M1.5 27 L24 26.5 L25.5 46 L1 46.5Z" fill="#37313f"/>
    <path d="M24 22 L27 28" stroke="#4a4352" stroke-width="0.6"/>
    <path class="v-falls" d="M26.3 27 V49" stroke="#a8dcff" stroke-width="1.4" stroke-dasharray="1.6 1.4" opacity="0.8"/>
    <path d="M0 44 Q20 39.5 42 41.5 T100 40 V100 H0Z" fill="#142226"/>
    <ellipse cx="26.5" cy="49.5" rx="4" ry="1.3" fill="#1e4a66" opacity="0.9"/>
    <path d="M0 47.5 Q30 43.5 60 45.5 T100 45 V100 H0Z" fill="#17291f"/>
    <ellipse cx="50" cy="69.5" rx="34" ry="9" fill="#2a241b" opacity="0.75"/>
    <path d="M47 76 Q48 82 50 86 M53 76 Q52 82 50 86" stroke="#2a241b" stroke-width="2.2" opacity="0.5" fill="none"/>
    <path d="M0 85.5 Q25 82.5 50 86 T100 84.5 V91.5 Q75 94.5 50 90.5 T0 93Z" fill="#123049"/>
    <path class="v-ripple" d="M4 87.5 Q24 85.5 44 88.3 M56 88.3 Q76 86 96 87.2 M10 90.6 Q30 89 40 90.2 M62 90.2 Q80 89.6 92 89.8" stroke="#5fb4e0" stroke-width="0.45" fill="none" opacity="0.7" stroke-dasharray="3 4"/>
    <path d="M0 93 Q50 89.5 100 91.5 V100 H0Z" fill="#1b3224"/>
    <path d="M30 44.5 L33 36 L36 44.5Z M86 43 L89.5 33 L93 43Z M93 44 L96 36 L99 44Z M2 56 L5 48 L8 56Z" fill="#0e1a16"/>
  </svg>`,

  HUTS: {
    // Chief: a big tent of hides, poles out the top, tusk arch at the door.
    chief: `<svg viewBox="0 0 100 90" aria-hidden="true">
      <path d="M41 1L57 24M59 1L43 24M50 -2V20" stroke="#6b4a2c" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M50 12L6 88H94Z" fill="#8a6a48"/>
      <path d="M50 12L28 88M50 12L72 88" stroke="#6e5236" stroke-width="1.4"/>
      <path d="M18 70l11-2 2 9-12 1zM64 52l8-1 2 8-9 1z" fill="#9c7b55" stroke="#5e4529" stroke-width="0.8" stroke-dasharray="2 1.5"/>
      <path d="M39 88Q50 46 61 88Z" fill="#2a1a0e"/>
      <path class="door" d="M42 88Q50 56 58 88Z" fill="#ffb547" opacity="0.75"/>
      <path d="M33 88Q34 54 50 50M67 88Q66 54 50 50" stroke="#f3ead6" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path d="M57 4l10 3-10 3z" fill="#ffb547"/>
    </svg>`,
    // Quest keeper: a round stone hut with glowing tally marks over the door.
    quests: `<svg viewBox="0 0 100 80" aria-hidden="true">
      <path d="M8 78Q8 22 50 17Q92 22 92 78Z" fill="#59606b"/>
      <path d="M12 64H88M10 48Q50 41 90 48M20 33Q50 26 80 33M30 48v16M60 48v16M45 33v15M75 33v15M22 64v14M52 64v14M80 64v14" stroke="#3f454e" stroke-width="1.8" fill="none"/>
      <path d="M24 26Q50 4 76 26Q50 17 24 26Z" fill="#4a6b3f"/>
      <path d="M37 78V58Q50 44 63 58V78Z" fill="#0b1a18"/>
      <path class="door" d="M41 78V60Q50 50 59 60V78Z" fill="#3cf2c8" opacity="0.5"/>
      <path class="door" d="M41 40v7M45 40v7M49 40v7M53 40v7M40 46l15-5" stroke="#3cf2c8" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`,
    // Gym brute: a cave in a big rock, fire glow inside, tusks on top.
    gym: `<svg viewBox="0 0 110 80" aria-hidden="true">
      <path d="M2 78Q4 30 30 22Q48 2 72 13Q100 18 108 78Z" fill="#4b4540"/>
      <path d="M30 22Q40 30 36 44M72 13Q67 28 80 36M92 40Q86 50 96 60" stroke="#3a3531" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M33 78Q35 42 56 40Q77 42 79 78Z" fill="#120c0a"/>
      <ellipse class="door" cx="56" cy="72" rx="17" ry="8" fill="#ff7a59" opacity="0.5"/>
      <path d="M40 22Q34 10 44 4M72 22Q78 10 68 4" stroke="#f2ead8" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    </svg>`,
    // Medicine man: a wooden hut with a leafy roof and herbs drying by the door.
    supps: `<svg viewBox="0 0 100 90" aria-hidden="true">
      <rect x="18" y="40" width="64" height="48" rx="5" fill="#6b5240"/>
      <path d="M18 52h64M18 64h64M18 76h64" stroke="#56412f" stroke-width="1.6"/>
      <path d="M4 48Q50 -6 96 48Q50 30 4 48Z" fill="#5d7f3e"/>
      <path d="M10 44q5 6 10 0q5 6 10 0q5 6 10 0q5 6 10 0q5 6 10 0q5 6 10 0q5 6 10 0q5 6 10 0" fill="#4c6a32"/>
      <path d="M50 4v-6" stroke="#6b4a2c" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M40 88V66Q50 55 60 66V88Z" fill="#14100c"/>
      <path class="door" d="M43 88V68Q50 60 57 68V88Z" fill="#a6e36b" opacity="0.5"/>
      <path d="M25 50v8M29 50v6M71 50v8M75 50v6" stroke="#8fbf5a" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="25" cy="59" r="1.6" fill="#b07ae0"/><circle cx="71" cy="59" r="1.6" fill="#b07ae0"/>
    </svg>`,
    // Tuk's stone bowl with berries and herbs.
    mortar: `<svg viewBox="0 0 30 22" aria-hidden="true">
      <path d="M3 8h24q-1 13-12 13T3 8z" fill="#77716b"/>
      <ellipse cx="15" cy="8" rx="12" ry="3" fill="#5a544d"/>
      <circle class="door" cx="12" cy="7.4" r="2" fill="#b07ae0"/><circle class="door" cx="17.5" cy="7" r="1.8" fill="#a6e36b"/>
    </svg>`,
    // Lore keeper: a hollow tree-stump hut full of bark scrolls.
    library: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M16 98V30Q16 14 50 12Q84 14 84 30V98Z" fill="#5e4632"/>
      <path d="M24 98V36M36 98V28M64 98V28M76 98V36" stroke="#4c3827" stroke-width="2"/>
      <ellipse cx="50" cy="22" rx="36" ry="12" fill="#7a5c42"/>
      <ellipse cx="50" cy="22" rx="28" ry="8" fill="#4c3827"/>
      <path d="M50 22c-4-5-1-9 3-12M44 22c-6-3-6-8-3-12" stroke="#5d7f3e" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M38 98V70Q50 58 62 70V98Z" fill="#120d0a"/>
      <path class="door" d="M41 98V72Q50 63 59 72V98Z" fill="#b39dff" opacity="0.5"/>
      <rect x="22" y="48" width="14" height="10" rx="2" fill="#d8c39a"/><rect x="64" y="46" width="14" height="10" rx="2" fill="#d8c39a"/>
      <path class="door" d="M25 51h8M25 54h6M67 49h8M67 52h6" stroke="#b39dff" stroke-width="1.4"/>
    </svg>`,
    // Sleep keeper: a low hide tent with the flap drawn shut (dark inside, by
    // day) and a crescent moon painted on it.
    sleep: `<svg viewBox="0 0 100 70" aria-hidden="true">
      <path d="M4 68Q14 20 50 10Q86 20 96 68Z" fill="#4b5568"/>
      <path d="M50 10L28 68M50 10L72 68M18 46Q50 38 82 46" stroke="#3a4253" stroke-width="2" fill="none"/>
      <path d="M50 10l-4-8M50 10l4-8" stroke="#6b4a2c" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M38 68Q42 44 50 40Q58 44 62 68Z" fill="#141821"/>
      <path class="door" d="M42 68Q45 50 50 47Q55 50 58 68Z" fill="#8fc1e8" opacity="0.35"/>
      <path class="door" d="M30 30a7 7 0 1 0 8 9a6 6 0 0 1-8-9z" fill="#8fc1e8"/>
      <circle cx="68" cy="28" r="1.2" fill="#e6e0d2"/><circle cx="74" cy="34" r="0.9" fill="#e6e0d2"/>
    </svg>`,
    // Fire cook: an open-sided cook shelter on poles, smoke hole, a smoked fish hanging.
    chef: `<svg viewBox="0 0 80 80" aria-hidden="true">
      <path d="M12 78V34M68 78V34" stroke="#6b4a2c" stroke-width="4"/>
      <path d="M2 38L40 8l38 30Z" fill="#8a6a48"/>
      <path d="M10 34L40 12l30 22" stroke="#6b4a2c" stroke-width="2" fill="none"/>
      <path d="M36 12h8v-6h-8z" fill="#3a2a1d"/>
      <path class="door" d="M40 4c-3-4 2-6 0-10" stroke="#d8cfc0" stroke-width="2" fill="none" opacity="0.6"/>
      <path d="M30 40v10M50 40v12" stroke="#5a3f27" stroke-width="1.2"/>
      <path d="M26 50q4-4 8 0q-4 4-8 0zM46 52q4-4 8 0q-4 4-8 0z" fill="#c08a5a"/>
      <rect x="16" y="66" width="48" height="10" rx="3" fill="#5a544d"/>
      <path class="door" d="M28 66q3-7 6 0M40 66q3-9 6 0" fill="#f0c08a" opacity="0.7"/>
    </svg>`,
    // Sizz's cooking pot by the fire.
    pot: `<svg viewBox="0 0 30 24" aria-hidden="true">
      <path d="M3 9h24q-1 13-12 13T3 9z" fill="#3a3531"/>
      <ellipse cx="15" cy="9" rx="12" ry="3" fill="#56504a"/>
      <path class="door" d="M10 6c-2-3 1-4 0-6M17 6c-2-3 1-4 0-6" stroke="#d8cfc0" stroke-width="1.4" fill="none" opacity="0.6"/>
    </svg>`,
    // Money keeper: a low stone hut with a flat counting rock out front,
    // piles of pebbles and tally marks on the wall.
    finance: `<svg viewBox="0 0 100 70" aria-hidden="true">
      <path d="M10 68V30Q10 16 50 14Q90 16 90 30V68Z" fill="#6a665c"/>
      <path d="M10 42h80M10 56h80M30 30v12M60 30v12M45 42v14M75 42v14M22 56v12M52 56v12" stroke="#57534a" stroke-width="1.8"/>
      <path d="M4 32Q50 0 96 32Q50 20 4 32Z" fill="#7d6a46"/>
      <path d="M40 68V52Q50 42 60 52V68Z" fill="#14120d"/>
      <path class="door" d="M43 68V54Q50 47 57 54V68Z" fill="#b8c97a" opacity="0.45"/>
      <path class="door" d="M66 36v8M70 36v8M74 36v8M78 36v8M64 42l16-4" stroke="#b8c97a" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="18" cy="64" r="3" fill="#a9a39a"/><circle cx="23" cy="65" r="2.6" fill="#b8c97a"/><circle cx="20.5" cy="60" r="2.4" fill="#a9a39a"/>
    </svg>`,
    // Mook's reading rock with a pile of scrolls.
    scrolls: `<svg viewBox="0 0 34 20" aria-hidden="true">
      <path d="M2 19Q4 9 17 8Q30 9 32 19Z" fill="#6e6a66"/>
      <rect x="7" y="4" width="12" height="5" rx="2.5" fill="#d8c39a"/><rect x="15" y="1" width="12" height="5" rx="2.5" fill="#e6d4ae"/>
      <path class="door" d="M18 3.5h7" stroke="#b39dff" stroke-width="1.2"/>
    </svg>`,
    // Growth decorations.
    fence: `<svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 6H200" stroke="#5a3f27" stroke-width="1.6"/>
      ${Array.from({ length: 21 }, (_, i) => `<path d="M${i * 10} 12V2l1.5-2 1.5 2v10" fill="#6b4a2c"/>`).join("")}
    </svg>`,
    bunting: `<svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 2Q100 12 200 2" stroke="#8a6a48" stroke-width="1" fill="none"/>
      ${Array.from({ length: 13 }, (_, i) => { const x = 8 + i * 15; const y = 2 + 10 * (1 - ((x - 100) / 100) ** 2) * 0.9; return `<path d="M${x - 4} ${y}h8l-4 7z" fill="${["#ffb547", "#3cf2c8", "#ff7a59", "#a6e36b", "#b39dff"][i % 5]}"/>`; }).join("")}
    </svg>`,
    torch: `<svg viewBox="0 0 12 40" aria-hidden="true">
      <rect x="5" y="12" width="2.4" height="28" rx="1" fill="#6b4a2c"/>
      <path class="torch-flame" d="M6.2 1C9 5 10 8 10 10a3.8 3.8 0 0 1-7.6 0C2.4 7 4 5 6.2 1z" fill="#ffb547"/>
    </svg>`,
    totem: `<svg viewBox="0 0 24 70" aria-hidden="true">
      <rect x="6" y="8" width="12" height="62" fill="#7a5c42"/>
      <path d="M0 14h24l-4 6H4z" fill="#ffb547"/>
      <circle cx="9.5" cy="28" r="2" fill="#3cf2c8"/><circle cx="14.5" cy="28" r="2" fill="#3cf2c8"/><path d="M9 34h6" stroke="#2a1d14" stroke-width="2"/>
      <circle cx="9.5" cy="46" r="2" fill="#ff7a59"/><circle cx="14.5" cy="46" r="2" fill="#ff7a59"/><path d="M8 52q4 3 8 0" stroke="#2a1d14" stroke-width="2" fill="none"/>
      <path d="M12 0l5 8H7z" fill="#a6e36b"/>
    </svg>`,
    stone: `<svg viewBox="0 0 14 24" aria-hidden="true"><path d="M2 24L3 4Q7 0 11 4L12 24Z" fill="#6c7380"/><path class="door" d="M5 10h4M5 14h3" stroke="#3cf2c8" stroke-width="1.2"/></svg>`,
    // Kran's stone tablet where he carves my quests.
    tablet: `<svg viewBox="0 0 30 40" aria-hidden="true">
      <path d="M5 39L3 7Q15 0 27 7L25 39Z" fill="#6c7380"/>
      <path class="door" d="M8 13h14M8 19h11M8 25h14M8 31h8" stroke="#3cf2c8" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    // Bonk's log barbell with stone weights.
    barbell: `<svg viewBox="0 0 50 24" aria-hidden="true">
      <rect x="6" y="11" width="38" height="4" rx="2" fill="#8a5a3c"/>
      <ellipse cx="8" cy="13" rx="6" ry="9" fill="#6e6a66"/><ellipse cx="42" cy="13" rx="6" ry="9" fill="#6e6a66"/>
    </svg>`,
    // Scent tracker: a round clay hut with flower bundles drying under the eaves.
    scent: `<svg viewBox="0 0 90 80" aria-hidden="true">
      <path d="M6 78Q4 26 45 20Q86 26 84 78Z" fill="#8a5d4a"/>
      <path d="M14 52Q45 40 76 52M10 66Q45 54 80 66" stroke="#74493a" stroke-width="1.6" fill="none"/>
      <path d="M2 34Q45 -4 88 34Q45 22 2 34Z" fill="#a9876a"/>
      <path d="M45 6v-6" stroke="#6b4a2c" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M33 78V58Q45 46 57 58V78Z" fill="#160f0c"/>
      <path class="door" d="M36 78V60Q45 51 54 60V78Z" fill="#f28fb0" opacity="0.5"/>
      <path d="M17 34v9M25 32v8M65 32v8M73 34v9" stroke="#5d7f3e" stroke-width="2" stroke-linecap="round"/>
      <circle cx="17" cy="44" r="2.4" fill="#f28fb0"/><circle cx="25" cy="41" r="2.2" fill="#ffd36b"/>
      <circle cx="65" cy="41" r="2.2" fill="#c7a0ff"/><circle cx="73" cy="44" r="2.4" fill="#f28fb0"/>
    </svg>`,
    // Snuk's clay incense pot, with smoke curling up.
    incense: `<svg viewBox="0 0 24 34" aria-hidden="true">
      <path class="smoke" d="M12 20c-3-4 3-6 0-10s3-6 0-9" stroke="#d8d0e0" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.6"/>
      <path d="M3 22h18l-2 10H5z" fill="#8a5d4a"/><ellipse cx="12" cy="22" rx="9" ry="2.4" fill="#6b4536"/>
      <circle class="door" cx="12" cy="21.4" r="1.6" fill="#ffb547"/>
    </svg>`,
    // A log bridge over the river (seen from the camp, going down to the meadow).
    bridge: `<svg viewBox="0 0 30 24" aria-hidden="true">
      <path d="M5 2h20l2 20H3z" fill="#6b4a2c"/>
      <path d="M4.6 6h20.8M4.2 10h21.6M3.8 14h22.4M3.4 18h23.2" stroke="#4a3220" stroke-width="1.2"/>
      <path d="M3 1v22M27 1v22" stroke="#8a6a48" stroke-width="1.8"/>
    </svg>`,
    // The night-watch tower: its lantern burns while I'm on my night shift.
    tower: `<svg viewBox="0 0 30 70" aria-hidden="true">
      <path d="M6 70L10 22M24 70L20 22M8 50h14M9 36h12M7 60l14-24M23 60L9 36" stroke="#6b4a2c" stroke-width="2"/>
      <rect x="4" y="18" width="22" height="5" fill="#7a5c42"/>
      <path d="M2 18L15 5l13 13z" fill="#8a6a48"/>
      <rect x="12" y="10" width="6" height="7" rx="1" fill="#3a2a1c"/>
      <circle class="lantern" cx="15" cy="13.5" r="2.4" fill="#ffb547"/>
    </svg>`,
    // A wolf pup.
    wolf: `<svg viewBox="0 0 30 20" aria-hidden="true">
      <path d="M5 11c0-4 4-6 10-6s9 2 10 5l3-1-1 4-2 0c0 3-1 5-3 5v-3h-3v3h-2v-3H10v3H8v-3c-2 0-3-2-3-4z" fill="#8a8f99"/>
      <path d="M5 11c-2-1-4-1-5 1 2 0 3 1 4 2z" fill="#8a8f99"/>
      <path d="M24 5l1-4 2 4zM27 6l2-3v4z" fill="#6c717a"/>
      <circle cx="26" cy="8" r="0.9" fill="#120c07"/><circle cx="29" cy="10" r="0.9" fill="#120c07"/>
    </svg>`,
    // A fisher sitting on the meadow bank, back to me, line in the river.
    fisher: `<svg viewBox="0 0 40 34" aria-hidden="true">
      <path d="M22 18L36 2" stroke="#8a6a48" stroke-width="1.4" stroke-linecap="round"/>
      <path class="line" d="M36 2Q37 8 34 12" stroke="#d8d0e0" stroke-width="0.5" fill="none"/>
      <circle class="bob" cx="34" cy="12" r="1.2" fill="#ff7a59"/>
      <ellipse cx="18" cy="31" rx="10" ry="3" fill="#6e6a66"/>
      <path d="M11 30c0-8 3-12 7-12s7 4 7 12z" fill="#4f6b3a"/>
      <circle cx="18" cy="15" r="4.6" fill="#b9784c"/>
      <path d="M13.4 15c0-4 2-6 4.6-6s4.6 2 4.6 6c-1-1.2-2.6-2-4.6-2s-3.6.8-4.6 2z" fill="#2a1d14"/>
    </svg>`,
    // A rack of hides drying, for the weaver.
    rack: `<svg viewBox="0 0 34 30" aria-hidden="true">
      <path d="M3 30V3M31 30V3M1 4h32" stroke="#6b4a2c" stroke-width="2"/>
      <path d="M6 4h9l-1 14-3.5 3-3.5-3z" fill="#a9876a"/><path d="M18 4h10l-1 12-4 4-4-4z" fill="#8a5d4a"/>
    </svg>`,
    // Rows of roots and herbs in the meadow.
    farm: `<svg viewBox="0 0 60 14" aria-hidden="true">
      <path d="M2 13h56M2 9h56M2 5h56" stroke="#3a2a1c" stroke-width="2.4"/>
      ${Array.from({ length: 15 }, (_, i) => `<path d="M${4 + i * 3.8} ${i % 3 === 0 ? 4 : i % 3 === 1 ? 8 : 12}l1-3 1 3" stroke="#6fbf5a" stroke-width="1" fill="none"/>`).join("")}
    </svg>`,
    // A second family's hide hut (moves in at level 12).
    family: `<svg viewBox="0 0 60 44" aria-hidden="true">
      <path d="M30 4L4 44h52z" fill="#7a5c42"/><path d="M30 4L18 44M30 4l12 40" stroke="#5e4529" stroke-width="1"/>
      <path d="M24 44Q30 26 36 44Z" fill="#1c130c"/><path class="door" d="M26 44Q30 32 34 44Z" fill="#ffb547" opacity="0.5"/>
      <path d="M27 0l6 8M33 0l-6 8" stroke="#6b4a2c" stroke-width="1.6"/>
    </svg>`,
    // An empty plot: the next module's tribe member will build here.
    plot: `<svg viewBox="0 0 40 30" aria-hidden="true">
      <ellipse cx="20" cy="25" rx="18" ry="4.5" fill="none" stroke="#5a544d" stroke-width="1.6" stroke-dasharray="3 3"/>
      <rect x="18.5" y="8" width="3" height="18" fill="#6b4a2c"/>
      <rect x="7" y="3" width="26" height="9" rx="1.5" fill="#8a6a48"/>
      <text x="20" y="9.8" font-size="6.5" font-weight="700" text-anchor="middle" fill="#2a1d14" font-family="sans-serif">SOON</text>
    </svg>`,
    // Logs to sit on around the fire.
    logs: `<svg viewBox="0 0 60 14" aria-hidden="true">
      <rect x="0" y="6" width="16" height="6" rx="3" fill="#5a3a22"/><rect x="44" y="6" width="16" height="6" rx="3" fill="#5a3a22"/>
      <circle cx="3" cy="9" r="2" fill="#8a6a48"/><circle cx="57" cy="9" r="2" fill="#8a6a48"/>
    </svg>`,
  },
};
