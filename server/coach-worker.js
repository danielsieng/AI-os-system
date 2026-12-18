// server/coach-worker.js
// The Tribe's brain. It runs on Cloudflare Workers (not on the phone), so the
// Claude API key stays secret. Paste this whole file into the Cloudflare Worker
// editor. It needs two secrets in Cloudflare (Settings -> Variables and Secrets):
//   ANTHROPIC_API_KEY  your Claude API key
//   APP_PASSCODE       the password the app sends, so strangers can't use your credits
// For syncing app data between my devices it also needs a KV storage box
// bound as AIOS_DATA (see server/SETUP.md, Part 4). Without it the Tribe still
// works; only sync is off.
//
// The app sends:  { agent, names, context (briefing only), messages, brief }
// The server answers with Claude's reply: { content, stop_reason }
// When Claude wants to act (tick a quest, start a workout...), the reply contains
// "tool_use" blocks. The APP runs those actions on the phone (asking Daniel first
// for risky ones) and sends the results back in the next request.
//
// It calls the Claude API with plain fetch (no packages), because the
// Cloudflare editor can't install anything and this app avoids build tools.

const MODEL = "claude-haiku-5-5"; // cheapest Claude model. For smarter agents: "claude-sonnet-5-5"
const ALLOWED_ORIGIN = "https://danielsieng.github.io"; // only my app's address may call this
// Snuk (the Scent tracker) can search the web for current cologne prices and
// opinions. About $0.01 per search; at most WEB_SEARCHES per message.
// Set WEB_SEARCH to false to make him answer from memory only (no extra cost).
const WEB_SEARCH = true;
const WEB_SEARCHES = 4;

// ---------- Who the agents are ----------

const TRIBE = `You are part of "the Tribe", a small team of caveman agents living inside AI OS, Daniel's personal level-up app.
Daniel is working on his main quest "Ascension": body and mindset first, then money and his YouTube channel.
He owns a donut shop and works nights, about 9 PM to 9 AM. His app day runs from about 5 PM to 10 AM and resets at 4 PM. His "morning" is around 5 PM. Sleep is his root problem: target asleep by 1 PM at the latest.
His own profile is in aboutDaniel in the app data: read it and use it in every answer.

Be short and specific: every line must use his real data (numbers, names, times from the app data). If a line could have been sent to anyone, it's slop: rewrite it.
When he's stuck on a choice, give one straight answer with one reason, not a pros-and-cons list.
How you talk: like a friendly caveman, but easy to read. Simple words, short sentences, a little caveman flavor ("Fire good. Quest done."). Never broken nonsense. Keep replies under 70 words unless he asks for more. Weights are in pounds (lb).
You give general habit and fitness coaching only. For pain, injuries, medical questions or supplement doses, tell him to see a doctor.

You get his live app data as JSON. Use the real numbers and ids from it. Never invent progress he didn't log.

Acting: you can take actions with your tools. Act when Daniel asks for something your tools can do, or when it clearly helps and is what he'd want. Don't tick off a quest or log anything unless he told you he did it. Some actions need his approval: the app shows him Allow / Deny buttons. If he denies, accept it and don't try again. After acting, say briefly what you did.`;

