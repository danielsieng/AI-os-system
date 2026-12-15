// modules/shop.js
// The Shell Shop: I earn shells from XP and spend them on real-life rewards
// that I choose myself (a cheat meal, gaming time...). Guilt-free treats.
// Shells are worked out from my total XP, so nothing extra has to be saved
// except my rewards and what I bought.

const Shop = {
  XP_PER_SHELL: 10, // 1 shell for every 10 XP
  editingId: null,

  get s() {
    return App.data.shop;
  },

  earned() {
    // Plus what I won on bets (modules/adventures.js).
    return Math.floor(App.xp().all / this.XP_PER_SHELL) + Bets.winnings();
  },

  spent() {
    // Rewards bought, plus bet stakes and expedition costs.
    return this.s.bought.reduce((a, b) => a + b.price, 0) + Bets.staked() + Expeditions.spent();
  },

  balance() {
    return Math.max(0, this.earned() - this.spent());
  },

  // Buy a reward. Used by my taps and by Ugo (after I allow it).
  buy(id) {
    const r = this.s.rewards.find((x) => x.id === id);
    if (!r) throw new Error("No reward with that id");
    if (this.balance() < r.price) throw new Error(`Not enough shells (${this.balance()} of ${r.price})`);
    this.s.bought.push({ id: r.id, name: r.name, price: r.price, day: Day.key(), at: Date.now() });
    return r;
  },

  upsert(id, { name, price }) {
    let r = this.s.rewards.find((x) => x.id === id);
    if (!r) {
      r = { id: "r" + Date.now(), name: "", price: 50 };
      this.s.rewards.push(r);
    }
    if (name !== undefined) r.name = String(name).trim().slice(0, 50) || r.name;
    if (price !== undefined && !isNaN(price)) r.price = Math.max(1, Math.min(10000, Math.round(price)));
    return r;
  },

  // ---------- Drawing the screen ----------

  render(animate = false) {
    const bal = this.balance();
    document.getElementById("shop-balance").innerHTML = `
      <span class="shell-icon big" aria-hidden="true">${this.SHELL}</span>
      <div><b class="mono">${bal}</b> <span>shells</span>
      <div class="small dim">1 shell for every ${this.XP_PER_SHELL} XP · ${this.earned()} earned, ${this.spent()} spent</div></div>`;

    const rewards = this.s.rewards.slice().sort((a, b) => a.price - b.price);
    document.getElementById("shop-list").innerHTML = rewards.map((r, i) => {
      const can = bal >= r.price;
      return `
        <div class="reward panel${animate ? " anim" : ""}${can ? " can" : ""}" style="--i:${i}">
          <div class="reward-text"><b>${esc(r.name)}</b><span class="mono small">${r.price} shells</span></div>
          <button class="btn reward-buy" data-act="buy" data-id="${r.id}" ${can ? "" : "disabled"}>${can ? "Buy" : `Need ${r.price - bal}`}</button>
          <button class="q-edit" data-act="edit" data-id="${r.id}" aria-label="Edit">✎</button>
        </div>`;
    }).join("") || `<p class="empty dim">No rewards yet. Tap + to add one.</p>`;

    const hist = this.s.bought.slice(-8).reverse();
    document.getElementById("shop-history").innerHTML = hist.length
      ? hist.map((b) => `<div class="hist"><span>${esc(b.name)}</span><span class="dim small mono">−${b.price} · ${Day.label(b.day)}</span></div>`).join("")
      : `<div class="dim small">Nothing bought yet. Earn shells and treat yourself.</div>`;
    Bets.render();
  },

  // Tap Buy once to arm it, again to confirm, so it can't happen by accident.
  tapBuy(btn) {
    if (!btn.dataset.armed) {
      btn.dataset.armed = "1";
      btn.textContent = "Sure?";
      return;
    }
    const r = this.buy(btn.dataset.id);
    App.save();
    this.render();
    App.celebrate("Reward Unlocked", `Enjoy: ${r.name}. You earned it.`, `−${r.price}`);
  },

  openSheet(id = null) {
    this.editingId = id;
    const r = this.s.rewards.find((x) => x.id === id);
    document.getElementById("rw-title").textContent = r ? "Edit reward" : "New reward";
    document.getElementById("rw-name").value = r ? r.name : "";
    document.getElementById("rw-price").value = r ? r.price : 50;
    const del = document.getElementById("rw-delete");
    del.style.display = r ? "" : "none";
    del.textContent = "Delete";
    del.dataset.armed = "";
    App.openSheet("reward-sheet");
    if (!r) document.getElementById("rw-name").focus();
  },

  init() {
    document.getElementById("shop-list").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act]");
      if (!b) return;
      if (b.dataset.act === "buy") this.tapBuy(b);
      if (b.dataset.act === "edit") this.openSheet(b.dataset.id);
    });
    document.getElementById("shop-add").onclick = () => this.openSheet(null);
    document.getElementById("reward-form").onsubmit = (ev) => {
      ev.preventDefault();
      const name = document.getElementById("rw-name").value.trim();
      if (!name) return;
      this.upsert(this.editingId, { name, price: Number(document.getElementById("rw-price").value) });
      App.save();
      App.closeSheet("reward-sheet");
      this.render();
    };
    document.getElementById("rw-cancel").onclick = () => App.closeSheet("reward-sheet");
    document.getElementById("rw-delete").onclick = (ev) => {
      const btn = ev.target;
      if (!btn.dataset.armed) { btn.dataset.armed = "1"; btn.textContent = "Tap again"; return; }
      this.s.rewards = this.s.rewards.filter((x) => x.id !== this.editingId);
      App.save();
      App.closeSheet("reward-sheet");
      this.render();
    };
  },

  // A little spiral seashell (original drawing).
  SHELL: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c-5 0-9-3.5-9-8 0-5 4-9 9-9 4 0 7 3 7 6.5 0 3-2.5 5.5-5.5 5.5-2.5 0-4.5-2-4.5-4.3 0-2 1.6-3.7 3.6-3.7 1.6 0 2.9 1.3 2.9 2.9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 21l-2 2h4z" fill="currentColor"/></svg>`,
};
