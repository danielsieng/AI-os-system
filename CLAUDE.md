# AI OS: Project Guide

This file tells Claude (and future me) what this app is, how it should look and behave, and how the code is set up. Read it before changing anything.

## Status

- **Version 1 is built** (Dec 2026): home screen, Ascension banner, Daily Quests with XP, levels, streak, 4 PM reset, backup and offline mode. Tested on iPhone and iPad screen sizes.
- Hosting: **GitHub Pages** from the `danielsieng/AI-os-system` repository (branch `main`, root folder). Address: https://danielsieng.github.io/AI-os-system/
- **Version 2 (Gym) is built** (Dec 2026).
- **The Tribe (caveman AI agents) is built** (Dec 2026): Chief Ugo, Kran in Daily Quests, Bonk in Gym, Tuk in Supplements. Asleep until the server is set up (see `server/SETUP.md`).
- **Supplements is built** (Dec 2026).
- **Library and the fun layer are built** (Dec 2026): growing village, weekly mammoth hunt, RPG stats, cave-wall badges, Ugo's nightly briefing, sounds.
- **Shell Shop and Epic quests (with the weekly tribe council) are built** (Dec 2026).
- Next: ideas from the module list (Mate, Finance, ...). Other ideas I liked: sleep keeper, seasons, focus fire, temptation traps.
- **Sleep keeper with Dozo is built** (Dec 2026). See "Sleep keeper" below.
- **Finance with Pebbo, Chef with Sizz, and Ugo's decision room are built** (Dec 2026). See their sections below. YouTube is a locked tile.
- **Cologne Shop with Snuk is built** (Dec 2026). See "Cologne Shop" below.
- **The vision stone, titles and artifacts are built** (Dec 2026, from `IDEAS.md`). See "The why: vision stone, titles and artifacts" below.
- **Sync between devices is built** (Dec 2026): my data syncs between iPhone, iPad and Mac through my Cloudflare worker. See "Sync between my devices" below.
- **Ugo rearranges my day (idea 15) is built** (Dec 2026). See "Ugo rearranges my day" below.
- **To-do list for real life (idea 17) is built** (Dec 2026). See "To-do list" below.
- **Weekly report card (idea 18) is built** (Dec 2026). See "Weekly report card" below.
- **Next, with my OK:** idea 16 (nudges). Details in `IDEAS.md`.
- **Big ideas (planned, not built):** living world, Ugo as a real companion, predictions, seasons, rival tribe, legacy mode, skill-based tribe growth, night ritual, artifacts, mortality clock, procrastination help, a smarter brain for Ugo, and maybe story mode. Details in `IDEAS.md`.

## How to try it

- **On a computer:** open `index.html` in a browser (Chrome or Safari). Everything works except offline mode, which needs a real web address.
- **On iPhone/iPad:** once the app is online, open its address in Safari, tap the Share button, then "Add to Home Screen".
- **After changing any file**, bump `VERSION` in `service-worker.js` (e.g. `aios-v2`) so phones pick up the new version.

## About me (the builder)

- I'm a beginner. Explain things in plain words, with no jargon unless you explain it too.
- **Ask me before any big decision**, such as adding a library or framework, changing how data is saved, changing the folder layout, or anything that deletes data. Small fixes are fine without asking.
- After each change, tell me in 2 or 3 sentences what changed and how to try it.
- Keep the code as simple as possible. Fewer files and fewer tools are better than clever ones.

## About me (the person) (Dec 2026)

Worked out in a long chat about turning AI OS into a real assistant, not just a tracker. Use this everywhere. The app keeps its own editable copy in **Settings & backup → About me** (`data.profile.text`, starter text in `Storage.STARTER_PROFILE`), which every caveman reads in `Tribe.context()` as `aboutDaniel`.

- **Work:** I own a donut shop and work nights: in about 9 PM (sometimes 10 PM Sunday), out about 8:30 to 9 AM, seven nights a week. Hours are mostly fixed; when they slip, it's my habits, not the shop.
- **Sleep is the root problem.** Good day: asleep by 11 AM to noon. Bad day: asleep at 4 or 5 PM, wake at 9 or 10 PM, late for work. **Target: asleep by 1 PM at the latest.**
- **What breaks my sleep:** binge-watching shows or YouTube on my iPad after work, because I feel I don't get enough me time. A show hooks me; it isn't about a rough shift. I ignore reminders mid-binge, so help must come **before** I press play ("how many episodes today?"). Bedtime stays fixed; me time is whatever fits before it.
- **Gym:** goal is strong and shredded. About **4 gym days a week**, after my shift, moderate so I can still sleep. Push / pull / legs in order. I skip legs because I don't see them as important, so **legs is the easy day** (leg press, a few machines, in and out).
- **Food:** honestly bad. One real meal a day (like chicken breast, rice, potato), the rest snacks and pastries. Low on protein. Gas-station coffee always comes with croissants and an energy drink. Plan: coffee at home, straight to work, and pack a second real meal at the same time. I like Asian food and eat anything.
- **Money (personal only, the shop is separate):** I don't track and want to spend less. Most goes on food, then random stuff. **No bank connection** (privacy). Card: I'll drop in a weekly statement. Cash: I take out a set amount for the week and only the withdrawal is tracked. **Fun money cap: $100 a week** (eating out and random stuff, not bills or groceries). **Anything over $50: wait a day.**
- **Decisions I get stuck on:** cleaning my room vs. the gym, and buying this or that. I want **one straight answer with one reason**, not a pros-and-cons list.
- **YouTube (later):** anime character breakdowns (who they are and the main takeaway). First pick: Ashito Aoi from *Ao Ashi*.
- **How Ugo (and every caveman) talks to me:** short and specific. Every line uses my real data. If a message could have been sent to anyone, it's slop.

