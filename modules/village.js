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
  },
  FIRE: [50, 80],
  STROLL: [[37, 86], [62, 88], [50, 92], [26, 82], [75, 84], [58, 66], [40, 64]],
  SPEED: 10, // % of the scene per second (a slow caveman stroll)

  // Short things each caveman mumbles when nothing is going on.
  LINES: {
    chief: ["Tribe strong tonight.", "Fire warm. Good night for work.", "Me watch over all."],
    quests: ["Me carve quests in stone.", "Stone never forget.", "Tick tick. Good."],
    gym: ["Rock heavy. Me lift anyway.", "Muscle grow. Ugh!", "Bonk need protein. Mammoth?"],
    supps: ["Me mix berries. Good for you.", "Fish oil smell bad. Still good.", "Tuk grind roots. Calm roots."],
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
    const stars = night
      ? Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${(i * 53) % 38}%;--d:${(i % 5) * 0.7}s"></i>`).join("")
      : "";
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
      ${this.place("prop plot", 33, 47, this.HUTS.plot)}
      ${this.place("prop logs", 50, 84, this.HUTS.logs)}
      <div class="fire v-fire" style="left:${this.FIRE[0]}%;top:${this.FIRE[1]}%" aria-hidden="true"><i></i><i></i><i></i></div>
      ${Object.keys(Tribe.AGENTS).map((a) => this.villagerHtml(a)).join("")}
      <p class="v-hint">${Tribe.enabled() ? "Tap a caveman to talk" : "The tribe is asleep"}</p>`;

    this.v = {};
    for (const a of Object.keys(Tribe.AGENTS)) {
      const vEl = el.querySelector(`.villager[data-agent="${a}"]`);
      this.v[a] = { el: vEl, x: 0, y: 0, timer: null, hold: 0 };
      this.put(a, this.SPOTS[a].home);
    }
    this.start();
  },

  isNight() {
    const h = new Date().getHours();
    return h >= 18 || h < 7;
  },

  place(cls, x, y, svg) {
    return `<div class="${cls}" style="left:${x}%;top:${y}%">${svg}</div>`;
  },

  villagerHtml(a) {
    const look = this.LOOK[a];
    const selected = Tribe.selected === a ? " selected" : "";
    return `
      <button class="villager a-${a}${selected}" data-agent="${a}" style="--c:${Tribe.AGENTS[a].color}" aria-label="Talk to ${esc(Tribe.name(a))}">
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
    v.el.style.top = y + "%";
    v.el.style.zIndex = Math.round(y);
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
    v.el.style.top = y + "%";
    v.el.style.zIndex = Math.round(Math.max(y, v.y));
    v.x = x; v.y = y;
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
  LAND: `<svg class="v-land" viewBox="0 0 100 75" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 34 L10 24 L18 30 L28 18 L40 30 L52 22 L62 31 L74 17 L86 28 L100 21 V75 H0Z" fill="#111a30"/>
    <path d="M0 40 Q20 33 42 37 T100 35 V75 H0Z" fill="#142226"/>
    <path d="M0 44 Q30 39 60 42 T100 41 V75 H0Z" fill="#17291f"/>
    <ellipse cx="50" cy="61" rx="34" ry="12" fill="#2a241b" opacity="0.75"/>
    <path d="M3 44 L7 32 L11 44Z M8 45 L12 30 L16 45Z M89 43 L93 30 L97 43Z M85 44 L88 35 L91 44Z" fill="#0e1a16"/>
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
