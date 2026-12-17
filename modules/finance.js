// modules/finance.js
// Finance: my personal money (the shop is separate). No bank connection.
//   - Fun money: $100 a week (eating out, random stuff and cash I take out),
//     Monday to Sunday by my 4 PM day. Groceries and bills don't count.
//   - Quick spends and cash withdrawals: amount + what + category.
//   - Weekly card statement: paste it or pick the bank's CSV file, the app
//     sorts each line, I check it, then it's added.
//   - Wait-a-day rule: anything over $50 goes on a "sleep on it" list and can
//     only be marked bought the next day.
// My tribe member here is Pebbo, the Money keeper.

const Finance = {
  CATS: {
    eat: { name: "Eating out", fun: true },
    random: { name: "Random", fun: true },
    cash: { name: "Cash", fun: true },
    groceries: { name: "Groceries", fun: false },
    bills: { name: "Bills & gas", fun: false },
  },
  LET_GO_XP: 5, // let a wished-for buy go (Mindset)
  UNDER_CAP_XP: 25, // a whole week under my fun money cap (Mindset)
  draft: null, // the card statement being checked before it's added

  get f() {
    return App.data.finance;
  },

  money(n) {
    const v = Math.round(Math.abs(Number(n)) * 100) / 100;
    return (Number(n) < 0 ? "-$" : "$") + (Number.isInteger(v) ? v : v.toFixed(2));
  },

  // ---------- Weeks ----------

  weekOf(day) {
    return Game.weekDays(day)[0];
  },

  inWeek(week) {
    const days = Game.weekDays(week);
    return this.f.entries.filter((e) => days.includes(e.day));
  },

  funSpent(week = this.weekOf(Day.key())) {
    return this.inWeek(week).filter((e) => this.CATS[e.cat]?.fun).reduce((a, e) => a + e.amount, 0);
  },

  funLeft() {
    return this.f.cap - this.funSpent();
  },

  daysLeft() {
    const days = Game.weekDays();
    return days.length - days.indexOf(Day.key());
  },

  byCat(week = this.weekOf(Day.key())) {
    const out = {};
    for (const e of this.inWeek(week)) out[e.cat] = (out[e.cat] || 0) + e.amount;
    return out;
  },

  // ---------- Spending ----------

  add({ amount, what, cat, source = "quick", day = Day.key(), ref = null }) {
    amount = Math.round(Math.abs(Number(amount)) * 100) / 100;
    if (!(amount > 0 && amount < 100000)) throw new Error("Amount must be a number above 0");
    if (!this.CATS[cat]) throw new Error("Category must be eat, random, cash, groceries or bills");
    const e = { id: "m" + Date.now() + Math.floor(Math.random() * 1000), day, amount, what: String(what || "").trim().slice(0, 60), cat, source, ref };
    this.f.entries.push(e);
    return e;
  },

  remove(id) {
    this.f.entries = this.f.entries.filter((e) => e.id !== id);
  },

  // ---------- Sleep on it ----------

  // Can be bought once the day it was added has passed (after the next 4 PM reset).
  ready(w) {
    return Day.key() > w.day;
  },

  wait(what, price) {
    price = Math.round(Math.abs(Number(price)) * 100) / 100;
    if (!String(what || "").trim()) throw new Error("Say what it is");
    if (!(price > 0)) throw new Error("Price must be above 0");
    const w = { id: "w" + Date.now(), what: String(what).trim().slice(0, 60), price, day: Day.key(), added: Date.now() };
    this.f.waits.push(w);
    return w;
  },

  // Bought it after sleeping on it: it becomes a Random spend.
  bought(id) {
    const w = this.f.waits.find((x) => x.id === id);
    if (!w) throw new Error("Not on the list");
    if (!this.ready(w)) throw new Error(`Wait a day: you can buy it after ${this.readyText(w)}`);
    this.f.waits = this.f.waits.filter((x) => x.id !== id);
    return this.add({ amount: w.price, what: w.what, cat: "random", source: "waited" });
  },

  // Decided I don't need it: small Mindset XP for the win.
  letGo(id) {
    const w = this.f.waits.find((x) => x.id === id);
    if (!w) throw new Error("Not on the list");
    this.f.waits = this.f.waits.filter((x) => x.id !== id);
    this.giveXp("letgo", this.LET_GO_XP, w.what);
    return w;
  },

  readyText(w) {
    const [y, m, d] = w.day.split("-").map(Number);
    const at = new Date(y, m - 1, d + 1, Day.RESET_HOUR);
    return at.toLocaleString([], { weekday: "short", hour: "numeric" });
  },

  giveXp(kind, xp, note = "") {
    const day = Quests.today();
    day.money = (day.money || []).concat({ kind, xp, stat: "mind", note });
    App.toast(`+${xp} XP`);
  },

  // Once per week: if last week stayed under the cap (and I logged anything), bonus XP.
  checkWeek() {
    const last = this.weekOf(Day.previous(Game.weekDays()[0]));
    if (this.f.rewarded.includes(last) || !this.inWeek(last).length) return;
    this.f.rewarded.push(last);
    if (this.funSpent(last) <= this.f.cap) {
      this.giveXp("week", this.UNDER_CAP_XP, last);
      App.save();
    }
  },

  // ---------- Card statement ----------

  // Words that tell me what a line on the statement was.
  GUESS: [
    ["bills", /netflix|spotify|hulu|disney|max\.com|hbo|youtube ?premium|apple\.com|icloud|google \*|verizon|at&t|att\*|t-mobile|tmobile|comcast|xfinity|spectrum|insurance|geico|progressive|state farm|rent|electric|energy|water|utility|planet fitness|gym|membership|subscription|phone|shell oil|chevron|exxon|mobil|valero|speedway|fuel|gasoline/i],
    ["groceries", /walmart|wal-mart|kroger|h-e-b|heb |costco|aldi|trader joe|whole foods|safeway|publix|sprouts|grocery|market|h mart|99 ranch|food lion|winco|meijer|sam'?s club/i],
    ["eat", /mcdonald|starbucks|dunkin|chick-fil|chipotle|taco|burger|wendy|subway|pizza|domino|doordash|uber ?eats|grubhub|postmates|kfc|popeyes|panda|sushi|ramen|pho|thai|cafe|coffee|grill|kitchen|restaurant|diner|bbq|wings|7-eleven|7 eleven|circle k|quiktrip|qt |wawa|sheetz|racetrac|buc-ee|energy drink/i],
  ],

  guess(text) {
    for (const [cat, re] of this.GUESS) if (re.test(text)) return cat;
    return "random";
  },

  // Split one CSV line, keeping commas inside "quotes".
  splitCsv(line) {
    const out = [];
    let cur = "", q = false;
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === "," && !q) { out.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  },

  // A date in a statement ("12/14", "12/14/2026", "2026-12-14", "Dec 14") -> day key.
  toDay(text) {
    const t = String(text).trim();
    let y, m, d;
    let x = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (x) [y, m, d] = [x[1], x[2], x[3]].map(Number);
    else if ((x = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/))) {
      [m, d] = [Number(x[1]), Number(x[2])];
      y = x[3] ? Number(x[3].length === 2 ? "20" + x[3] : x[3]) : null;
    } else if ((x = t.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2})(?:,? (\d{4}))?/))) {
      m = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(x[1].toLowerCase()) / 3 + 1;
      d = Number(x[2]);
      y = x[3] ? Number(x[3]) : null;
      if (m < 1) return null;
    } else return null;
    if (!y) {
      // No year: the most recent such date that isn't in the future.
      const now = new Date();
      y = now.getFullYear();
      if (new Date(y, m - 1, d) > now) y -= 1;
    }
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  },

  toAmount(text) {
    const t = String(text).replace(/[$\s]/g, "").replace(/,/g, "");
    if (!/^[-+(]?\d+(\.\d{1,2})?\)?$/.test(t)) return null;
    const n = Number(t.replace(/[()+]/g, ""));
    return t.startsWith("(") ? -Math.abs(n) : n;
  },

  // Read a statement (CSV file or text pasted from the bank) into lines to check.
  // Payments, refunds and credits are left out: only money I spent counts.
  parse(text) {
    const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const rows = [];
    let cols = null;
    for (const line of lines) {
      const cells = line.includes(",") ? this.splitCsv(line) : null;
      if (cells && !cols && cells.some((c) => /date/i.test(c)) && cells.some((c) => /amount|debit/i.test(c))) {
        const find = (re) => cells.findIndex((c) => re.test(c));
        cols = { date: find(/date/i), desc: find(/desc|merchant|payee|name|details|memo/i), amount: find(/^amount|amount$|debit/i), credit: find(/credit/i) };
        continue;
      }
      let day, desc, amount;
      if (cells && cols) {
        day = this.toDay(cells[cols.date] || "");
        desc = cells[cols.desc] || "";
        amount = this.toAmount(cells[cols.amount] || "");
        if (amount === null && cols.credit >= 0) continue; // a credit line
      } else if (cells) {
        day = this.toDay(cells.find((c) => this.toDay(c)) || "");
        const nums = cells.map((c) => this.toAmount(c)).filter((n) => n !== null);
        amount = nums.length ? nums[nums.length - 1] : null;
        desc = cells.filter((c) => !this.toDay(c) && this.toAmount(c) === null).sort((a, b) => b.length - a.length)[0] || "";
      } else {
        // Pasted text: "12/14  STARBUCKS #123  6.45"
        const m = line.match(/^(\S+(?: \d{1,2}(?:, \d{4})?)?)\s+(.+?)\s+(-?\(?\$?-?[\d,]+\.\d{2}\)?)$/);
        if (!m) continue;
        day = this.toDay(m[1]);
        desc = m[2];
        amount = this.toAmount(m[3]);
      }
      if (!day || amount === null || amount === 0) continue;
      if (/payment|thank you|refund|credit|deposit|interest|transfer from|cashback/i.test(desc)) continue;
      rows.push({ day, what: desc.replace(/\s+/g, " ").slice(0, 60), amount: Math.abs(amount), cat: this.guess(desc), sign: Math.sign(amount) });
    }
    // Most statements show spending all one sign. If both signs show up, the
    // smaller group is refunds or payments, so leave it out.
    const neg = rows.filter((r) => r.sign < 0).length, pos = rows.length - neg;
    const keep = neg && pos ? (neg > pos ? -1 : 1) : 0;
    return rows.filter((r) => !keep || r.sign === keep).map((r) => ({ ...r, ref: `${r.day}|${r.amount}|${r.what}`, dupe: this.f.entries.some((e) => e.ref === `${r.day}|${r.amount}|${r.what}`) }));
  },

  addStatement(rows) {
    let n = 0;
    for (const r of rows) {
      if (r.dupe || r.skip) continue;
      this.add({ amount: r.amount, what: r.what, cat: r.cat, source: "card", day: r.day, ref: r.ref });
      n++;
    }
    return n;
  },

  // ---------- For the tile, home card and the tribe ----------

  statusText() {
    const left = this.funLeft();
    return left >= 0 ? `${this.money(left)} fun left` : `${this.money(-left)} over`;
  },

  context() {
    const week = this.weekOf(Day.key());
    const cats = this.byCat(week);
    const lastWeek = this.weekOf(Day.previous(Game.weekDays()[0]));
    return {
      rules: `Fun money cap $${this.f.cap} a week (eating out, random, cash withdrawals; not groceries or bills). Anything over $${this.f.waitOver}: wait a day (sleep on it list). Personal money only, the shop is separate. No bank connection.`,
      funMoneyLeftThisWeek: this.money(this.funLeft()),
      funSpentThisWeek: this.money(this.funSpent()),
      daysLeftThisWeek: this.daysLeft(),
      thisWeekByCategory: Object.fromEntries(Object.entries(cats).map(([c, v]) => [this.CATS[c].name, this.money(v)])),
      groceryBudgetPerWeek: this.money(this.f.food),
      groceriesLeftThisWeek: this.money(this.f.food - (cats.groceries || 0)),
      lastWeekFunSpent: this.money(this.funSpent(lastWeek)),
      thisWeekSpends: this.inWeek(week).slice(-25).map((e) => ({ id: e.id, day: Day.label(e.day), amount: e.amount, what: e.what || undefined, category: e.cat })),
      sleepOnItList: this.f.waits.map((w) => ({ id: w.id, what: w.what, price: w.price, canBuyNow: this.ready(w), canBuyFrom: this.readyText(w) })),
    };
  },

  homeHtml() {
    const left = this.funLeft();
    const pct = Math.max(0, Math.min(100, (left / this.f.cap) * 100));
    const ready = this.f.waits.filter((w) => this.ready(w)).length;
    return `<button class="panel fi-home" data-go="finance">
      <span class="label fi-c">Fun money · ${this.daysLeft()} day${this.daysLeft() === 1 ? "" : "s"} left</span>
      <b>${left >= 0 ? `${this.money(left)} left of ${this.money(this.f.cap)}` : `${this.money(-left)} over the ${this.money(this.f.cap)} cap`}</b>
      <span class="bar thin"><i style="width:${pct}%;background:var(--pebble)"></i></span>
      ${ready ? `<span class="small dim">${ready} thing${ready > 1 ? "s" : ""} slept on, ready to decide</span>` : ""}
    </button>`;
  },

  // ---------- Drawing ----------

  init() {
    for (const id of ["view-finance", "fi-sheet"]) document.getElementById(id).addEventListener("click", (e) => this.onClick(e));
    document.getElementById("fi-sheet").addEventListener("submit", (e) => { e.preventDefault(); this.onSubmit(e.target); });
    document.getElementById("fi-sheet").addEventListener("change", (e) => {
      if (e.target.id === "fi-file" && e.target.files[0]) e.target.files[0].text().then((t) => this.check(t));
    });
  },

  onClick(e) {
    const b = e.target.closest("[data-fi]");
    if (!b) return;
    const d = b.dataset;
    try {
      switch (d.fi) {
        case "spend": return this.openSpend(d.cat || "eat");
        case "cat": return this.pickCat(d.cat);
        case "wait-add": return this.openWait();
        case "statement": return this.openStatement();
        case "row-cat": {
          const r = this.draft[Number(d.i)];
          const keys = Object.keys(this.CATS).filter((c) => c !== "cash");
          r.cat = keys[(keys.indexOf(r.cat) + 1) % keys.length];
          return this.drawDraft();
        }
        case "row-skip": this.draft[Number(d.i)].skip = !this.draft[Number(d.i)].skip; return this.drawDraft();
        case "save-statement": {
          const n = this.addStatement(this.draft);
          App.closeSheet("fi-sheet");
          App.toast(`Added ${n} line${n === 1 ? "" : "s"} from your card`);
          break;
        }
        case "bought": this.bought(d.id); App.toast("Logged. You slept on it."); break;
        case "letgo": this.letGo(d.id); break;
        case "del":
          if (this.armed !== d.id) { this.armed = d.id; return this.render(); } // second tap deletes
          this.remove(d.id);
          this.armed = null;
          break;
        case "close": return App.closeSheet("fi-sheet");
        default: return;
      }
    } catch (err) {
      return App.toast(err.message);
    }
    App.save();
    this.refresh();
  },

  // Forms in the sheet: a spend, or a "sleep on it" item.
  onSubmit(form) {
    const val = (n) => form.querySelector(`[name=${n}]`)?.value;
    try {
      if (form.id === "fi-spend") {
        const amount = Number(val("amount"));
        const cat = val("cat");
        // Over $50 on fun stuff: offer to sleep on it first.
        if (this.CATS[cat]?.fun && cat !== "cash" && amount > this.f.waitOver && !form.dataset.sure) {
          form.dataset.sure = "1";
          form.querySelector(".fi-warn").innerHTML = `Over ${this.money(this.f.waitOver)}. Sleep on it? <button type="button" class="sl-btn small" data-fi="to-wait">Sleep on it</button> or tap Log it again if you already bought it.`;
          form.querySelector("[data-fi=to-wait]").onclick = () => {
            this.wait(val("what") || "Something", amount);
            App.closeSheet("fi-sheet"); App.save(); this.refresh();
            App.toast("On the sleep-on-it list");
          };
          return;
        }
        this.add({ amount, what: val("what"), cat });
        App.toast(`${this.money(amount)} logged · ${this.statusText()}`);
      } else if (form.id === "fi-wait") {
        const w = this.wait(val("what"), val("price"));
        App.toast(`Sleep on it. Decide after ${this.readyText(w)}`);
      } else if (form.id === "fi-paste") {
        return this.check(val("text"));
      }
    } catch (err) {
      return App.toast(err.message);
    }
    App.closeSheet("fi-sheet");
    App.save();
    this.refresh();
  },

  refresh() {
    const showing = (id) => !document.getElementById("view-" + id).classList.contains("hidden");
    if (showing("finance")) this.render();
    if (showing("home")) Tribe.redrawHomeExtra();
  },

  sheet(html) {
    document.getElementById("fi-sheet-body").innerHTML = html;
    App.openSheet("fi-sheet");
  },

  catChips(on, list = Object.keys(this.CATS)) {
    return `<div class="sl-row wrap">${list.map((c) => `<button type="button" class="sl-btn small fi-btn${c === on ? "" : " ghost"}" data-fi="cat" data-cat="${c}">${this.CATS[c].name}</button>`).join("")}</div>`;
  },

  pickCat(cat) {
    const form = document.getElementById("fi-spend");
    if (!form) return;
    form.querySelector("[name=cat]").value = cat;
    form.querySelectorAll("[data-fi=cat]").forEach((b) => b.classList.toggle("ghost", b.dataset.cat !== cat));
  },

  openSpend(cat) {
    this.sheet(`<form id="fi-spend">
      <div class="label">Log a spend</div>
      <label>Amount ($)<input name="amount" type="number" inputmode="decimal" step="0.01" min="0.01" required placeholder="12.50"></label>
      <label>What (optional)<input name="what" maxlength="60" placeholder="${cat === "cash" ? "Cash for the week" : "Ramen with friends"}"></label>
      <input type="hidden" name="cat" value="${cat}">
      ${this.catChips(cat)}
      <p class="small fi-warn"></p>
      <div class="sheet-actions col"><button class="btn" type="submit">Log it</button><button class="btn ghost" type="button" data-fi="close">Cancel</button></div>
    </form>`);
    setTimeout(() => document.querySelector("#fi-spend [name=amount]").focus(), 50);
  },

  openWait() {
    this.sheet(`<form id="fi-wait">
      <div class="label">Sleep on it</div>
      <p class="small dim">Anything over ${this.money(this.f.waitOver)}: put it here and decide tomorrow (after 4 PM).</p>
      <label>What is it?<input name="what" maxlength="60" required placeholder="New headphones"></label>
      <label>Price ($)<input name="price" type="number" inputmode="decimal" step="0.01" min="0.01" required></label>
      <div class="sheet-actions col"><button class="btn" type="submit">Sleep on it</button><button class="btn ghost" type="button" data-fi="close">Cancel</button></div>
    </form>`);
  },

  openStatement() {
    this.sheet(`<form id="fi-paste">
      <div class="label">Weekly card statement</div>
      <p class="small dim">Download the CSV file from your bank's website and pick it here, or copy the list of charges and paste it below. It stays on your devices. Payments and refunds are left out.</p>
      <label class="btn ghost file-btn">Pick a CSV file<input type="file" id="fi-file" accept=".csv,.txt,text/csv,text/plain"></label>
      <label>Or paste the charges<textarea name="text" rows="6" placeholder="12/14  STARBUCKS #1234  6.45"></textarea></label>
      <div class="sheet-actions col"><button class="btn" type="submit">Read it</button><button class="btn ghost" type="button" data-fi="close">Cancel</button></div>
    </form>`);
  },

  // Show what was read so I can fix categories before it's added.
  check(text) {
    this.draft = this.parse(text);
    if (!this.draft.length) return App.toast("Couldn't find any charges in that. Try the CSV file.");
    this.drawDraft();
  },

  drawDraft() {
    const rows = this.draft;
    const fresh = rows.filter((r) => !r.dupe && !r.skip);
    const fun = fresh.filter((r) => this.CATS[r.cat].fun).reduce((a, r) => a + r.amount, 0);
    this.sheet(`<div class="label">Check your card</div>
      <p class="small dim">Tap a category to change it. Tap ✕ to leave a line out. Fun money in this: <b>${this.money(fun)}</b>.</p>
      <div class="fi-draft">${rows.map((r, i) => `
        <div class="fi-row${r.dupe || r.skip ? " off" : ""}">
          <span class="small">${Day.label(r.day)}<br><span class="dim">${esc(r.what)}</span></span>
          <b class="mono small">${this.money(r.amount)}</b>
          ${r.dupe ? `<span class="small dim">already in</span>` : `<button class="sl-btn small fi-btn${this.CATS[r.cat].fun ? "" : " ghost"}" data-fi="row-cat" data-i="${i}">${this.CATS[r.cat].name}</button>
          <button class="q-edit" data-fi="row-skip" data-i="${i}" aria-label="Leave out">${r.skip ? "↺" : "✕"}</button>`}
        </div>`).join("")}</div>
      <div class="sheet-actions col"><button class="btn" data-fi="save-statement"${fresh.length ? "" : " disabled"}>Add ${fresh.length} line${fresh.length === 1 ? "" : "s"}</button><button class="btn ghost" data-fi="close">Cancel</button></div>`);
  },

  render() {
    this.checkWeek();
    const view = document.getElementById("view-finance");
    const left = this.funLeft();
    const spent = this.funSpent();
    const pct = Math.max(0, Math.min(100, (spent / this.f.cap) * 100));
    const cats = this.byCat();
    const weekEntries = this.inWeek(this.weekOf(Day.key())).slice().reverse();

    const waits = this.f.waits.map((w) => `
      <div class="fi-wait">
        <span><b>${esc(w.what)}</b><br><span class="small dim">${this.money(w.price)} · ${this.ready(w) ? "slept on it, decide now" : `decide after ${this.readyText(w)}`}</span></span>
        <button class="sl-btn small fi-btn" data-fi="bought" data-id="${w.id}"${this.ready(w) ? "" : " disabled"}>Bought</button>
        <button class="sl-btn small fi-btn ghost" data-fi="letgo" data-id="${w.id}">Let it go</button>
      </div>`).join("") || `<p class="small dim">Nothing waiting. Want something over ${this.money(this.f.waitOver)}? Put it here first.</p>`;

    const list = weekEntries.map((e) => `
      <div class="fi-entry">
        <span><span class="small">${esc(e.what || this.CATS[e.cat].name)}</span><br><span class="small dim">${Day.label(e.day)} · ${this.CATS[e.cat].name}${e.source === "card" ? " · card" : ""}</span></span>
        <b class="mono">${this.money(e.amount)}</b>
        <button class="q-edit${this.armed === e.id ? " armed" : ""}" data-fi="del" data-id="${e.id}" aria-label="Delete">${this.armed === e.id ? "Sure?" : "✕"}</button>
      </div>`).join("") || `<p class="small dim">Nothing logged this week yet.</p>`;

    // The last 4 weeks of fun money, as bars against the cap.
    const weeks = [3, 2, 1, 0].map((n) => {
      let k = Game.weekDays()[0];
      for (let i = 0; i < n * 7; i++) k = Day.previous(k);
      const v = this.funSpent(k);
      return `<span class="fi-wk${v > this.f.cap ? " over" : ""}"><i style="height:${Math.min(100, (v / this.f.cap) * 100)}%"></i><small>${n ? `${n}w ago` : "now"}</small><small class="mono">${this.money(Math.round(v))}</small></span>`;
    }).join("");

    view.innerHTML = `
      <header class="top">
        <button class="back" data-go="home" aria-label="Back">&lsaquo;</button>
        <div class="top-mid"><div class="label">Finance</div><div class="date">My money, not the shop's</div></div>
        <span class="spacer"></span>
      </header>
      <section class="panel fi-week">
        <span class="label dim">Fun money this week</span>
        <b class="sl-big">${left >= 0 ? `${this.money(left)} left` : `${this.money(-left)} over`}</b>
        <span class="bar"><i style="width:${pct}%;background:${left >= 0 ? "var(--pebble)" : "var(--blood)"}"></i></span>
        <span class="small dim">${this.money(spent)} of ${this.money(this.f.cap)} · ${this.daysLeft()} day${this.daysLeft() === 1 ? "" : "s"} left (resets Monday)</span>
        <span class="small">${["eat", "random", "cash"].map((c) => `${this.CATS[c].name} ${this.money(cats[c] || 0)}`).join(" · ")}</span>
        <span class="small dim">Not fun money: groceries ${this.money(cats.groceries || 0)} of ${this.money(this.f.food)} · bills ${this.money(cats.bills || 0)}</span>
        <div class="sl-row wrap">
          <button class="sl-btn fi-btn" data-fi="spend" data-cat="eat">+ Spend</button>
          <button class="sl-btn fi-btn ghost" data-fi="spend" data-cat="cash">+ Cash out</button>
          <button class="sl-btn fi-btn ghost" data-fi="statement">Card statement</button>
        </div>
      </section>
      <div class="coach-box" id="coach-finance"></div>
      <h3 class="section-title">Sleep on it</h3>
      <section class="panel fi-list">${waits}<button class="link-btn" data-fi="wait-add">+ Something I want</button></section>
      <h3 class="section-title">This week</h3>
      <section class="panel fi-list">${list}</section>
      <h3 class="section-title">Last 4 weeks</h3>
      <section class="panel fi-weeks">${weeks}</section>
      <p class="dim small center">+${this.UNDER_CAP_XP} Mindset XP for a week under the cap · +${this.LET_GO_XP} for letting a wish go</p>`;
    view.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => App.go(b.dataset.go)));
    Tribe.mount("finance", document.getElementById("coach-finance"));
  },
};