### The assistant plan (Dec 2026)

Built one step at a time, with my OK between steps: 1) teach the tribe about me (done), 2) Sleep keeper with a "Me time" button (done), 3) Finance (done), 4) Chef (done), 5) Ugo as my decision room (done), 6) YouTube as a locked tile (done). For steps 3 to 6 I said "decide small things yourself", so Claude picked the caveman names (Pebbo, Sizz); I can rename them.

## What the app is

**AI OS** is my personal "operating system" for leveling up my life. It's a web app that I add to my iPhone home screen (and iPad), so it opens full screen like a real app.

When it opens, it shows a **futuristic, animated home screen** with **one tile per module**. Tapping a tile opens that module.

### Main quest: "Ascension"

At the top of the home screen is my main quest, **Ascension**, shown as a banner with my level and progress. Ascension has phases, in this order:

1. **Body** (training, sleep, nutrition)
2. **Mindset** (discipline, focus, learning)
3. **Money**
4. **YouTube channel**

Body and Mindset come first. Money and YouTube are shown on the banner as locked or "upcoming" until I decide to unlock them.

## My schedule (important)

I work nights. **My "day" runs from about 5 PM to 10 AM.**

- A day does **not** reset at midnight. It resets at a fixed **day reset time** of **4:00 PM** (decided), just before I wake, so a quest done at 3 AM counts for the day that started the evening before.
- All "today", streaks and daily stats use this rule. Keep the reset time in one setting so it's easy to change.
- Greetings and wording should fit this, for example "Good evening" when I wake up, not "Good morning".

## Visual style: original, designed by me

- The look is **my own original design**. Do **not** copy Jarvis, Iron Man, Solo Leveling's art, or any existing app or game UI. Solo Leveling only inspires the *idea* of daily quests and leveling, not the visuals.
- Feel: a cave wall painted by firelight: dark, warm, hand-made, with smooth animations. (Started as "futuristic"; changed to the Cave Wall look in Dec 2026.)
- Animations should be subtle and quick (under about half a second), and run smoothly on an iPhone. Respect the iPhone "Reduce Motion" setting by turning big animations off when it is on.
- All colors, fonts and glow strength live in **one place** (CSS variables at the top of `styles.css`) so I can restyle the whole app by editing a few lines.
- Design for phone first (portrait), then make sure it also looks good on iPad (more tiles per row).
- **Wide screens (MacBook, iPad Pro sideways, 1180 points or wider):** three panels side by side (my idea, Dec 2026): home on the left, the module I open in the middle (epic quests by default), Shell Shop on the right. Every module (from a tab or a tile) opens as its own full page instead (my ask, Dec 2026); Home brings the three panels back. Phones keep one screen at a time. Code: the "Wide screens" part of `app.js` and the end of `styles.css`.
- **Tab bar** (my ask, Dec 2026): a bar along the top of every screen with Home plus one tab per built module (drawn from `MODULES` in `app.js`, so a new module gets its tab by itself). It scrolls sideways on a phone. The open module's tab glows.
- Buttons and tiles must be big enough to tap easily (at least 44 by 44 points).

### Theme: "Cave Wall" (picked by me, Dec 2026)

Chosen from three samples (Cave Wall, Campfire, Blacklight Glyph) because the old "Nocturne" look felt like any other habit tracker. All values are CSS variables at the top of `styles.css`; the look itself is in the "Cave Wall look" section at the end of it.

- Background: dark cave rock (`#1F1812`) with a fine stone texture and a warm firelight glow in the top corner that flickers slowly (this replaced the drifting neon lines).
- Main color: ochre paint (`#E0973F`). Level number: red ochre (`#C4492E`). XP and rewards: pale gold (`#F2C96B`).
- Text: bone white (`#EFE3CC`), dimmed text faded charcoal (`#A8957B`).
- Fonts (in `fonts/`, so they work offline): **Caveat Brush** for painted headings, tab names and Ugo's words; **Rubik Dirt** for the big ASCENSION word, level numbers and celebrations; **Work Sans** for everything else.
- Cards have uneven corners and 2px chalky borders; locked things use dashed borders. Module icons are painted in different colors (ochre, red, bone, leaf green, flower pink).
- XP on the Ascension banner is shown as tally marks (groups of five) instead of a glowing bar.

## Modules

Each module is one tile on the home screen.

| Order | Module | What it does | When |
|---|---|---|---|
| 1 | **Daily Quests** | Solo Leveling style daily tasks that give XP | **Version 1** |
| 2 | **Gym** | Log workouts, sets, reps, weights | **Version 2** |
| 2b | **Sleep keeper** | Sleep log, bedtime, "Me time" episode promise | **Built** (see below) |
| 3 | Mate | Room cleaning tasks and checklists | Later |
| 4 | **Tribe** (AI agents) | Caveman agents: Chief + one per module | **Built** (see below) |
| 5 | **Supplements** | Track what I take and when | **Built** (see below) |
| 6 | **Library** | Books, reading log, notes | **Built** (see below) |
| 7 | **Cologne Shop** | Niche colognes researched by Snuk, my shelf, wishlist | **Built** (see below) |
| 8 | **Finance** | Fun money, spends, card statement, sleep-on-it list | **Built** (see below) |
| 8b | **Chef** | Weekly meal prep, shopping list, prep order | **Built** (see below) |
| 8c | YouTube | Anime character breakdowns | Later (locked tile) |
| 9 | News | News briefing | Later |
| 10 | Stock briefing | Market and stock summary | Later |

Modules that aren't built yet show on the home screen as **locked tiles** (dimmed, with "Coming soon"), so I can see the whole plan.

