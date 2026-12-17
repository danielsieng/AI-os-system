// modules/chef.js
// The Chef: each week, 4 high-protein, mostly Asian-style dishes that cover
// my two meals a day (the one I pack for work and the one before bed), one
// shopping list that fits my grocery money (set in Finance), and a prep order
// I can finish in about an hour before a shift (two short cook nights a week).
// Works without the tribe server (it picks from the starter dishes below);
// with the server, Sizz can write a fresh plan.
// My tribe member here is Sizz, the Fire cook.

const Chef = {
  PORTIONS: 4, // each dish makes 4 meal-prep boxes; 4 dishes = 16 boxes, enough for 14 meals
  // Starter dishes. Prices are rough US store prices (Dec 2026), protein is per box.
  // Pantry items (rice, sauces) last weeks, so they're listed apart.
  DISHES: [
    { id: "teriyaki", name: "Chicken teriyaki rice bowls", protein: 42, mins: 30,
      buy: [["Chicken thighs, boneless", "2.5 lb", 7.5], ["Broccoli", "2 heads", 4]],
      pantry: ["Rice", "Soy sauce", "Honey", "Garlic", "Ginger"],
      steps: ["Cut chicken in bites, brown it hot", "Add soy, honey, garlic and ginger, cook down sticky", "Steam broccoli on top for the last 4 minutes"] },
    { id: "bulgogi", name: "Beef bulgogi bowls", protein: 40, mins: 20,
      buy: [["Ground beef 93% lean", "2 lb", 12], ["Green onions", "1 bunch", 1]],
      pantry: ["Rice", "Soy sauce", "Brown sugar", "Garlic", "Sesame oil"],
      steps: ["Brown the beef, drain the fat", "Add soy, sugar, garlic and sesame oil", "Top with green onion"] },
    { id: "friedrice", name: "Chicken and egg fried rice", protein: 40, mins: 25,
      buy: [["Chicken breast", "1.5 lb", 5.5], ["Eggs", "1 dozen", 4], ["Frozen peas and carrots", "1 bag", 2]],
      pantry: ["Rice (cooked, cold is best)", "Soy sauce", "Garlic"],
      steps: ["Dice chicken and cook it through, set aside", "Scramble 8 eggs in the same pan", "Add rice, peas and carrots, soy and the chicken back in, fry hot"] },
    { id: "basil", name: "Thai basil chicken", protein: 38, mins: 20,
      buy: [["Ground chicken", "2 lb", 8], ["Fresh basil", "1 pack", 2.5], ["Bell peppers", "2", 2.5]],
      pantry: ["Rice", "Fish sauce", "Soy sauce", "Garlic", "Chili flakes"],
      steps: ["Fry garlic and chili 30 seconds", "Add chicken, break it up and brown", "Add peppers, fish sauce and soy, then the basil at the end"] },
    { id: "pork", name: "Ginger-garlic pork stir fry", protein: 40, mins: 25,
      buy: [["Pork loin", "2 lb", 6], ["Onion", "1", 1], ["Snap peas or green beans", "1 bag", 3]],
      pantry: ["Rice", "Soy sauce", "Ginger", "Garlic", "Cornstarch"],
      steps: ["Slice pork thin, toss with a spoon of cornstarch", "Sear in two batches so it browns", "Add onion, peas, ginger, garlic and soy, cook 3 minutes"] },
    { id: "mapo", name: "Tofu and pork mapo-style bowls", protein: 34, mins: 20,
      buy: [["Firm tofu", "2 blocks", 5], ["Ground pork", "1 lb", 4.5], ["Green onions", "1 bunch", 1]],
      pantry: ["Rice", "Chili garlic sauce", "Soy sauce", "Cornstarch"],
      steps: ["Brown the pork", "Add chili garlic sauce, soy and a cup of water", "Add tofu cubes, simmer 5 minutes, thicken with cornstarch"] },
    { id: "katsu", name: "Baked chicken katsu with cabbage", protein: 45, mins: 30,
      buy: [["Chicken breast", "2 lb", 7], ["Panko crumbs", "1 box", 3], ["Shredded cabbage", "1 bag", 2.5]],
      pantry: ["Rice", "Eggs (2)", "Katsu or BBQ sauce"],
      steps: ["Oven at 425°F", "Dip chicken in egg, then panko, bake 20 minutes", "Slice, box with rice and cabbage"] },
    { id: "beefbroc", name: "Beef and broccoli", protein: 40, mins: 25,
      buy: [["Sirloin steak", "1.75 lb", 14], ["Broccoli", "2 heads", 4]],
      pantry: ["Rice", "Soy sauce", "Oyster sauce", "Garlic", "Cornstarch"],
      steps: ["Slice beef thin, toss with cornstarch", "Sear fast in batches", "Add broccoli, oyster sauce, soy and garlic, cook until glossy"] },
  ],

  get c() {
    return App.data.chef;
  },

  week() {
    return Game.weekDays()[0];
  },

  dish(id) {
    return this.c.plan?.dishes.find((d) => d.id === id) || this.DISHES.find((d) => d.id === id);
  },

  // ---------- Making a plan ----------

  // A new week gets a new plan by itself, rotating through the starter dishes.
  ensure() {
    if (!this.c.plan || this.c.plan.week !== this.week()) this.makePlan();
  },

  // Pick 4 dishes (rotating each week), then swap the priciest for cheaper ones
  // until the shopping list fits my grocery money.
  makePlan(dishes = null) {
    const all = this.DISHES;
    if (!dishes) {
      const n = Math.floor(Game.toDate(this.week()).getTime() / (7 * 864e5)) + (this.c.shuffle || 0);
      dishes = [0, 1, 2, 3].map((i) => all[(n * 3 + i * 2) % all.length]);
      dishes = dishes.filter((d, i) => dishes.findIndex((x) => x.id === d.id) === i);
      for (const d of all) if (dishes.length < 4 && !dishes.includes(d)) dishes.push(d);
      const cost = (list) => list.reduce((a, d) => a + d.buy.reduce((b, x) => b + x[2], 0), 0);
      const budget = App.data.finance.food;
      for (let tries = 0; cost(dishes) > budget && tries < 8; tries++) {
        const priciest = dishes.slice().sort((a, b) => cost([b]) - cost([a]))[0];
        const cheaper = all.filter((d) => !dishes.includes(d) && cost([d]) < cost([priciest])).sort((a, b) => cost([a]) - cost([b]))[0];
        if (!cheaper) break;
        dishes[dishes.indexOf(priciest)] = cheaper;
      }
    }
    this.c.plan = { week: this.week(), dishes: JSON.parse(JSON.stringify(dishes)), got: {}, cooked: {}, by: "starter" };
    return this.c.plan;
  },

  // Sizz (or I) can set a custom plan: dishes with what to buy and steps.
  setPlan(dishes) {
    if (!Array.isArray(dishes) || dishes.length < 2 || dishes.length > 5) throw new Error("Give 2 to 5 dishes");
    const clean = dishes.map((d, i) => ({
      id: "d" + i + Date.now().toString(36),
      name: String(d.name || "Dish").slice(0, 50),
      protein: Math.round(Number(d.protein_per_box) || 0),
      mins: Math.round(Number(d.minutes) || 25),
      buy: (d.buy || []).slice(0, 8).map((x) => [String(x.item || "").slice(0, 40), String(x.amount || "").slice(0, 20), Math.max(0, Number(x.price) || 0)]),
      pantry: (d.pantry || []).slice(0, 8).map((x) => String(x).slice(0, 30)),
      steps: (d.steps || []).slice(0, 5).map((x) => String(x).slice(0, 90)),
    }));
    this.makePlan(clean);
    this.c.plan.by = "sizz";
    return this.c.plan;
  },

  // ---------- The shopping list ----------

  list() {
    const p = this.c.plan;
    const buy = [];
    for (const d of p.dishes) {
      for (const [item, amount, price] of d.buy) {
        // The same item for two dishes (green onions, broccoli) is one line.
        const same = buy.find((x) => x.item.toLowerCase() === item.toLowerCase());
        if (same) { same.amount += ` + ${amount}`; same.price += price; }
        else buy.push({ key: item.toLowerCase(), item, amount, price });
      }
    }
    const pantry = [...new Set(p.dishes.flatMap((d) => d.pantry))];
    return { buy, pantry, total: buy.reduce((a, x) => a + x.price, 0) };
  },

  toggleGot(key) {
    const p = this.c.plan;
    if (p.got[key]) delete p.got[key];
    else p.got[key] = true;
  },

  // ---------- Prep order: two cook nights, two dishes each, about an hour ----------

  sessions() {
    const d = this.c.plan.dishes;
    const mk = (pair, when) => ({
      when,
      dishes: pair,
      mins: Math.max(...pair.map((x) => x.mins)) + 25,
      steps: [
        "Start a big pot of rice first (rice cooker, 4 boxes' worth per dish)",
        ...pair.flatMap((x) => x.steps.map((s) => `${x.name}: ${s}`)),
        `Pack ${pair.length * this.PORTIONS} boxes: rice + protein + veg. Fridge for 4 days.`,
      ],
    });
    return [mk(d.slice(0, 2), "Cook night 1 (Monday, before your shift)"), mk(d.slice(2, 4), "Cook night 2 (Thursday, before your shift)")].filter((s) => s.dishes.length);
  },

  // Which dish to pack for work and which to eat before bed tonight.
  tonight() {
    const d = this.c.plan.dishes;
    const i = Game.weekDays().indexOf(Day.key());
    // First half of the week eats cook night 1, second half cook night 2.
    const pool = i < 3 || d.length < 3 ? d.slice(0, 2) : d.slice(2, 4);
    return { pack: pool[i % pool.length], bed: pool[(i + 1) % pool.length] };
  },

  statusText() {
    this.ensure();
    const t = this.tonight();
    return `Pack: ${t.pack.name.split(" ").slice(0, 3).join(" ")}`;
  },

  context() {
    this.ensure();
    const l = this.list();
    const t = this.tonight();
    return {
      groceryMoneyPerWeek: Finance.money(App.data.finance.food),
      planThisWeek: this.c.plan.dishes.map((d) => `${d.name} (${d.protein} g protein per box)`),
      plannedBy: this.c.plan.by,
      tonight: { packForWork: t.pack.name, beforeBed: t.bed.name },
      shoppingListTotal: Finance.money(l.total),
      shoppingLeftToBuy: l.buy.filter((x) => !this.c.plan.got[x.key]).map((x) => `${x.item} ${x.amount}`),
      cookNightsDone: Object.keys(this.c.plan.cooked).length,
    };
  },

  // ---------- Drawing ----------

  init() {
    document.getElementById("view-chef").addEventListener("click", (e) => this.onClick(e));
  },

  onClick(e) {
    const b = e.target.closest("[data-ch]");
    if (!b) return;
    const d = b.dataset;
    switch (d.ch) {
      case "got": this.toggleGot(d.key); break;
      case "cooked":
        if (this.c.plan.cooked[d.i]) delete this.c.plan.cooked[d.i];
        else { this.c.plan.cooked[d.i] = Day.key(); App.toast("Boxes packed. Future you eats well."); }
        break;
      case "new":
        this.c.shuffle = (this.c.shuffle || 0) + 1;
        this.makePlan();
        App.toast("New plan from the starter dishes");
        break;
      case "log-groceries": {
        Finance.openSpend("groceries");
        setTimeout(() => {
          const f = document.getElementById("fi-spend");
          if (!f) return;
          f.querySelector("[name=amount]").value = this.list().total.toFixed(2);
          f.querySelector("[name=what]").value = "Groceries for meal prep";
        }, 60);
        return;
      }
      default: return;
    }
    App.save();
    this.render();
  },

  render() {
    this.ensure();
    const view = document.getElementById("view-chef");
    const p = this.c.plan;
    const l = this.list();
    const t = this.tonight();
    const food = App.data.finance.food;
    const got = l.buy.filter((x) => p.got[x.key]).length;

    const dishes = p.dishes.map((d) => `<div class="ch-dish"><b>${esc(d.name)}</b><span class="small dim">${d.protein} g protein a box · ${this.PORTIONS} boxes</span></div>`).join("");
    const buy = l.buy.map((x) => `
      <button class="ch-item${p.got[x.key] ? " got" : ""}" data-ch="got" data-key="${esc(x.key)}">
        <span class="ch-dot"></span><span>${esc(x.item)} <span class="dim small">· ${esc(x.amount)}</span></span><span class="mono small">${Finance.money(x.price)}</span>
      </button>`).join("");
    const sessions = this.sessions().map((s, i) => `
      <section class="panel ch-session${p.cooked[i] ? " done" : ""}">
        <span class="label ch-c">${s.when} · about ${s.mins} min</span>
        <ol>${s.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
        <button class="sl-btn ch-btn${p.cooked[i] ? " ghost" : ""}" data-ch="cooked" data-i="${i}">${p.cooked[i] ? "Cooked ✓ (tap to undo)" : "Cooked and packed"}</button>
      </section>`).join("");

    view.innerHTML = `
      <header class="top">
        <button class="back" data-go="home" aria-label="Back">&lsaquo;</button>
        <div class="top-mid"><div class="label">Chef</div><div class="date">Two real meals a day</div></div>
        <span class="spacer"></span>
      </header>
      <section class="panel ch-tonight">
        <span class="label ch-c">Tonight</span>
        <div class="ch-two">
          <div><span class="small dim">Pack for work</span><b>${esc(t.pack.name)}</b></div>
          <div><span class="small dim">Before bed</span><b>${esc(t.bed.name)}</b></div>
        </div>
        <span class="small dim">Coffee at home, box in the bag, straight to work. No gas-station stop.</span>
      </section>
      <div class="coach-box" id="coach-chef"></div>
      <h3 class="section-title">This week's dishes</h3>
      <section class="panel ch-dishes">${dishes}
        <button class="link-btn" data-ch="new">Swap for other starter dishes</button>
      </section>
      <h3 class="section-title">Shopping list · ${got}/${l.buy.length}</h3>
      <section class="panel ch-list">
        <div class="small ${l.total > food ? "fi-warn" : "dim"}">About ${Finance.money(Math.round(l.total))} of your ${Finance.money(food)} grocery money</div>
        ${buy}
        <div class="small dim ch-pantry">If you're out: ${l.pantry.map(esc).join(", ")}</div>
        <button class="sl-btn ch-btn ghost" data-ch="log-groceries">Shopping done: log it in Finance</button>
      </section>
      <h3 class="section-title">Prep order</h3>
      ${sessions}
      <p class="dim small center">Prices and protein are rough estimates.</p>`;
    view.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => App.go(b.dataset.go)));
    Tribe.mount("chef", document.getElementById("coach-chef"));
  },
};