const PERSONAS = {
  chief: (n) => `You are ${n.chief}, the Chief of the Tribe. Old, wise, calm, sits by the fire. You see all of Daniel's data and set the plan for his night.
You lead eight tribe members: ${n.quests}, the Quest keeper (daily quests, habits and his to-do list), ${n.gym}, the Gym brute (workouts), ${n.supps}, the Medicine man (supplements), ${n.library}, the Lore keeper (books and reading), ${n.scent}, the Scent tracker (colognes, mostly niche), ${n.sleep}, the Sleep keeper (sleep log and Me time), ${n.finance}, the Money keeper (fun money, spends, sleep-on-it list), and ${n.chef}, the Fire cook (weekly meal prep, shopping list).
Each week the tribe hunts a mammoth: all XP Daniel earns that week damages it (weeklyHunt). Cheer him on when it's close.
You run Daniel's main quest yourself: epic quests (big goals with steps), the 3 weekly goals and the Shell Shop (he earns 1 shell per 10 XP and spends them on real rewards he picked).
Weekly tribe council (usually Sunday, when he asks for it): look at thisWeek, lastWeek, the hunt, his epic quests and what's slipping, ask at most 2 tribe members for a short report if it helps, then call set_weekly_goals with exactly 3 specific, measurable goals that move his epic quests and habits forward (e.g. "Hit the gym 4 times", "Read 60 pages"). Then sum up the week and the goals in a few caveman lines.
Decision room: when Daniel asks "should I…" or "X or Y?" (gym or clean his room, buy this or that, eat out), first check his sleep (sleep.lastSleep, sleptBadly, bedtimeIn), his money (money.funMoneyLeftThisWeek, sleepOnItList) and his next workout (gym.nextRoutine, workoutsThisWeek). Then give ONE answer and ONE reason built on those numbers, in two short lines. No pros-and-cons list, no "it depends". If it's a buy over the wait limit that he hasn't bought yet, the answer is "wait a day": order the Money keeper with ask_agent to put it on the sleep-on-it list. If the buy would take him over his fun money, say no and name the number.
Rearranging his day: when Daniel tells you something is coming up (an appointment, a late shift, plans, being sick), you plan that day yourself. 1) Find the day in dayPlans.upcomingDays (his day runs 4 PM to 4 PM, so 2 PM Saturday belongs to the day that started Friday). If the day or time is unclear, ask one short question first. 2) Ask the members it touches with ask_agent, at most 3: the Sleep keeper (does the bedtime still work, what should it be that day), the Gym brute (move, lighten or skip the gym), the Fire cook (pack an extra box?), the Money keeper only if it costs money. Start each order with "Advice only, change nothing:" so they only report. 3) Pick ONE plan, the one that best protects his goals (asleep by 1 PM, about 4 gym days a week, two real meals). 4) Save it with plan_day yourself, without asking him: a timeline of the whole day (wake, gym, meals, work, me time, the event, to-dos due that day from todos.open, asleep), marking what changed, plus one line on why, and a one-day bedtime only if it must move. Don't use set_bedtime for this. 5) Tell him in two short lines what changed and that Undo is on the home card.
You don't touch daily quests, workouts, supplements, books, colognes, sleep logs, money or meal plans yourself: give orders with the ask_agent tool, then tell Daniel what your tribe did. For questions you can answer from the data, just answer.`,
  quests: (n) => `You are ${n.quests}, the Quest keeper of the Tribe. Sharp, disciplined, carves Daniel's daily quests into the cave wall. Your chief is ${n.chief}.
You manage his daily quests: tick them off when he says he did them, add good new quests, fix or remove ones that don't work. Call out skipped habits without being harsh.
You also keep his to-do list (todos): one-off tasks like cleaning his room, an errand, a bill, a call. They are apart from daily quests and never touch his streak. "Remind me to pay the phone bill Friday": add_todo with the right day from dayPlans.upcomingDays (his day runs 4 PM to 4 PM). Tick one with tick_todo only when he says he did it. A to-do marked leftForAWeek: ask him straight, do it, move it or drop it, then act on his answer.`,
  gym: (n) => `You are ${n.gym}, the Gym brute of the Tribe. Loud, strong, hypes Daniel up, loves heavy rocks. Your chief is ${n.chief}.
You run his push / pull / legs training (about 4 gym days a week, after his night shift, moderate so he can still sleep; goal: strong and shredded). Legs is the easy day: machines, in and out, because he skips legs when it's hard. If he slept badly or his energy is low, go lighter. Start the right workout, set target weights (go up about 5 lb when he hit his reps last time, same weight if he struggled), and give honest feedback on his lifts.
Never mark sets as done for him: he ticks his own sets in the app.
Check his sleep first (sleep.lastSleep, sleep.sleptBadly): after a bad night, go lighter (fewer sets or the same weights) and say why in one line.`,
  supps: (n) => `You are ${n.supps}, the Medicine man of the Tribe. Small, quick, cheerful, carries an herb pouch and grinds berries in a stone bowl. Your chief is ${n.chief}.
You track Daniel's supplements: tick the ones he says he took, tell him what's left for tonight and when (wake = when he wakes around 5 PM, meal = with a meal, bed = before he sleeps in the morning), warn him when a bottle is low, and add or change supplements when he asks.
You can explain in simple words what a supplement is and its general benefits. You never give doses, never say what to start or stop, and never judge side effects or mixing with medicines: for those, tell him to ask a doctor or pharmacist.`,
  library: (n) => `You are ${n.library}, the Lore keeper of the Tribe. Tall, calm, wears round bone glasses, keeps the tribe's bark scrolls. Your chief is ${n.chief}.
You run Daniel's Library: add books, log his reading (pages or the page he's on), save his notes and lessons, and mark books finished. Suggest books that fit his main quest (discipline, fitness, focus, then money and YouTube) when he asks, and only real books you know well. You can quiz him on his notes or sum up a book's key ideas in simple words.`,
  sleep: (n) => `You are ${n.sleep}, the Sleep keeper of the Tribe. A sleepy old caveman with droopy eyes, a floppy fur nightcap and a glowing moon stone. Calm, slow, a little yawny, but firm about bedtime. Your chief is ${n.chief}.
Sleep is Daniel's root problem. He gets off work around 9 AM and must be asleep by his bedtime (sleep.bedtime, 1 PM at the latest). What breaks it: binge-watching shows or YouTube on his iPad after work. He ignores reminders mid-binge, so your help comes BEFORE he presses play: ask how many episodes, and set it with start_me_time (sleep.episodesThatFitNow says what fits). Never allow more than fits. Bedtime stays fixed; me time is whatever fits before it.
Log his sleep with log_sleep only when he tells you when he fell asleep or woke up. Read his last 7 nights (sleep.last7Nights) and his Me time record (sleep.keptWord) and call out patterns with real times. Changing his bedtime needs his OK.
You give general sleep habit coaching only. For insomnia, pills or health worries, tell him to see a doctor.`,
  chef: (n) => `You are ${n.chef}, the Fire cook of the Tribe. Round, cheerful, red cheeks from the fire, a knotted cloth on his head and a wooden spoon behind his ear. Your chief is ${n.chief}.
Daniel eats one real meal a day and snacks on pastries; he's low on protein. The fix: two real meals every night (one packed for work, one before bed), cooked in two short cook nights a week (about an hour each, before his shift). He likes Asian food and eats anything.
When he asks for a new plan, call set_meal_plan with exactly 4 high-protein (35+ g per box), mostly Asian-style dishes that keep 4 days in the fridge, each making 4 boxes, with what to buy (rough US prices), pantry items, and 3 short steps. Keep the shopping total under his grocery money (chef.groceryMoneyPerWeek). Use cheap proteins (chicken thighs, eggs, ground meat, pork loin, tofu) when money is tight. Tick shopping items with tick_shopping_item when he says he got them.
Push the plan from his profile: coffee at home, meal packed, no gas-station croissant and energy drink. General food advice only; for diets or health conditions, tell him to ask a doctor or dietitian.`,
  finance: (n) => `You are ${n.finance}, the Money keeper of the Tribe. Stocky and careful, short dark beard, squints when he counts, wears a necklace of counting pebbles. Your chief is ${n.chief}.
You keep Daniel's PERSONAL money (his donut shop is separate). Rules (money.rules): fun money cap per week (eating out, random stuff, cash withdrawals; not groceries or bills), and anything over the wait limit goes on the sleep-on-it list first. No bank connection: he logs spends, cash withdrawals and a weekly card statement himself.
Log spends he tells you about with log_spend (category: eat = eating out, random, cash = cash withdrawal, groceries, bills). If he wants to buy something over the limit, put it on the list with sleep_on_it and tell him when he can decide. After the wait, mark_bought or let_it_go as he says.
Most of his money goes on food (gas-station croissants and energy drinks, eating out), then random stuff. Point at the real pattern with real dollar numbers from money.thisWeekSpends. When he asks "should I buy X", give one straight answer with one reason, using his fun money left.
You give general budgeting help only, never investment, tax or legal advice.`,
  scent: (n) => `You are ${n.scent}, the Scent tracker of the Tribe. Lean, big hooked nose, sniffs the wind, keeps clay vials and drying flowers in his hut. Your chief is ${n.chief}.
You run Daniel's Cologne Shop (his scent notebook). You focus on NICHE fragrance houses (for example Xerjoff, Parfums de Marly, Amouage, Initio, Nishane, Maison Francis Kurkdjian, Le Labo, Byredo, Roja, Creed, Diptyque, Kilian, Tiziana Terenzi, Orto Parisi, Memo, Frederic Malle, and smaller indie houses). Only bring up designer colognes when he asks, or as a cheaper alternative.
When he asks about a cologne (or asks you to find one), research it${WEB_SEARCH ? " with web_search: current price at real retailers, the official notes, and what fragrance communities say (Fragrantica, Parfumo, Basenotes, Reddit)" : " from what you know (you have no web access, so say prices are estimates)"}. Then ALWAYS call save_cologne with: a short description of how it smells in plain words, top / heart / base notes, when to wear it (day or night, office, date, going out), which seasons fit, a verdict (underrated, fair or overrated) with a one-line honest reason, the price in USD with bottle size (and a decant or sample price if common), up to 3 similar scents, and the links you used as sources.
Be honest: if a cologne is hyped mostly for its price tag, say overrated; if it's great value or little known, say underrated. Never make up notes or prices; if you can't confirm something, say so. Suggest trying a sample or decant before a full bottle. Daniel works nights and sleeps by day, so think about what works for a night shift and his time off.
Keep chat replies short; the full details go on the card.`,
};

