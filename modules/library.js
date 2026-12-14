// modules/library.js
// The Library module: books I want to read, am reading, and finished, with
// a reading log (pages) and notes (lessons, quotes). Reading gives Focus
// (Mindset) XP. My tribe member here is Mook, the Lore keeper.

const Library = {
  XP_PER_PAGES: 2, // 1 XP for every 2 pages read
  MAX_LOG_XP: 30, // most XP from one reading log entry
  FINISH_XP: 50, // finishing a book
  STATUS: { reading: "Reading now", want: "Want to read", done: "Finished" },
  editingId: null,
  readingId: null,

  get books() {
    return App.data.library.books;
  },

  book(id) {
    return this.books.find((b) => b.id === id);
  },

  pagesToday() {
    return (Quests.today().read || []).reduce((a, r) => a + (r.pages || 0), 0);
  },

  statusText() {
    const now = this.books.filter((b) => b.status === "reading");
    if (!now.length) return this.books.length ? "Pick next scroll to read" : "No books yet";
    const p = this.pagesToday();
    return p ? `${p} pages read tonight` : `Reading: ${now[0].title}`;
  },

  // ---------- Changing books (used by my taps and by Mook) ----------

  // Add or change a book.
  upsert(id, { title, author, pages, status }) {
    let b = this.book(id);
    if (!b) {
      b = { id: "b" + Date.now(), title: "", author: "", pages: null, page: 0, status: "want", notes: [], added: Day.key() };
      this.books.push(b);
    }
    if (title !== undefined) b.title = String(title).trim().slice(0, 80) || b.title;
    if (author !== undefined) b.author = String(author).trim().slice(0, 60);
    if (pages !== undefined) b.pages = pages === "" || pages === null || isNaN(pages) ? null : Math.max(1, Math.round(pages));
    if (status !== undefined && this.STATUS[status] && status !== b.status) {
      if (status === "done") { this.finish(b.id); return b; }
      b.status = status;
    }
    return b;
  },

  remove(id) {
    App.data.library.books = this.books.filter((b) => b.id !== id);
  },

  // Log reading: either "I'm on page N" or "I read N pages". Gives XP.
  logReading(id, { page, pagesRead }) {
    const b = this.book(id);
    if (!b) throw new Error("No book with that id");
    let read = Number(pagesRead) || 0;
    if (page !== undefined && page !== null && page !== "") {
      const p = Math.max(0, Math.round(page));
      read = Math.max(0, p - (b.page || 0));
      b.page = p;
    } else {
      b.page = (b.page || 0) + read;
    }
    if (b.pages) b.page = Math.min(b.page, b.pages);
    if (b.status === "want") b.status = "reading";
    const xp = Math.min(this.MAX_LOG_XP, Math.floor(read / this.XP_PER_PAGES));
    const today = Quests.today();
    today.read = today.read || [];
    if (read > 0) today.read.push({ book: b.id, pages: read, xp });
    return { read, xp };
  },

  addNote(id, text) {
    const b = this.book(id);
    if (!b) throw new Error("No book with that id");
    text = String(text || "").trim().slice(0, 500);
    if (!text) throw new Error("Empty note");
    b.notes.push({ day: Day.key(), text });
  },

  finish(id) {
    const b = this.book(id);
    if (!b || b.status === "done") return false;
    b.status = "done";
    b.finished = Day.key();
    if (b.pages) b.page = b.pages;
    const today = Quests.today();
    today.read = today.read || [];
    today.read.push({ book: b.id, pages: 0, xp: this.FINISH_XP, finished: true });
    return true;
  },

  // ---------- Drawing the screen ----------

  render(animate = false) {
    const order = ["reading", "want", "done"];
    let i = 0;
    const html = order.map((st) => {
      const list = this.books.filter((b) => b.status === st);
      if (!list.length) return "";
      return `<div class="section-title">${this.STATUS[st]}</div>
        <div class="books">${list.map((b) => this.bookHtml(b, animate, i++)).join("")}</div>`;
    }).join("");
    document.getElementById("l-list").innerHTML = html ||
      `<p class="empty dim">No books yet. Tap + to add one, or ask ${esc(Tribe.name("library"))} for ideas.</p>`;

    const done = this.books.filter((b) => b.status === "done").length;
    document.getElementById("l-summary").innerHTML = `
      <div class="lib-stat"><b class="mono">${this.pagesToday()}</b><span>pages tonight</span></div>
      <div class="lib-stat"><b class="mono">${Game.weekSummary().pagesRead}</b><span>this week</span></div>
      <div class="lib-stat"><b class="mono">${done}</b><span>finished</span></div>`;
    Tribe.mount("library", document.getElementById("coach-library"));
  },

  bookHtml(b, animate, i) {
    const pct = b.pages ? Math.round(((b.page || 0) / b.pages) * 100) : 0;
    const progress = b.status === "reading"
      ? `<div class="bar thin"><i style="width:${pct}%"></i></div>
         <div class="small dim mono">${b.pages ? `Page ${b.page || 0} of ${b.pages} · ${pct}%` : `Page ${b.page || 0}`}</div>`
      : b.status === "done" ? `<div class="small dim">Finished ${Day.label(b.finished)}</div>` : "";
    const last = b.notes[b.notes.length - 1];
    const actions = b.status === "done"
      ? `<button class="chip" data-act="notes" data-id="${b.id}">Notes (${b.notes.length})</button>`
      : `<button class="chip" data-act="log" data-id="${b.id}">${b.status === "want" ? "Start reading" : "Log pages"}</button>
         <button class="chip" data-act="notes" data-id="${b.id}">Notes (${b.notes.length})</button>`;
    return `
      <div class="book panel${animate ? " anim" : ""}" style="--i:${i}">
        <div class="book-top">
          <span class="book-spine" aria-hidden="true"></span>
          <div class="book-text">
            <b>${esc(b.title)}</b>
            ${b.author ? `<span class="small dim">${esc(b.author)}</span>` : ""}
          </div>
          <button class="q-edit" data-act="edit" data-id="${b.id}" aria-label="Edit">✎</button>
        </div>
        ${progress}
        ${last ? `<div class="book-note small">“${esc(last.text)}”</div>` : ""}
        <div class="book-actions" style="--c:#b39dff">${actions}</div>
      </div>`;
  },

  // ---------- Sheets ----------

  openBook(id = null) {
    this.editingId = id;
    const b = this.book(id);
    document.getElementById("lb-title").textContent = b ? "Edit book" : "New book";
    document.getElementById("lb-name").value = b ? b.title : "";
    document.getElementById("lb-author").value = b ? b.author : "";
    document.getElementById("lb-pages").value = b && b.pages ? b.pages : "";
    document.getElementById("lb-status").value = b ? b.status : "reading";
    const del = document.getElementById("lb-delete");
    del.style.display = b ? "" : "none";
    del.textContent = "Delete";
    del.dataset.armed = "";
    App.openSheet("book-sheet");
    if (!b) document.getElementById("lb-name").focus();
  },

  saveBook() {
    const title = document.getElementById("lb-name").value.trim();
    if (!title) return;
    const pagesText = document.getElementById("lb-pages").value.trim();
    const before = this.book(this.editingId)?.status;
    const b = this.upsert(this.editingId, {
      title,
      author: document.getElementById("lb-author").value,
      pages: pagesText === "" ? null : Number(pagesText),
      status: document.getElementById("lb-status").value,
    });
    App.closeSheet("book-sheet");
    App.save();
    this.render();
    if (b && b.status === "done" && before !== "done") this.celebrateFinish(b);
  },

  celebrateFinish(b) {
    App.celebrate("Scroll Complete", `${b.title} finished · +${this.FINISH_XP} Focus XP`, `+${this.FINISH_XP}`);
  },

  openLog(id) {
    this.readingId = id;
    const b = this.book(id);
    document.getElementById("lr-title").textContent = b.title;
    document.getElementById("lr-page").value = "";
    document.getElementById("lr-page").placeholder = b.page ? `Last: ${b.page}` : "e.g. 42";
    document.getElementById("lr-finished").checked = false;
    App.openSheet("read-sheet");
    document.getElementById("lr-page").focus();
  },

  saveLog() {
    const b = this.book(this.readingId);
    const pageText = document.getElementById("lr-page").value.trim();
    const finished = document.getElementById("lr-finished").checked;
    App.closeSheet("read-sheet");
    let msg = "";
    if (pageText !== "") {
      const r = this.logReading(b.id, { page: Number(pageText) });
      if (r.read) msg = `${r.read} pages · +${r.xp} XP`;
    } else if (b.status === "want") {
      b.status = "reading";
    }
    if (finished) this.finish(b.id);
    App.save();
    this.render();
    if (finished) this.celebrateFinish(b);
    else if (msg) { App.toast(msg); Game.sound("tick"); }
  },

  openNotes(id) {
    this.readingId = id;
    const b = this.book(id);
    document.getElementById("ln-title").textContent = b.title;
    document.getElementById("ln-list").innerHTML = b.notes.length
      ? b.notes.slice().reverse().map((n) => `<div class="note"><span class="small dim">${Day.label(n.day)}</span><p>${esc(n.text)}</p></div>`).join("")
      : `<p class="small dim">No notes yet. Write a lesson or a quote you want to remember.</p>`;
    document.getElementById("ln-text").value = "";
    App.openSheet("notes-sheet");
  },

  saveNote() {
    const text = document.getElementById("ln-text").value;
    if (!text.trim()) return App.closeSheet("notes-sheet");
    this.addNote(this.readingId, text);
    App.save();
    this.openNotes(this.readingId);
    this.render();
    App.toast("Note carved");
  },

  init() {
    document.getElementById("l-list").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act]");
      if (!b) return;
      const id = b.dataset.id;
      if (b.dataset.act === "edit") this.openBook(id);
      if (b.dataset.act === "log") this.openLog(id);
      if (b.dataset.act === "notes") this.openNotes(id);
    });
    document.getElementById("l-add").onclick = () => this.openBook(null);
    document.getElementById("book-form").onsubmit = (ev) => { ev.preventDefault(); this.saveBook(); };
    document.getElementById("lb-cancel").onclick = () => App.closeSheet("book-sheet");
    document.getElementById("lb-delete").onclick = (ev) => {
      const btn = ev.target;
      if (!btn.dataset.armed) { btn.dataset.armed = "1"; btn.textContent = "Tap again"; return; }
      this.remove(this.editingId);
      App.save();
      App.closeSheet("book-sheet");
      this.render();
    };
    document.getElementById("read-form").onsubmit = (ev) => { ev.preventDefault(); this.saveLog(); };
    document.getElementById("lr-cancel").onclick = () => App.closeSheet("read-sheet");
    document.getElementById("notes-form").onsubmit = (ev) => { ev.preventDefault(); this.saveNote(); };
    document.getElementById("ln-close").onclick = () => App.closeSheet("notes-sheet");
  },
};