Modules that need outside information (the Tribe, news, stocks) will need internet services and maybe API keys later. **Ask me before adding any of those.**

## Version 1: home screen + Daily Quests

### Home screen
- Animated "boot up" intro when the app opens (short, and can be skipped by tapping).
- Ascension banner at the top: player level, XP bar, current phase.
- Grid of module tiles below. Only Daily Quests is active; the rest are locked.

### Daily Quests
- A list of today's quests. **Starter quests** (I'll add more later):

  | Quest | Stat | XP |
  |---|---|---|
  | Take a shower after I wake up | Body | 10 |
  | Get to work on time | Mindset | 20 |
  | Take my supplements | Body | 10 |
  | Do skincare before bed | Body | 10 |

- I can add, edit and delete quests, and set how much XP each one gives.
- Each quest belongs to a stat (Body or Mindset to start).
- Tapping a quest marks it done, with a satisfying animation, and adds XP.
- Completing all quests for the day gives a bonus and a "Daily Quest Complete" screen.
- Quests reset at the day reset time (see "My schedule").
- **Streak**: number of days in a row I finished all quests.
- **Levels**: XP adds up to a player level. Keep the level formula simple and in one function so it's easy to tune.
- Unfinished quests: no punishment in V1, the streak just breaks. (A "penalty" idea can come later; ask me first.)

### Done when
- I can add the app to my iPhone home screen and it opens full screen with no browser bar.
- My quests, XP, level and streak are still there after closing and reopening the app.
- It works with no internet once it has been opened once.

## Version 2: Gym

Planned with me in Dec 2026. I train **about 4 days a week** (changed from 5 to 6 in Dec 2026), after my shift and moderate so I can still sleep, on a **push / pull / legs** split, in **pounds**. **Legs is the easy day** (machines, in and out): starter Legs is Leg Press, Leg Extension, Leg Curl, Calf Raise. The Gym screen shows "This week: X of 4 gym days" (`Gym.WEEKLY_GOAL`).