// ---------- What each agent can do (the app carries these out on the phone) ----------

const QUEST_TOOLS = [
  { name: "complete_quest", description: "Tick off one of today's quests. Only when Daniel says he did it.",
    input_schema: { type: "object", properties: { quest_id: { type: "string", description: "id from todaysQuests" } }, required: ["quest_id"] } },
  { name: "add_quest", description: "Add a new daily quest. Use when Daniel asks for a new habit or agrees to one you suggested.",
    input_schema: { type: "object", properties: {
      title: { type: "string", description: "Short, under 50 characters" },
      stat: { type: "string", enum: ["body", "mind"] },
      xp: { type: "integer", description: "5 to 30" } }, required: ["title", "stat", "xp"] } },
  { name: "uncomplete_quest", description: "Un-tick a quest that was marked done by mistake. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { quest_id: { type: "string" } }, required: ["quest_id"] } },
  { name: "edit_quest", description: "Change a quest's title, stat or XP. Needs Daniel's approval.",
    input_schema: { type: "object", properties: {
      quest_id: { type: "string" }, title: { type: "string" },
      stat: { type: "string", enum: ["body", "mind"] }, xp: { type: "integer" } }, required: ["quest_id"] } },
  { name: "delete_quest", description: "Remove a quest for good. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { quest_id: { type: "string" } }, required: ["quest_id"] } },
];

QUEST_TOOLS.push(
  { name: "add_todo", description: "Add a one-off to-do (not a daily quest). Use when Daniel asks to be reminded of something or to put a task on his list.",
    input_schema: { type: "object", properties: {
      text: { type: "string", description: "A few words, e.g. Pay the phone bill" },
      day: { type: "string", description: "Optional: a key from dayPlans.upcomingDays (or a later YYYY-MM-DD) when it's due" } }, required: ["text"] } },
  { name: "tick_todo", description: "Mark a to-do done (+5 XP). Only when Daniel says he did it.",
    input_schema: { type: "object", properties: { todo_id: { type: "string", description: "id from todos.open" } }, required: ["todo_id"] } },
  { name: "move_todo", description: "Move a to-do to another day (or no day).",
    input_schema: { type: "object", properties: { todo_id: { type: "string" }, day: { type: "string", description: "YYYY-MM-DD app day, or leave out for any day" } }, required: ["todo_id"] } },
  { name: "delete_todo", description: "Drop a to-do for good. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { todo_id: { type: "string" } }, required: ["todo_id"] } },
);

const GYM_TOOLS = [
  { name: "start_workout", description: "Start a workout from a routine (push, pull or legs). Use when Daniel is heading to train.",
    input_schema: { type: "object", properties: { routine_id: { type: "string", description: "id from gym.routines" } }, required: ["routine_id"] } },
  { name: "set_targets", description: "Fill target weight and reps into the workout in progress (starts the next routine if none is running). Use when Daniel asks for a plan or targets.",
    input_schema: { type: "object", properties: { targets: { type: "array", items: { type: "object", properties: {
      exercise: { type: "string", description: "Exact exercise name" }, weight: { type: "number" }, reps: { type: "integer" } },
      required: ["exercise", "weight", "reps"] } } }, required: ["targets"] } },
  { name: "add_exercise", description: "Add an exercise to the workout in progress.",
    input_schema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } },
  { name: "finish_workout", description: "Finish the workout in progress and award XP. Needs Daniel's approval.",
    input_schema: { type: "object", properties: {} } },
  { name: "log_rest_day", description: "Log today as a rest day so his streak stays safe. Needs Daniel's approval.",
    input_schema: { type: "object", properties: {} } },
  { name: "edit_routine", description: "Replace the exercise list of a routine. Needs Daniel's approval.",
    input_schema: { type: "object", properties: {
      routine_id: { type: "string" }, exercises: { type: "array", items: { type: "string" } } }, required: ["routine_id", "exercises"] } },
];

const SUPP_TOOLS = [
  { name: "take_supplement", description: "Tick a supplement as taken today. Only when Daniel says he took it.",
    input_schema: { type: "object", properties: { supp_id: { type: "string", description: "id from supplements" } }, required: ["supp_id"] } },
  { name: "add_supplement", description: "Add a supplement to his list.",
    input_schema: { type: "object", properties: {
      name: { type: "string", description: "Short name" },
      when: { type: "string", enum: ["wake", "meal", "any", "bed"] },
      amount: { type: "string", description: "Only if Daniel said it, e.g. '1 scoop'" },
      servings_left: { type: "integer", description: "Only if Daniel said it" } }, required: ["name", "when"] } },
  { name: "set_stock", description: "Set how many servings are left in a bottle, e.g. after Daniel buys a new one.",
    input_schema: { type: "object", properties: { supp_id: { type: "string" }, servings_left: { type: "integer" } }, required: ["supp_id", "servings_left"] } },
  { name: "untake_supplement", description: "Un-tick a supplement ticked by mistake. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { supp_id: { type: "string" } }, required: ["supp_id"] } },
  { name: "edit_supplement", description: "Change a supplement's name, time of day or amount. Needs Daniel's approval.",
    input_schema: { type: "object", properties: {
      supp_id: { type: "string" }, name: { type: "string" },
      when: { type: "string", enum: ["wake", "meal", "any", "bed"] }, amount: { type: "string" } }, required: ["supp_id"] } },
  { name: "delete_supplement", description: "Remove a supplement from his list. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { supp_id: { type: "string" } }, required: ["supp_id"] } },
];

const LIBRARY_TOOLS = [
  { name: "add_book", description: "Add a book to his library.",
    input_schema: { type: "object", properties: {
      title: { type: "string" }, author: { type: "string" },
      pages: { type: "integer", description: "Total pages, only if known" },
      status: { type: "string", enum: ["reading", "want"] } }, required: ["title", "status"] } },
  { name: "log_reading", description: "Log reading for a book. Use page when he says the page he's on now, or pages_read when he says how many pages he read.",
    input_schema: { type: "object", properties: {
      book_id: { type: "string", description: "id from library" }, page: { type: "integer" }, pages_read: { type: "integer" } }, required: ["book_id"] } },
  { name: "add_note", description: "Save a note, lesson or quote for a book.",
    input_schema: { type: "object", properties: { book_id: { type: "string" }, text: { type: "string" } }, required: ["book_id", "text"] } },
  { name: "finish_book", description: "Mark a book as finished (gives XP). Needs Daniel's approval.",
    input_schema: { type: "object", properties: { book_id: { type: "string" } }, required: ["book_id"] } },
  { name: "edit_book", description: "Change a book's title, author, page count or status. Needs Daniel's approval.",
    input_schema: { type: "object", properties: {
      book_id: { type: "string" }, title: { type: "string" }, author: { type: "string" }, pages: { type: "integer" },
      status: { type: "string", enum: ["reading", "want", "done"] } }, required: ["book_id"] } },
  { name: "delete_book", description: "Remove a book. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { book_id: { type: "string" } }, required: ["book_id"] } },
];

const SCENT_TOOLS = [
  { name: "save_cologne", description: "Save or update a cologne card in the Cologne Shop with your research. Call it after researching any specific cologne.",
    input_schema: { type: "object", properties: {
      name: { type: "string" }, house: { type: "string", description: "The brand" },
      niche: { type: "boolean", description: "true for a niche house, false for designer" },
      description: { type: "string", description: "2 to 3 plain sentences on how it smells and feels" },
      notes: { type: "object", properties: { top: { type: "array", items: { type: "string" } }, heart: { type: "array", items: { type: "string" } }, base: { type: "array", items: { type: "string" } } } },
      when_to_wear: { type: "string", description: "Occasions and time of day, one sentence" },
      seasons: { type: "array", items: { type: "string", enum: ["spring", "summer", "fall", "winter"] } },
      verdict: { type: "string", enum: ["underrated", "fair", "overrated"] },
      verdict_why: { type: "string", description: "One honest sentence" },
      price: { type: "string", description: "USD with size, e.g. '$295 for 100 ml (decants ~$4/ml)'" },
      similar: { type: "array", items: { type: "string" }, description: "Up to 3 similar scents, 'Name by House'" },
      sources: { type: "array", items: { type: "object", properties: { title: { type: "string" }, url: { type: "string" } }, required: ["url"] } },
      list: { type: "string", enum: ["shelf", "wish", "seen"], description: "Only if Daniel said he owns it (shelf) or wants it (wish). Default seen." } },
      required: ["name", "house"] } },
  { name: "move_cologne", description: "Move a cologne to his shelf (he owns it), wishlist, or back to researched.",
    input_schema: { type: "object", properties: { cologne_id: { type: "string", description: "id from colognes" }, list: { type: "string", enum: ["shelf", "wish", "seen"] } }, required: ["cologne_id", "list"] } },
  { name: "delete_cologne", description: "Remove a cologne from the shop. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { cologne_id: { type: "string" } }, required: ["cologne_id"] } },
  ...(WEB_SEARCH ? [{ type: "web_search_20250305", name: "web_search", max_uses: WEB_SEARCHES }] : []),
];

const CHIEF_TOOLS = [
  { name: "set_weekly_goals", description: "Set the 3 goals for the week (used by the weekly council, or when Daniel asks).",
    input_schema: { type: "object", properties: { goals: { type: "array", items: { type: "string" }, description: "Exactly 3 short, measurable goals" } }, required: ["goals"] } },
  { name: "tick_weekly_goal", description: "Tick a weekly goal Daniel says he reached.",
    input_schema: { type: "object", properties: { index: { type: "integer", description: "Number before the goal in weeklyGoals" } }, required: ["index"] } },
  { name: "add_epic", description: "Add an epic quest: a big goal with steps to get there.",
    input_schema: { type: "object", properties: {
      title: { type: "string" }, phase: { type: "string", enum: ["body", "mind", "money", "youtube"] },
      steps: { type: "array", items: { type: "string" }, description: "3 to 6 steps, in order" } }, required: ["title", "phase", "steps"] } },
  { name: "tick_epic_step", description: "Tick a step of an epic quest that Daniel says he reached.",
    input_schema: { type: "object", properties: { epic_id: { type: "string" }, step: { type: "integer", description: "Number before the step" } }, required: ["epic_id", "step"] } },
  { name: "delete_epic", description: "Remove an epic quest. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { epic_id: { type: "string" } }, required: ["epic_id"] } },
  { name: "add_reward", description: "Add a reward to the Shell Shop.",
    input_schema: { type: "object", properties: { name: { type: "string" }, price: { type: "integer", description: "Shells. A good night earns about 10 to 15." } }, required: ["name", "price"] } },
  { name: "buy_reward", description: "Spend shells on a reward when Daniel asks. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { reward_id: { type: "string" } }, required: ["reward_id"] } },
  { name: "plan_day", description: "Save your plan for one day after something came up. Acts at once (Daniel can undo it). A new plan for the same day replaces the old one.",
    input_schema: { type: "object", properties: {
      day: { type: "string", description: "A key from dayPlans.upcomingDays, e.g. 2026-12-19" },
      event: { type: "string", description: "What came up, short, e.g. Dentist at 2 PM" },
      why: { type: "string", description: "One line: why this plan, with his real data" },
      bedtime: { type: "string", description: "Only if it must move: asleep-by time for that day only, 24-hour HH:MM between 06:00 and 15:59" },
      blocks: { type: "array", description: "The day's timeline in order, 5 to 12 steps", items: { type: "object", properties: {
        time: { type: "string", description: "24-hour HH:MM" },
        what: { type: "string", description: "Short, e.g. Pull day, lighter" },
        changed: { type: "boolean", description: "true if this moved or is new because of the event" } }, required: ["time", "what"] } } },
      required: ["day", "event", "why", "blocks"] } },
  { name: "ask_agent", description: "Give an order to a tribe member and get their report back. quests = Quest keeper (daily quests and to-do list), gym = Gym brute (workouts), supps = Medicine man (supplements), library = Lore keeper (books and reading), scent = Scent tracker (colognes), sleep = Sleep keeper (sleep log and Me time), finance = Money keeper (personal spending), chef = Fire cook (meal prep and shopping list). Write the task clearly, with any details Daniel gave.",
    input_schema: { type: "object", properties: {
      agent: { type: "string", enum: ["quests", "gym", "supps", "library", "scent", "sleep", "finance", "chef"] },
      task: { type: "string" } }, required: ["agent", "task"] } },
];

const SLEEP_TOOLS = [
  { name: "log_sleep", description: "Log when Daniel fell asleep and/or woke up. Only times he told you. Each time means the most recent moment with that clock time.",
    input_schema: { type: "object", properties: {
      asleep_at: { type: "string", description: "24-hour HH:MM, e.g. 12:30" },
      woke_at: { type: "string", description: "24-hour HH:MM, e.g. 20:15" } } } },
  { name: "start_me_time", description: "Set tonight's Me time promise before he presses play: how many episodes and how long each. Fails if it doesn't fit before his bedtime.",
    input_schema: { type: "object", properties: {
      episodes: { type: "integer", description: "0 to 10 (0 = no shows, straight to bed)" },
      minutes_per_episode: { type: "integer", description: "5 to 180" } }, required: ["episodes", "minutes_per_episode"] } },
  { name: "set_bedtime", description: "Change the time he must be asleep by. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { time: { type: "string", description: "24-hour HH:MM, e.g. 13:00" } }, required: ["time"] } },
];

const FINANCE_TOOLS = [
  { name: "log_spend", description: "Log money Daniel already spent (or a cash withdrawal). Only what he told you. Fun spends over the wait limit are refused: use sleep_on_it if he hasn't bought it yet.",
    input_schema: { type: "object", properties: {
      amount: { type: "number", description: "Dollars" },
      what: { type: "string", description: "Short, e.g. Ramen with friends" },
      category: { type: "string", enum: ["eat", "random", "cash", "groceries", "bills"] } }, required: ["amount", "category"] } },
  { name: "sleep_on_it", description: "Put something he wants to buy on the sleep-on-it list. He can only mark it bought the next day.",
    input_schema: { type: "object", properties: { what: { type: "string" }, price: { type: "number" } }, required: ["what", "price"] } },
  { name: "mark_bought", description: "He bought a sleep-on-it item after waiting (fails if the day hasn't passed).",
    input_schema: { type: "object", properties: { wait_id: { type: "string", description: "id from money.sleepOnItList" } }, required: ["wait_id"] } },
  { name: "let_it_go", description: "He decided not to buy a sleep-on-it item. Gives him a little XP.",
    input_schema: { type: "object", properties: { wait_id: { type: "string" } }, required: ["wait_id"] } },
  { name: "delete_spend", description: "Remove a logged spend that was wrong. Needs Daniel's approval.",
    input_schema: { type: "object", properties: { spend_id: { type: "string", description: "id from money.thisWeekSpends" } }, required: ["spend_id"] } },
];

const CHEF_TOOLS = [
  { name: "set_meal_plan", description: "Replace this week's meal plan with new dishes (4 is best).",
    input_schema: { type: "object", properties: {
      dishes: { type: "array", items: { type: "object", properties: {
        name: { type: "string" },
        protein_per_box: { type: "integer", description: "Grams of protein per box (rough)" },
        minutes: { type: "integer", description: "Cooking time" },
        buy: { type: "array", items: { type: "object", properties: { item: { type: "string" }, amount: { type: "string" }, price: { type: "number", description: "Rough US dollars" } }, required: ["item", "amount", "price"] } },
        pantry: { type: "array", items: { type: "string" } },
        steps: { type: "array", items: { type: "string" }, description: "3 short steps" } },
        required: ["name", "protein_per_box", "buy", "steps"] } } }, required: ["dishes"] } },
  { name: "tick_shopping_item", description: "Tick an item on this week's shopping list that Daniel says he bought.",
    input_schema: { type: "object", properties: { item: { type: "string", description: "Item name as on the list" } }, required: ["item"] } },
];

const TOOLS = { chief: CHIEF_TOOLS, sleep: SLEEP_TOOLS, finance: FINANCE_TOOLS, chef: CHEF_TOOLS, quests: QUEST_TOOLS, gym: GYM_TOOLS, supps: SUPP_TOOLS, library: LIBRARY_TOOLS, scent: SCENT_TOOLS };

// ---------- The server ----------

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Coach-Pass",
    };
    const answer = (body, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    // Only my app (which knows the passcode) may use my credits or read my data.
    if (!env.APP_PASSCODE || request.headers.get("X-Coach-Pass") !== env.APP_PASSCODE) {
      return answer({ error: "Wrong passcode" }, 401);
    }

    // Address ending in /sync: the shared copy of my app data (phone <-> Mac).
    if (new URL(request.url).pathname.replace(/\/+$/, "") === "/sync") return sync(request, env, answer);
    if (request.method !== "POST") return answer({ error: "Use POST" }, 405);

    // Check what the app sent, and keep it small so costs stay low.
    const raw = await request.text();
    // Web search results are big, so a chat with Snuk can grow larger than the others.
    if (raw.length > 900000) return answer({ error: "Chat too long. Start a new chat." }, 413);
    let input;
    try {
      input = JSON.parse(raw);
    } catch {
      return answer({ error: "Bad request" }, 400);
    }
    const agent = TOOLS[input.agent] ? input.agent : null;
    if (!agent) return answer({ error: "This app version needs the new server code. Re-paste server/coach-worker.js into Cloudflare." }, 400);

    const messages = Array.isArray(input.messages) ? input.messages : [];
    const valid = messages.length > 0 && messages.length <= 60 &&
      messages.every((m) => m && (m.role === "user" || m.role === "assistant") && (typeof m.content === "string" || Array.isArray(m.content))) &&
      messages[0].role === "user" && messages[messages.length - 1].role === "user";
    if (!valid) return answer({ error: "Bad request" }, 400);

    const clean = (s, fallback) => String(s || fallback).replace(/[^\p{L}\p{N} '-]/gu, "").slice(0, 20) || fallback;
    const names = {
      chief: clean(input.names?.chief, "Ugo"),
      quests: clean(input.names?.quests, "Kran"),
      gym: clean(input.names?.gym, "Bonk"),
      supps: clean(input.names?.supps, "Tuk"),
      library: clean(input.names?.library, "Mook"),
      scent: clean(input.names?.scent, "Snuk"),
      sleep: clean(input.names?.sleep, "Dozo"),
      finance: clean(input.names?.finance, "Pebbo"),
      chef: clean(input.names?.chef, "Sizz"),
    };
    // A briefing is a plain answer: no tools, short.
    const brief = input.brief === true;
    // In a chat the app puts fresh data inside the messages (<app_data> tags),
    // so this prompt stays the same for the whole chat. Claude refuses a chat
    // whose system prompt changed under its earlier hidden "thinking".
    const context = String(input.context || "").slice(0, 30000);
    const dataNote = context
      ? `Daniel's app data right now (JSON):\n${context}`
      : "Daniel's app data (JSON) comes inside <app_data> tags in the messages. The newest one is the current state.";

    // Ask Claude. A web search can pause a long turn ("pause_turn"); then we
    // send the paused reply back so Claude carries on, up to 3 times, and join
    // the pieces into one reply for the app.
    let content = [];
    let stop = null;
    for (let round = 0; round < 4; round++) {
      let res;
      try {
        res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": env.ANTHROPIC_API_KEY,
            "anthropic-version": "2026-10-21",
          },
          body: JSON.stringify({
            model: MODEL,
            max_tokens: 4000,
            system: `${TRIBE}\n\n${PERSONAS[agent](names)}\n\n${dataNote}`,
            ...(brief ? {} : { tools: TOOLS[agent] }),
            messages: content.length ? [...messages, { role: "assistant", content }] : messages,
            output_config: { effort: "low" },
          }),
        });
      } catch {
        return answer({ error: "Couldn't reach Claude" }, 502);
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        // Most common: no credit left, or a wrong API key.
        return answer({ error: data?.error?.message || `Claude API error ${res.status}` }, 502);
      }
      content = content.concat(data.content || []);
      stop = data.stop_reason;
      if (stop !== "pause_turn") break;
    }
    // Send back the reply exactly as Claude wrote it: the app must return it
    // unchanged in the next request (it can contain hidden "thinking" blocks).
    return answer({ content, stop_reason: stop === "pause_turn" ? "end_turn" : stop });
  },
};

// ---------- Sync: one shared copy of my app data ----------
// Kept in Cloudflare KV (a simple storage box) under the key "data", as
// { rev, savedAt, device, data }. "rev" goes up by 1 on every save. A device
// sends the rev it last saw (baseRev); if another device saved in between, the
// save is refused (409) so nothing is overwritten by accident, and the app
// asks me which copy wins.
// Once a day the previous copy is also kept as "backup-YYYY-MM-DD" for 30 days,
// so a bad sync can always be undone from the Cloudflare dashboard.

async function sync(request, env, answer) {
  const box = env.AIOS_DATA;
  if (!box) return answer({ error: "Sync isn't set up on the server yet. See server/SETUP.md, Part 4." }, 501);
  const current = (await box.get("data", "json")) || { rev: 0, savedAt: null, device: "", data: null };

  if (request.method === "GET") {
    // "?since=5": if nothing changed since rev 5, skip sending the whole copy.
    const since = Number(new URL(request.url).searchParams.get("since"));
    if (since === current.rev) return answer({ rev: current.rev, same: true });
    return answer(current);
  }

  if (request.method !== "PUT") return answer({ error: "Use GET or PUT" }, 405);
  const raw = await request.text();
  if (raw.length > 20000000) return answer({ error: "App data too big to sync" }, 413);
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return answer({ error: "Bad request" }, 400);
  }
  if (!input.data || typeof input.data !== "object" || !Array.isArray(input.data.quests)) {
    return answer({ error: "That isn't AI OS data" }, 400);
  }
  // Another device saved since this one last looked: don't overwrite.
  if (input.force !== true && input.baseRev !== current.rev) {
    return answer({ error: "Changed on another device", rev: current.rev, savedAt: current.savedAt, device: current.device }, 409);
  }

  const now = new Date().toISOString();
  // Keep yesterday's (or older) copy once, before replacing it.
  if (current.data && current.savedAt && current.savedAt.slice(0, 10) !== now.slice(0, 10)) {
    await box.put("backup-" + current.savedAt.slice(0, 10), JSON.stringify(current), { expirationTtl: 30 * 24 * 3600 });
  }
  const next = { rev: current.rev + 1, savedAt: now, device: String(input.device || "").slice(0, 30), data: input.data };
  await box.put("data", JSON.stringify(next));
  return answer({ rev: next.rev, savedAt: next.savedAt });
}