- **Routines:** Push, Pull and Legs templates with starter exercises, which I can edit (one exercise per line).
- **Next up:** the Gym screen suggests the next routine in the rotation (after Push comes Pull, and so on), with one big Start button. I can also pick another routine.
- **Logging:** each set is weight (lb) × reps. New sets are pre-filled from my last set or my last workout, so most of the time I just tap ✓. I can add sets and exercises during the workout.
- **Rest timer:** starts when I tick a set (default 90 seconds), with −15 / +15 / Skip.
- **Finish:** +30 Body XP per workout, plus +10 for every personal best (heavier than my previous best on that exercise; the first time doing an exercise doesn't count as a PR).
- **Personal bests and history:** best set per exercise, and a list of recent workouts.
- **Daily quest link:** a "Go to the gym (or rest day)" daily quest (Body, 15 XP) ticks itself when I finish a workout. On rest days I tap "Log rest day" so my streak doesn't break.
- A workout in progress is saved, so closing the app mid-workout doesn't lose it.

## Supplements (built Dec 2026)

My list: creatine (whenever I can), omega-3 fish oil, D3 + K2, magnesium, ashwagandha, L-theanine, protein powder.

- A checklist per day (resets at 4 PM like quests), grouped by time of day: when I wake up, with a meal, any time, before bed. Starter times were picked by Claude; I can change them (✎).
- Ticking everything ticks my "Take my supplements" daily quest by itself (`auto: "supps"`).
- Optional amount and "servings left" per supplement. Ticking counts the bottle down; it warns when 7 or fewer are left.
- An **info card** (i) per supplement: what it is, benefits, good to know, evidence strength, sources (researched Dec 2026, in `Supps.INFO`). General info only, **no doses**, always with a "not medical advice" note.
- Tribe member: **Tuk**, the Medicine man (lime green, leaf crown). Ticks what I say I took, adds supplements, sets stock; asks first to un-tick, edit or delete.

## Sleep keeper (built Dec 2026, `modules/sleep.js`)

Step 2 of the assistant plan. I picked the caveman's name: **Dozo**.

- **Bedtime:** asleep by 1 PM (`data.sleep.bedtime`, "13:00", changeable with ✎: 11 AM to 2 PM). Shows go off 15 minutes before (`windDown`).
- **Sleep log, no typing:** "Asleep now" and "Awake now" buttons, −15 / +15 to fix the last times, and if I forgot to tap Asleep, quick picks (10 AM to 5 PM). A sleep belongs to the night before it (`Sleep.nightKey()` steps back 8 hours), because I fall asleep around the 4 PM reset on bad days. Last 7 sleeps listed, green = on time, red = bad night (an hour or more late, or under 6 hours).
- **Me time:** tapped *before* I press play (a home card shows it from 6 AM to 4 PM). Pick episode length (20 / 30 / 45 / 60 min, remembered) and how many; counts that don't fit before the shows-off time are greyed out. Then a countdown card on home and the Sleep screen with "Done watching". When time's up the card says "Going to sleep".
- **Kept my word?** Worked out from "Done watching" or my logged sleep time (15 minutes of slack). If neither, the next night Dozo asks Yes / No.
- **XP:** +10 Body for asleep by bedtime (once a night), +5 Mindset for keeping my word. Stored per day in `log[day].sleep` ({kind, xp, stat}).
- **Tribe:** sleep data is in `Tribe.context()` (`sleep`), so Ugo's briefing and Bonk (lighter after a bad night) use it. Dozo's tools: `log_sleep`, `start_me_time` (act alone), `set_bedtime` (asks me). Moon-blue (`--moon`), floppy fur nightcap with a moon stone, hide tent with a painted moon on the left of the village, below the cave wall.
- Saved data: `data.sleep` { bedtime, windDown, episodeMin, nights: [{id, asleep, woke}], metime: [{day, start, episodes, len, stopAt, done, kept}] } (data version 11), name in `data.tribe.names.sleep`.
- **Bedtime lock (outside the app):** I set an iPad Screen Time schedule from 12:45 PM that blocks streaming apps, with a passcode someone else typed (Claude's steps, Dec 2026).

## Finance (built Dec 2026, `modules/finance.js`)

Step 3 of the assistant plan. My personal money only; the shop is separate. No bank connection.

- **Fun money:** $100 a week (`data.finance.cap`), Monday to Sunday by my 4 PM day. Counts Eating out, Random and Cash (withdrawals); Groceries and "Bills & gas" don't. Home card and tile show what's left; the Finance screen shows the week by category, this week's spends (✕ twice to delete) and the last 4 weeks as bars.
- **Logging:** "+ Spend" and "+ Cash out" (amount, optional what, category chips). A fun spend over $50 asks "Sleep on it?" first.
- **Sleep on it:** anything over $50 (`waitOver`) goes on a list and can only be marked Bought after the next 4 PM reset. "Let it go" gives +5 Mindset XP.
- **Card statement:** pick the bank's CSV file or paste the charges. The app reads date, description and amount (plain JavaScript, no library), leaves out payments, refunds and credits, guesses the category from the merchant (`Finance.GUESS`), and shows a check list where I tap to change a category or leave a line out. Lines already added are skipped. The statement's dates decide which week they count for.
- **XP:** +25 Mindset for a whole week under the cap (checked the next week, once), +5 for letting a wish go. Stored per day in `log[day].money` ({kind, xp, stat}).
- **Grocery money:** $75 a week (`data.finance.food`), used by the Chef.
- Tribe member: **Pebbo**, the Money keeper (lichen green `--pebble`, short dark beard, squinting eye, pebble headband and necklace, low stone hut with tally marks next to Ugo's tent). Tools: `log_spend` (refuses fun spends over $50), `sleep_on_it`, `mark_bought`, `let_it_go` act alone; `delete_spend` asks me. General budgeting only, no investment advice.
- Saved data: `data.finance` { cap, waitOver, food, entries: [{id, day, amount, what, cat, source, ref}], waits: [{id, what, price, day}], rewarded: [weeks] } (data version 12).

## Chef (built Dec 2026, `modules/chef.js`)

Step 4 of the assistant plan.

- Each week: **4 high-protein, mostly Asian-style dishes**, 4 boxes each (16 boxes for my 14 meals: one packed for work, one before bed). A new week picks from 8 starter dishes (`Chef.DISHES`, rough Dec 2026 prices and protein) and swaps pricey ones until the shopping list fits my grocery money. "Swap" picks others; Sizz can write a fresh plan.
- **Tonight:** which box to pack for work and which to eat before bed.
- **Shopping list:** tick items off at the store (same item for two dishes is one line); pantry items listed apart. "Shopping done" opens a Finance groceries spend with the total filled in.
- **Prep order:** two cook nights (Monday and Thursday, before my shift), two dishes each, about 45 to 50 minutes, rice first. "Cooked and packed" marks it.
- **"Coffee made, meal packed?"** daily quest (Body, 15 XP, my pick, Dec 2026): added in data version 14. Coffee at home instead of the gas station, and a real meal packed for work.
- Tribe member: **Sizz**, the Fire cook (toasted rice `--rice`, round red-cheeked face, knotted head cloth, wooden spoon; open cook shelter right of Bonk's cave, cooking pot by the fire). Tools: `set_meal_plan`, `tick_shopping_item` (act alone).
- Saved data: `data.chef` { plan: { week, dishes, got, cooked, by }, shuffle } (data version 13). The coffee quest came in data version 14.

## Ugo's decision room (built Dec 2026)

Step 5. A "Stuck on a choice?" card on home (when the tribe is awake): type a question or tap "Gym or clean my room?" / "Eat out or my box?". It opens Ugo's chat, and he checks my sleep, fun money left and next workout, then gives one answer with one reason (no pros-and-cons). A buy over $50 gets "wait a day" and he orders Pebbo to put it on the sleep-on-it list. Code: `Tribe.decideHtml()` / `Tribe.decide()`, rules in the Chief's persona in the worker.

## Ugo rearranges my day (built Dec 2026, `modules/dayplan.js`)

Idea 15 from `IDEAS.md`. My picks (Dec 2026): only what I tell Ugo (no phone calendar), up to 7 days ahead, a home card that opens the day, and Ugo may move that one day's bedtime on his own.

- **How:** I tell Ugo in chat that something is coming up (or tap "Something's coming up"). He asks up to 3 cavemen it touches with `ask_agent` ("Advice only, change nothing"): Dozo for bedtime, Bonk for the gym, Sizz for food, Pebbo if it costs money. Then he picks ONE plan and saves it himself with `plan_day` (acts alone, no Allow).
- **A plan** belongs to one app day (4 PM to 4 PM): the event, one line on why, a timeline (5 to 12 steps, `changed` marks what moved), and an optional one-day bedtime (asleep by 6:00 AM to 3:59 PM). A new plan for the same day replaces the old one.
- **Bedtime:** `Sleep.bedtime(day)` uses the plan's bedtime for that day only, so Me time, the Sleep screen ("Moved for today by Ugo's plan") and the asleep-on-time XP all follow it. My everyday bedtime (`data.sleep.bedtime`) never changes here; changing that still goes through Dozo and asks me.
- **Home card:** "Tomorrow · rearranged by Ugo" for the next planned day. Tapping it opens the day as a timeline with a big **Undo** (two taps). Undo deletes the plan, so the day and its bedtime go back to normal.
- **Tribe:** every caveman sees `dayPlans` in `Tribe.context()` (the next 8 app days spelled out, so "2 PM Saturday" lands on the day that started Friday, and the saved plans). The Chief's steps are in his persona in the worker.
- **Cost:** a planning chat is about 3 to 5 normal chats (Ugo asks 2 or 3 cavemen), a few cents a month on Haiku.
- Saved data: `data.days` { plans: [{ day, event, why, bedtime, blocks: [{time, what, changed}], made }] } (data version 15).

## To-do list (built Dec 2026, `modules/todos.js`)

Idea 17 from `IDEAS.md`. My picks (Dec 2026): a section on the Daily Quests screen (not its own tile), kept by Kran, 5 XP each.

- **One-off tasks** (clean my room, an errand, a bill, a call) in a "To-do" section under my daily quests. "+ To-do" opens a sheet: a few words and an optional day (Any day, Tonight, Tomorrow, then the next days). Tap a to-do to tick it (+5 Mindset XP), ✎ to edit or delete (two taps).
- **Apart from daily quests:** a to-do never touches my streak or the all-quests bonus. Its XP goes into the day it was done (`log[day].todo` = [{id, xp, stat}]) and counts for levels, the hunt and shells like any XP. Un-ticking takes it back.
- **Order:** late and tonight first (red "Late" tag), then by day, then any day. Done tonight stays at the bottom, crossed out. The Quests tile shows "· 2 to-dos".
- **Old to-dos don't pile up:** a week after it was added (or a week past its day), a to-do gets a dashed border and "Left for a week. Kran asks: Do it · Move it · Drop it". Plain buttons, so they work with the tribe asleep. Moving it counts as fresh for another week.
- **Tribe:** `todos` in `Tribe.context()`. Kran's tools: `add_todo`, `tick_todo`, `move_todo` (act alone), `delete_todo` (asks me). "Remind me to pay the phone bill Friday" in any chat (or Ugo's order) adds it. Ugo's briefing ends line 3 with tonight's to-do when one is due, and his day plans fit in to-dos due that day.
- Saved data: `data.todos` { items: [{ id, text, due, added, done }] } (`due`, `added`, `done` are app day keys; data version 16).

## Weekly report card (built Dec 2026, `modules/report.js`)

Idea 18 from `IDEAS.md`, an upgrade to the weekly council. My picks (Dec 2026): Sunday when I wake, straight but not mean, the fix becomes a goal, old cards on the epic quests screen.

- **When:** the first time I open the app on Sunday (my 4 PM day), a "Weekly report card" home card shows for that day (✕ hides it). It covers **Monday to Saturday night** (6 nights); Sunday's own night counts toward next week's card.
- **The numbers** (plain counting on the phone): asleep on time (X of 6 nights, plus average asleep time), gym (X of 4 days), fun money (spent of $100), real meals packed (nights I ticked "Coffee made, meal packed?"). Each has an arrow against the week before (▲ better, ▼ worse, = same; for money, less is better).
- **Ugo's three lines:** Win, Slip, Fix, from one small Claude call a week (the same brief call as the nightly briefing, no server change). Straight about the slip, with its number. Without the tribe, the numbers still show.
- **The fix becomes a goal:** it goes in as the first of next week's 3 goals (marked `fix: true`). The council keeps it: `Ascension.setGoals` puts it back if the council leaves it out, and the council is still "not held" until the other goals are set. "Hold the council ›" is on the card.
- **Kept:** every card is saved; "Past report cards" on the epic quests screen lists them (tap one to open it). Ugo sees the last 4 in `Tribe.context()` (`reportCards`).
- Saved data: `data.reports` { cards: [{ week (Monday key), made, nums, prev, lines: {win, slip, fix}, hidden }] } (data version 17).

## Library (built Dec 2026)

My idea; Claude picked the agent's name (I said I didn't need to choose).

- Books in three lists: Reading now, Want to read, Finished. Optional author and page count.
- **Log pages:** "what page are you on now?" gives 1 Focus (Mindset) XP per 2 pages (max 30 per log). Finishing a book gives +50 XP and a "Scroll Complete" screen.
- **Notes** per book (lessons, quotes); the newest shows on the book card.
- No daily reading quest was added (it would change my streak). Ask me before adding one.
- Tribe member: **Mook**, the Lore keeper (violet, round bone glasses, bark scroll). Adds books, logs reading, saves notes, suggests real books for my main quest, quizzes me on my notes; asks first to finish, edit or delete a book.

## The fun layer (built Dec 2026, `modules/game.js`)

I asked for all of these:

- **Village grows:** its name follows my level (Camp, Village at 5, Big village at 10, Legend village at 20). Level 5 adds a fence, 10 adds bunting, 20 a bigger fire. My **best-ever streak** unlocks torches (3), a totem pole (7), a mammoth statue (14) and a stone circle (30). Huts get torches as their caveman's rank grows. A label shows the next unlock.
- **Weekly mammoth hunt:** each week (Monday to Sunday, by my 4 PM day) a named beast appears. All XP I earn that week is damage. HP starts at 600 and grows 100 per win (max 1500). A win gives +100 XP, a celebration and a tusk trophy in the village. Shown on the home screen and at the edge of the village.
- **RPG stats** on the home screen: Strength (gym XP), Vitality (other Body XP), Focus (Mindset and reading XP). Stat level = 1 + XP / 100.
- **Cave wall:** 21 badges on the Tribe screen, kept forever once earned. Tap one to see what it's for.
- **Bigger village** (my ask, Dec 2026): a taller scene with a cliff and waterfall, a river with a bridge, and a meadow. The cave wall paints my real wins (hand print per 5 levels, mammoths, lifters, bears, scrolls; tap to read it). A shell market stall shows my shell count (tap opens the Shell Shop) and a night-watch tower's lantern burns during my shift (5 PM to 10 AM). Tribe folk move in as I level up: kids (Lv 1), wolf pup that follows Ugo (2), fisher (3), hide weaver (5), root farm (8), a new family hut (12).
- **Ugo's nightly briefing:** the first time I open the app each day (after 4 PM), Ugo writes **3 lines max** on the home screen (one small Claude call a day, no tools): sleep (bedtime and an episode limit), gym (what's next, lighter if I slept badly), and money or food. Each line must use my real data. On Mondays one line touches last week. ✕ hides it for the day.
- **Extras:** little sounds when ticking things and on celebrations (off switch in Settings & backup), and the whole tribe dances on the Daily Quest Complete screen.
- **Night journal** (my idea, Dec 2026): a home card with five big buttons, energy 1 (Drained) to 5 (Fired up), no typing needed, plus an optional short note. +5 Mindset XP once a night. Little bars show the week's energy. Ugo sees the last 14 nights and uses them at the council.
- **Monthly boss** (my idea, Dec 2026): a horned cave bear each calendar month (by my 4 PM day). Only epic quest steps hurt it: each week of the month where I finish at least one step lands a strike (weekly goals don't count). 3 strikes wins +300 XP (30 shells), a "Falls!" celebration and a horned-skull trophy in the village. Tapping the card opens epic quests.
- **Night sky, expeditions and bets** (my picks, Dec 2026, `modules/adventures.js`):
  - **Night sky:** every fully cleared night is a star (in the village sky and in a Night sky section on the Tribe screen). 30 stars make a constellation, drawn with lines that grow star by star; brighter stars were bigger nights. A finished one gets a celebration and a starter name; tap it to rename.
  - **Expeditions:** send any caveman but Ugo out for shells (short trip 6 h / 10 shells / 1 find, long trip 24 h / 25 shells / 2 finds), from his card on the Tribe screen. He's gone from the village while away. When he's back (checked every minute and after saves; needs the server), he runs his order with his own tools (Snuk saves colognes, Mook adds books; the others only describe) and a home card shows his report. Risky actions are always denied on a trip.
  - **Bets:** in the Shell Shop, bet 10 / 25 / 50 shells on gym nights, cleared nights, journal nights or pages read, counted from the night I bet to Sunday. One bet at a time. Reach it and it pays double at once; miss it and Ugo keeps the stake. A home card shows a running bet.
  - Shells: stakes and trips count as spent, bet wins count as earned (`Shop.earned` / `Shop.spent`). Saved data: `data.sky` { names, done, seeded }, `data.expeditions.trips`, `data.bets.items` (data version 9).
- Saved data: `data.game` (hunts, bosses, badges, sound, briefing), per day `log[day].journal` ({energy, note, xp}) and `log[day].boss`, `data.library`, and per day `log[day].read` and `log[day].hunt`.

## The why: vision stone, titles and artifacts (built Dec 2026)

My decisions: one creed for my whole life plus one line per phase; a starter list of titles I can rename, fading after 2 weeks of slacking; a trophy cave for my real wins.

- **Vision stone** (`modules/vision.js`): a small card on the home screen shows my creed ("Carve your vision stone" when empty). Tapping it, or the carved stone in the village, opens a sheet to read and edit it. The words are always mine. Ticking a quest or an epic step shows which line it fed in the toast ("+15 XP · strong provider", picked by the quest's stat or the epic's phase). Editing more than 30 days after carving keeps the old version as a smaller stone (history); small fixes before that keep the carving date. After a year the card says it's time to re-carve.
- **Ugo and the why:** the stone is in `Tribe.context()`. When I'm slipping (streak just broke, or journal energy averaging 2 or less) he reminds me of my why in my own words.
- **Titles** (`modules/vision.js`): worked out from my last 14 nights, so they fade on their own. Iron Hunter / Iron Chief (4 / 8 workouts), Keeper of Scrolls / Lore Master (50 / 150 pages), Flame Bearer / Fire Walker (7 / 12 cleared nights), Night Warden / Night Sentinel (7 / 12 journal nights), Stone Mind / Mountain Mind (2 / 5 epic steps), Herb Keeper / Herb Sage (10 / 14 supplement days). None: Wanderer. Shown under the greeting; tapping opens progress, rename (✎), Show, and every title I've held with dates. A toast for a new title, silence when one fades. The cavemen call me by it.
- **Artifacts** (`modules/artifacts.js`): kept forever in `data.artifacts.items`, even if what made them is deleted. Spear (first 135/185/225/275/315/405 lb on bench, squat, deadlift, overhead press or row; if one night crosses several weights, only the heaviest is crafted), scroll (every finished book), fang necklace (best streak 7/14/30/60/100), stone axe (every finished epic quest), cave club (25th/50th/100th workout). Each has an original drawing, my real numbers and date. Checked in `Game.check()`; a new one gets a celebration. The first run crafted my past wins quietly with one toast. Shown in the **Trophy cave** under the cave wall on the Tribe screen; tap one to see it big with its story.
- Saved data: `data.vision` { creed, lines, carved, history }, `data.titles` { names, shown, held }, `data.artifacts` { items, seeded } (data version 7).

## Cologne Shop (built Dec 2026, `modules/colognes.js`)

My idea; Claude picked the agent's name (I said "you give it a name"). I chose live web search for research.

- My scent notebook in three lists: **My shelf** (I own it), **Wishlist**, **Researched**. Nothing is bought in the app. + adds one by hand (name, house); a card that isn't researched yet has an "Ask Snuk" button.
- Each card: how it smells in plain words, top / heart / base notes, when to wear it, seasons, a verdict (underrated, fairly rated, overrated) with a reason, the price in USD with bottle size (and decants) and the date it was checked, up to 3 similar scents, and source links. The bottle drawing is tinted by its seasons.
- Tribe member: **Snuk**, the Scent tracker (dusty pink, big hooked nose for sniffing, topknot with a flower, clay vial). Focuses on **niche** houses; designer only when I ask or as a cheaper alternative. Researches with **web search** (`WEB_SEARCH` and `WEB_SEARCHES` at the top of the worker, about $0.01 per search, at most 4 per message; set `WEB_SEARCH = false` for memory only), then saves the card with `save_cologne`. `move_cologne` acts alone; `delete_cologne` asks me. Ugo can send him orders (`ask_agent` "scent").
- The worker handles `pause_turn` (a long web search) by continuing up to 3 times, and allows bigger chats for Snuk (search results are large).
- Saved data: `data.colognes.items` (data version 8), name in `data.tribe.names.scent`.

## Shell Shop (built Dec 2026, `modules/shop.js`)

- I earn **1 shell per 10 XP** (worked out from my total XP) and spend them on **real-life rewards I choose** (starter list: gaming hour 30, sleep in 40, cheat meal 60, takeout 80, gym gear 250, new game 400). Add, edit, delete rewards.
- Buying needs two taps, shows "Reward Unlocked", and is kept in a history. Opened from the shell chip next to the streak on the home screen.
- Ugo can add rewards; buying through Ugo needs my Allow.

## Epic quests and the weekly council (built Dec 2026, `modules/ascension.js`)

- Tapping the **Ascension banner** opens epic quests: big goals per phase (Body, Mindset, Money, YouTube) with steps. +20 XP per step, +150 XP for finishing one (XP goes to the phase's stat). Un-ticking the same day takes the XP back.
- **3 weekly goals** (+20 XP each). On Sunday the weekly report card's fix becomes one of next week's goals (see "Weekly report card"). I can add my own, or hold a **tribe council**: Ugo reviews my week (can ask up to 2 members for reports) and sets 3 measurable goals. On Sunday the council sets next week's goals, and the home screen shows a "Tribe council tonight" card.
- Ugo's tools for this: set_weekly_goals, tick_weekly_goal, add_epic, tick_epic_step, delete_epic (asks me), add_reward, buy_reward (asks me).
- Saved data: `data.shop` (rewards, bought), `data.epic` (quests, weeks), and per day `log[day].epic`.

## The Tribe: caveman AI agents (built Dec 2026)

My AI agents are a **tribe of original caveman characters** (my idea, Dec 2026). They are real agents: they **act on their own** using tools, and ask me first for risky things.

| Agent | Name (mine) | Lives in | Does |
|---|---|---|---|
| Chief | **Ugo** | Tribe tile on the home screen | Sees everything, plans my night, gives orders to the others (`ask_agent`), rearranges a day when something comes up (`plan_day`) |
| Quest keeper | **Kran** | Daily Quests | Ticks, adds, edits, deletes quests; keeps my to-do list |
| Gym brute | **Bonk** | Gym | Starts workouts, sets target weights, finishes workouts, logs rest days, edits routines |
| Medicine man | **Tuk** | Supplements | Ticks supplements, adds them, sets bottle stock, explains what each does (no doses) |
| Lore keeper | **Mook** | Library | Adds books, logs reading, saves notes, suggests books, quizzes me |
| Sleep keeper | **Dozo** | Sleep keeper | Logs my sleep, sets my Me time promise, checks I kept it, changes bedtime (asks me) |
| Money keeper | **Pebbo** | Finance | Logs spends and cash, sleep-on-it list, knows my fun money left |
| Fire cook | **Sizz** | Chef | Writes the weekly meal plan, ticks shopping items |
| Scent tracker | **Snuk** | Cologne Shop | Researches colognes on the web (niche first), fills in cards, moves them to my shelf or wishlist |

- **Acts alone** (safe, easy to undo): tick a quest, add a quest, start a workout, set targets, add an exercise.
- **Asks me first** (Allow / Deny in the chat): un-tick, edit or delete a quest, finish a workout, log a rest day, change a routine. List lives in `Tribe.NEEDS_OK`.
- Agents never tick gym sets for me, and only tick quests I said I did.
- **Tribe screen:** a living **village** (my idea, Dec 2026, `modules/village.js`): each agent has a hut (Ugo's hide tent, Kran's stone hut and quest tablet, Bonk's cave gym, Tuk's leafy herb hut and stone bowl, Mook's tree-stump scroll hut, Snuk's round clay hut with drying flowers and an incense pot; Snuk's hut took the old "SOON" plot, so the next member needs a new spot), walks around, works at his spot, and acts out real actions with speech bubbles (the Chief walks over to give orders). They sleep when the server isn't set up. Tap a caveman to talk to him. Below: a card for the picked agent with status and a **rank** (Pebble, Flint, Bone, Stone, Mammoth, Fire, Legend) that grows with the XP of its area. Names are renamable (✎).
- **Talk style:** friendly caveman, easy to read, short and specific: every line uses my real data, no generic lines (see "About me").
- **Every new module gets its own tribe member**, with its own caveman face, tools and spot under the Chief.
- **Code:** `modules/tribe.js` (agents, actions, chat, Tribe screen, faces). Brain: `server/coach-worker.js` on Cloudflare Workers (personas, tool list, Claude call). The app runs the actions on the phone and sends results back; Claude's replies are kept unchanged in the conversation.
- **Model:** Claude **Haiku 5.5** (`claude-haiku-5-5`), about $0.50/month at 30 chats a day. Switch to `claude-sonnet-5-5` in the worker's `MODEL` line for smarter agents (about $8/month).
- **Server setup:** `server/SETUP.md`. After any change to the worker, I re-paste it into Cloudflare. API key and passcode live only in Cloudflare secrets; my monthly spend limit is set in the Claude Console.
- **Chats** are kept in memory only, cleared when the app closes.

## How it's built (tech)

**Decided (Dec 2026):** plain HTML, CSS and JavaScript as a PWA.

- **Plain HTML, CSS and JavaScript.** No frameworks, no build tools, no installs needed. Open `index.html` and it works.
- It's a **PWA** (Progressive Web App): a website with a small "manifest" file and app icon, so iPhone lets me add it to the home screen and it opens full screen. A small "service worker" file makes it work offline.
- **Data is saved on the device** using the browser's `localStorage` (a small built-in storage box in the browser). No accounts, no server, no cloud for now.
  - All saving and loading goes through one file (`storage.js`) so it can be swapped for cloud sync later without touching the rest of the app.
  - Note: if I delete the app from my home screen or clear Safari data, the saved data is lost. Add an **Export / Import backup** button (saves a file I can keep) so I don't lose progress.
  - Each device keeps its own copy, and **sync** (my ask, Dec 2026) keeps them the same. See "Sync between my devices".

### Sync between my devices (built Dec 2026)

- One shared copy of my data lives in **Cloudflare KV** (a simple storage box) on my own tribe worker, bound as `AIOS_DATA`, key `data` = { rev, savedAt, device, data }. The worker answers `GET` / `PUT` at `<server address>/sync` with the same passcode as the Tribe. Setup: `server/SETUP.md`, Part 4.
- App side: `Sync` at the bottom of `storage.js`. Switched on per device (Settings & backup → "Sync my data through my tribe server"), stored in `localStorage` `aios-sync` { on, rev, dirty, last }, not in my data.
- `Storage.save()` marks the device "dirty" and sends the whole data 4 seconds later (and when I leave the app). The app pulls when it opens, when I come back to it, and when it goes online.
- **Safety:** each save sends the rev it last saw; if another device saved in between the server refuses (409). Then, if this device has no unsent changes it takes the server copy; if both changed, a "Which copy wins?" sheet asks me. A brand-new device (no XP, no workouts) takes the server copy without asking; a device with its own progress that never synced asks. Before any replace, the old copy goes to `localStorage` `aios-data-before-sync` ("Undo last sync" in Settings). The worker keeps one daily backup (`backup-YYYY-MM-DD`, 30 days).
- No merging: one whole copy wins. Changes the app makes on its own at startup (badges, titles) are held until the first pull, so they don't look like my edits.
- The server address and passcode (`data.coach`) are never sent; each device keeps its own.
- **Hosting (decided)**: GitHub Pages, free. Every change pushed to `main` goes live in a minute or two. The repository is public so the free plan can host it; it holds only code, never my personal data.

### Planned file layout

```
ai-os/
  CLAUDE.md          this file
  index.html         the app's single page
  styles.css         all styling; theme colors at the top
  app.js             starts the app, switches between home screen and modules
  storage.js         all saving and loading of data
  day.js             the "my day runs 5 PM to 10 AM" logic (day reset time)
  modules/
    quests.js        Daily Quests module
    gym.js           Gym module (Version 2)
    supps.js         Supplements module (and the supplement info cards)
    library.js       Library module (books, reading log, notes)
    sleep.js         Sleep keeper (sleep log, bedtime, Me time)
    finance.js       Finance (fun money, spends, card statement, sleep-on-it list)
    chef.js          Chef (weekly meal prep, shopping list, prep order)
    colognes.js      Cologne Shop (niche colognes researched by Snuk)
    game.js          the fun layer: stats, weekly hunt, badges, sounds
    adventures.js    the night sky, expeditions and bets
    vision.js        the vision stone (my why) and titles
    dayplan.js       Ugo rearranges my day (one plan per day, timeline, Undo)
    todos.js         to-do list for real life (on the Daily Quests screen)
    report.js        the weekly report card (Sunday, before the council)
    artifacts.js     the trophy cave: artifacts crafted from my real wins
    shop.js          the Shell Shop (real-life rewards)
    ascension.js     epic quests, weekly goals and the tribe council
    tribe.js         the Tribe: caveman AI agents, their actions and chats
    village.js       the Tribe's animated village (huts, walking cavemen)
  server/
    coach-worker.js  the Tribe's brain (runs on Cloudflare, not in the app)
    SETUP.md         how to set up the coach server
  manifest.json      tells iPhone the app's name, icon and colors
  service-worker.js  makes the app work offline
  icons/             app icons for the home screen
  fonts/             the three theme fonts (saved here so they work offline)
```

Each module is one file in `modules/`, and adding a module should mean: create its file, add its tile. Nothing else.

**Every module gets its own tribe member** (my rule, Dec 2026). When building a new module: suggest caveman names for me to pick, draw its face in `Tribe.FACES`, add it to `Tribe.AGENTS` / `PROMPTS`, add its data to `Tribe.context()`, its actions to `Tribe.TOOLS` (risky ones in `NEEDS_OK`), give it a hut and spots in `Village` (plus a work animation in `styles.css`), put a `Tribe.mount("<agent>", ...)` box on its screen, and add its persona + tools in the worker, plus the Chief's `ask_agent` list (then I re-paste the worker into Cloudflare).

## Rules for writing code here

- Keep it simple and readable. Short functions, clear names, comments that explain *why* in plain English.
- No new libraries or tools without asking me.
- Test on a phone-sized screen after every visual change.
- Never delete or reset my saved data without asking. If the shape of saved data changes, write code that upgrades old data instead of wiping it.

## Open decisions (ask me)

None right now.
