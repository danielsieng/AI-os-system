# AI OS: Big ideas (not built yet)

Ideas picked by me in Dec 2026 to take AI OS beyond a habit tracker, so it feels **alive** instead of like a checklist. **Built so far:** the why (vision stone), artifacts (10) and titles (12). Everything else is not built yet. When I'm ready to build one, Claude should read this file, ask me the open questions for it, and follow the rules in `CLAUDE.md`.

## Principles

These four rules are what make AI OS more than a habit tracker, gamified or not. Every new idea or module should follow at least one of them. If a feature only records what I did, it isn't finished.

### 1. React first, don't just record
A tracker waits for me to type something in. AI OS notices things and moves first.
- Ugo opens the app with something he noticed (a missed gym night, a strong streak, a rough sleep) instead of a plain menu.
- He has already reshuffled tonight's plan around it. All I do is accept it or push back.

### 2. Memory and history
The world remembers. My past leaves real marks that stay.
- The village keeps a chronicle: a big win becomes a carved stone, and a hard month leaves a broken fence that I later rebuilt.
- Six months in, I can walk through the village and read my own story. That includes the scars, the legends and the running jokes.

### 3. Hooked into my real life
The app should feel like it lives in my actual world, not in a bubble.
- Rain outside makes the village a cozy, indoor kind of night.
- A heavy work shift unlocks a rest bonus instead of a penalty. Everything bends to my real nights, not the other way around.
- Note: weather, my calendar and work shifts need outside info (internet services). **Ask me before adding any of those.**

### 4. Surprise
It shouldn't be possible to predict everything. Rare things make it worth opening.
- A wandering trader shows up about once a month with odd rewards.
- A hidden cave opens only after 30 nights of reading.
- A rare beast appears when I hit a personal best.
- Secrets I only unlock by living a certain way, with no list telling me how.

---

## The why (the missing piece) · BUILT Dec 2026 (vision stone, quest lines, re-carving)

Everything above makes the app fun and alive. This is what gives it **meaning**: a clear "why" that every quest, workout and book connects back to. Without it, AI OS is a game; with it, it's a real system for becoming someone. **Probably the most important idea here, so it's worth building early** (it also gives Ugo the companion something real to talk about).

### 1. The vision stone
- A big carved stone in the **middle of the village** with my creed on it: who I'm becoming and why it matters to me.
- I write it **in my own words**, never filled in for me. Ugo can ask me a few questions to help me find the words (for example "Who do you want to be in 5 years? Who are you doing this for?"), but the words are mine.
- Tapping the stone reads it out. It could also show briefly on the boot-up screen when the app opens.

### 2. Every quest points somewhere
- Each daily quest, epic quest and module links to one line of the vision. The gym isn't just XP, it's "becoming the strong provider."
- When I tick something, it can show which part of my why it fed ("+15 XP · strong provider").
- A quest that doesn't link to anything is a hint: maybe it doesn't belong, or maybe the vision is missing something.

### 3. Ugo asks why
- Now and then, and mostly when I'm slipping, Ugo asks why this mattered to me in the first place, then reminds me of my own answer, in my own words.
- Not every night: rare enough that it hits.
- Fits the "React first" principle and Ugo as a companion (idea 2).

### 4. Yearly re-carving
- Once a year (maybe at New Year or my birthday), the tribe holds a re-carving: I read last year's stone, see what I did that year, and rewrite it as I've grown.
- Old versions are kept as smaller stones around it, so I can see how my why changed over the years. Fits legacy mode (idea 7) and the "Memory and history" principle.

**Fits with what's built:** the village (`modules/village.js`), quests and epic quests (`modules/quests.js`, `modules/ascension.js`), Ugo's briefing and council in the worker. The vision text is saved on the phone like everything else, and included in the backup.

**Open questions for me:**
- Should the why be one creed for my whole life, or one line per Ascension phase (Body, Mindset, Money, YouTube)?
- Should it show every time the app opens, or only in the village?
- Do I want Ugo to help me write it, or do I write it alone first?

---

## The ideas

| # | Idea | Priority | Rough size |
|---|---|---|---|
| 1 | Living world | **Yes** | Medium |
| 2 | Ugo as a real companion | **Yes** | Big |
| 3 | Predictions | **Yes** | Medium |
| 4 | Story mode | Maybe | Medium |
| 5 | Seasons | **Yes** | Medium |
| 6 | Rival tribe | Interested | Medium |
| 7 | Legacy mode | Interested | Small |
| 8 | Tribe grows with real skills | Interested | Medium |
| 9 | Night ritual | Interested | Medium |
| 10 | Artifacts | **Built** (Dec 2026) | Medium |
| 11 | Mortality clock | Interested | Small |
| 12 | Titles | **Built** (Dec 2026) | Small |
| 13 | Procrastination help | **Yes** | Medium |
| 14 | A smarter brain | **Yes** | Big |
| 15 | Ugo rearranges my day | **Built** (Dec 2026) | Big |
| 16 | Nudges that come to me | **Yes** | Medium |
| 17 | To-do list for real life | **Built** (Dec 2026) | Small |
| 18 | Weekly report card (council upgrade) | **Built** (Dec 2026) | Small |

(Boss battles and the tribe council were also suggested, but I already have them: the monthly boss and the weekly council.)

Suggested order: **1 → 3 → 2 → 4.** Seasons fits well right after the living world, since both change how the village looks. The rival tribe can come any time after that. The living world uses only data I already have. Predictions need a few weeks of data, so building them early lets data pile up. The companion uses the predictions, so it comes after them.

---

## 1. Living world

**The idea:** the village stops being a trophy case and becomes a mirror of how my week is *really* going. Good weeks make it thrive; slipping makes it decay. Even skipping a day leaves a mark.

**What it could look like:**
- **Village health** (0 to 100), worked out from the last 7 days: quests done, gym days, journal energy, reading.
- **Thriving:** fire burns big, cavemen move fast and cheer, flowers and smoke from the huts, night sky full of stars.
- **Slipping:** fire burns low, weeds and cracks appear, cavemen sit around looking tired, the hunt beast gets bolder.
- **Each hut mirrors its area:** Bonk's cave gym gets dusty if I skip the gym, Tuk's herb garden wilts if I skip supplements, Mook's scrolls gather cobwebs if I stop reading.
- **Weather** follows my mood from the night journal: clear skies when energy is high, rain when I'm drained.
- **Never punishing for good:** decay always heals in a night or two of effort. Trophies and badges I earned are never lost.

**Fits with what's built:** `modules/village.js` (huts, walking cavemen), `modules/game.js` (village growth, journal), per-day data already in `log[day]`. No new server or AI needed.

**Open questions for me:**
- How harsh should decay be? (Gentle visual hints, or the village really looks rough after a bad week?)
- Should village health also show on the home screen, or only on the Tribe screen?

---

## 2. Ugo as a real companion

**The idea:** Ugo stops waiting for me to talk to him. He remembers, notices patterns, and steps in on his own, like a real coach who knows me.

**What it could look like:**
- **Long-term memory:** Ugo keeps a short "what I know about Daniel" note (goals, what works, what doesn't, things I told him). It's saved on the phone and he updates it after chats. I can see it and edit or delete anything.
- **Notices slipping:** "You skipped the gym 3 nights and energy is down. Light session tonight, or rest?" shown as a card when I open the app.
- **Changes the plan before I ask:** on a tired night he suggests a lighter quest list; after a big week he raises the bar. **Always as a suggestion I tap to accept**, never changing things on his own.
- **Pushes back:** if I try to buy a big reward during a bad week, he says so (I can still buy it).
- **Celebrates for real:** remembers milestones ("one month ago you couldn't do X").
- **Phone notifications (optional, later):** a nudge at a time I choose, like "Ugo: gym fire is lit, go."

**Fits with what's built:** the nightly briefing and the weekly council in `modules/game.js` and `modules/ascension.js`, the tribe and its tools in `modules/tribe.js`, the brain in `server/coach-worker.js`.

**Things to watch:**
- More Claude calls means more cost. Keep it to the daily briefing plus chats, and maybe switch Ugo alone to Sonnet.
- Memory is personal data. Keep it on the phone (like everything else) and include it in the backup.
- Notifications on iPhone need extra setup for web apps. **Ask me before adding.**

**Open questions for me:**
- How pushy should Ugo be? (Gentle friend, tough coach, or I pick per week?)
- Do I want phone notifications at all?

---

## 3. Predictions

**The idea:** the app learns my rhythms from my own data and warns me *before* things go wrong.

**What it could look like:**
- **Pattern cards:** "You usually crash on Thursdays. Keep tonight's gym session light." "You read most on nights after a rest day."
- **Streak risk:** "Your streak is at risk tonight: you've only done 1 of 4 quests by this hour, and that's when you usually stop."
- **Best night for things:** "Your strongest gym nights are Monday and Tuesday. Put Legs there."
- **Honest confidence:** every prediction says how sure it is ("seen 5 of the last 6 Thursdays") and stays quiet until there's enough data (about 3 to 4 weeks).

**Fits with what's built:** all the data is already saved per day in `log[day]` (quests, gym, reading, journal energy). The pattern-finding can be simple counting done on the phone, with **no AI needed**. Ugo can then read the patterns and talk about them in his briefing.

**Open questions for me:**
- Where should predictions show? (One card on the home screen, inside Ugo's briefing, or both?)
- Anything I *don't* want it to comment on?

---

## 4. Story mode (maybe)

**The idea:** my real life writes a running saga about my tribe. Every week becomes a chapter, based on what I actually did.

**What it could look like:**
- **Weekly chapter:** on Sunday (with the council), Ugo writes a short chapter: "In the week of the frozen river, the chief's warrior lifted heavier stones than ever before, but the scrolls lay forgotten..."
- **Real events become story beats:** PRs, the mammoth hunt, the monthly bear, books finished, bad weeks too.
- **A saga book:** a screen (maybe a scroll in Mook's hut) where I can read every chapter in order. Over a year it becomes the story of my Ascension.
- **Story arcs per phase:** the Body phase is one "book", Mindset the next.

**Fits with what's built:** the weekly council already looks back at my week, so a chapter can be written in the same call. One extra short Claude call a week at most.

**Open questions for me:**
- Story told about "Daniel" or about a caveman version of me (with a name I pick)?
- Funny, epic, or a mix?

---

## 5. Seasons

**The idea:** the world runs on real seasons (winter, spring, summer, fall), so the app changes over the year and never feels the same for long.

**What it could look like:**
- **The village changes with the season:** snow on the huts and frozen river in winter, blossoms in spring, long sunsets in summer, falling leaves in fall.
- **Season quests:** a few special quests and an epic goal that only show up that season (winter: "Iron winter", a lifting push; spring: a fresh-start challenge).
- **Season beasts:** the weekly hunt beast changes with the season (a frost mammoth in winter, and so on), and winter hunts are a bit tougher.
- **Season badge and recap:** at the end of each season, Ugo gives a recap (XP earned, PRs, books, best streak) and I earn a badge for that season that stays on the cave wall forever.
- **Season shells bonus:** maybe a small bonus in the Shell Shop for finishing a season's challenge.

**Fits with what's built:** village drawing in `modules/village.js`, the hunt and badges in `modules/game.js`, epic quests in `modules/ascension.js`. The recap can join the council or briefing call (no extra server work).

**Open questions for me:**
- Real calendar seasons (winter starts Dec 21), or my own 3-month "seasons" that start whenever I want?
- Should season quests count toward my daily streak, or be bonus only?

---

## 6. Rival tribe (interested)

**The idea:** an AI rival tribe that levels up at a steady pace on its own. I have to keep up, or they get ahead and raid my village.

**What it could look like:**
- **A rival chief** with a name and face (original, drawn like my cavemen), shown on the home screen with his level next to mine.
- **Steady pace:** the rival earns about the XP I'd earn on a solid week, a little each night. Slack off and he pulls ahead; push hard and I leave him behind.
- **Raids:** if he gets well ahead, he raids, stealing a few shells or knocking over a village decoration until I win it back by catching up. **Never takes real progress** (XP, levels, badges).
- **Taunts:** short trash talk from the rival chief when I'm behind, and grumbling when I'm ahead.
- **Seasons tie-in:** a new rival tribe each season, a little stronger than the last.

**Fits with what's built:** XP totals from `app.js`, shells from `modules/shop.js`, the village. The rival's pace is simple math on the phone, **no AI needed**. Taunts could be pre-written, or come from Ugo's briefing call.

**Open questions for me:**
- Should raids cost shells, or only be for show?
- How fast should the rival be? (Match my average, or a bit above it to push me?)

---

## 7. Legacy mode (interested)

**The idea:** my past self leaves notes for my future self, and Ugo brings each one back at the right time.

**What it could look like:**
- A "message to future me" button. I write a short note and pick when it comes back: 1 month, 6 months or 1 year.
- On that night, Ugo opens the app with it: "One year ago, you told the tribe..." next to what has changed since (level then and now, best lifts, books read).
- Ugo can also bring back old journal notes on his own ("A year ago tonight you wrote...").
- Notes become stones in a "memory circle" in the village, glowing when one is about to come back.

**Fits with what's built:** journal notes already saved per day, Ugo's nightly briefing. Saved on the phone, no AI needed to bring a note back. Principles: memory and history, surprise.

**Open questions for me:**
- Can I read a sealed note before its time, or is it locked?

---

## 8. Tribe grows with real skills (interested)

**The idea:** the tribe's size shows how I've actually grown as a person, not just which modules exist.

**What it could look like:**
- A new caveman only joins when I pick up a real new skill or habit and keep it up (for example 30 nights of reading, my first 4 weeks of steady gym, starting the YouTube channel).
- Each one arrives with a small "joining" ceremony and gets a hut and a role tied to that skill.
- If I drop a skill for a long time, that caveman goes "out hunting" (away from the village) until I pick it back up. He never leaves for good.

**Fits with what's built:** the tribe and village (`modules/tribe.js`, `modules/village.js`), the rule that every module gets its own caveman. Needs care: right now cavemen are tied to modules. **Ask me how the two rules should work together before building.** Principles: memory and history, react first.

**Open questions for me:**
- Which skills count, and who decides: me, or Ugo suggests and I approve?

---

## 9. Night ritual (interested)

**The idea:** the village lives on my night-shift clock, and the start and end of my night become small rituals.

**What it could look like:**
- **Waking up (around 5 PM):** the village wakes with me: the fire gets lit, the cavemen stretch, Ugo gives the briefing. One "light the fire" tap starts my night.
- **End of shift (around 10 AM):** a fire-circle wind-down. The tribe sits around the fire, I see the night's wins, log my journal energy, and the village goes to sleep with me.
- The sky in the village follows my day, not the real clock: dusk when I wake, deep night mid-shift, dawn when I wind down.
- If I open the app during my sleep time, the village is asleep and someone whispers "go back to sleep".

**Fits with what's built:** the 4 PM day reset in `day.js`, the journal, the briefing, the village. No server needed. Principles: real life, react first.

**Open questions for me:**
- What time do I usually start my wind-down? (So the sky and ritual line up.)

---

## 10. Artifacts · BUILT Dec 2026

**The idea:** real wins get crafted into one-of-a-kind objects that I can collect and look at, like a museum of my life.

**What it could look like:**
- Examples: a spear for my first 225 lb bench, a carved scroll for every finished book, a fang necklace for a 30-night streak, a stone axe for finishing an epic quest.
- Each artifact has its own drawing, the date I earned it, and a short line about how (e.g. "Bench 225 lb, Dec 14 2026, Push night").
- A **trophy cave** to walk into and tap each artifact to look at it up close.
- Rare artifacts for rare things (a golden one for a full season with no broken streak).

**Fits with what's built:** badges and trophies in `modules/game.js`, gym personal bests in `modules/gym.js`, books in `modules/library.js`. Different from badges: badges are the same for everyone; artifacts carry my real numbers, dates and story. Principles: memory and history, surprise.

**Open questions for me:**
- Should artifacts replace the badges on the cave wall, or live next to them?

---

## 11. Mortality clock (interested)

**The idea:** a quiet reminder that time is limited, borrowed from the Stoics' *memento mori* ("remember you will die"). Not meant to be grim: it makes every week feel like it counts, so skipping the gym or doom-scrolling feels a little less free.

**What it could look like:**
- I enter my birth year once. The app estimates how many **weekends, summers or full moons** I might have left, using an average lifespan. Rough, not a prediction.
- In the village it's a **carved stone** near the fire that loses one notch every week (on my 4 PM day, at the Monday week change).
- Tapping the stone shows the count and one short line, like "This weekend is one of about 2,600. Make it a good one."
- Ugo can mention it now and then in the Monday recap, never every night.
- **Easy off switch** in Settings & backup, and it starts **off** until I turn it on, since some people find it heavy.

**Fits with what's built:** the village, the week logic in `day.js` and `modules/game.js`, Settings & backup. Simple math on the phone, no AI or server needed. Principles: real life, memory and history.

**Open questions for me:**
- Count weekends, summers, full moons, or let me pick?
- Show it on the home screen, or only as the stone in the village?

---

## 12. Titles · BUILT Dec 2026

**The idea:** instead of only "Level 12", I carry a **title** that says who I'm becoming, earned from what I actually do. Titles only work if they mean something, so they follow my real recent behavior.

**What it could look like:**
- Titles per area, for example: **Iron Hunter** (gym streak), **Keeper of Scrolls** (reading), **Fire Walker** (long quest streak), **Night Warden** (journal every night), **Stone Mind** (epic quest steps).
- Shown next to my name and level on the Ascension banner, and Ugo and the cavemen call me by it.
- **Titles follow the last few weeks:** if I keep it up, the title stays or levels up (Iron Hunter, then Iron Chief). If I slack off, it slowly fades back toward plain **"Wanderer"**. Earning it back is always possible.
- Titles I've held are kept in a list (like the cave wall), so the history stays even when the current one changes.
- I can pick which of my earned titles to show.
- **Ties to the why:** each title can link to a line of my vision stone, so it tells me who I'm becoming, not just my points.

**Fits with what's built:** RPG stats and badges in `modules/game.js`, gym, library and journal data per day, the Ascension banner in `app.js`. Simple counting on the phone, no AI needed. Principles: memory and history, react first.

**Open questions for me:**
- Do I name the titles myself, or does Claude suggest a starter list for me to pick from?
- How fast should a title fade after I slack off? (1 week, 2 weeks, a month?)

---

## 13. Procrastination help

**The idea:** a set of tools for the moments when I know what to do but can't make myself start. The hardest part is usually starting, so everything here makes starting tiny.

### 1. Two-minute spark
- When I'm stuck, I tap **"Light a spark"** on a quest or task and commit to just **two minutes**.
- A small flame burns for two minutes. When it ends, I can stop with no guilt, or keep going (and the flame grows into a fire).
- Small XP for lighting a spark at all, since starting is the win.

### 2. Ugo breaks it down
- I tell Ugo what I'm avoiding ("editing my YouTube video", "cleaning my room").
- He splits it into **tiny first steps**, the first one almost too easy ("just open the file", "pick up 5 things").
- The steps show as a short checklist, and I can tick them one at a time.

### 3. The shadow beast
- Tasks I keep putting off (moved or skipped 3+ times) feed a **shadow creature** that slowly grows at the edge of the village.
- Finishing even **part** of an avoided task shrinks it. Clearing them all makes it flee.
- It never takes anything away, it just sits there, getting bigger, as a visible reminder. Fits the living world (idea 1).

### 4. Why check
- When I'm stalling on something, Ugo shows me the line on my **vision stone** that this task connects to.
- "This is for: becoming the strong provider." Fits the why section.

### 5. Rescue mode
- If I open the app and don't tap anything for a while (or tap "I'm stuck"), the screen clears down to **just one small thing** to do right now, not the whole list.
- After that one thing is done, it offers the next small one, or lets me go.

**Fits with what's built:** quests (`modules/quests.js`), epic quest steps (`modules/ascension.js`), Ugo and his tools in `modules/tribe.js` and the worker, the village. Spark, shadow beast and rescue mode need no AI; "Ugo breaks it down" uses a normal Ugo chat. Principles: react first, surprise.

**Open questions for me:**
- How should I add tasks I'm avoiding? (A new "avoiding" list, or mark any quest or epic step as "stuck"?)
- How long before rescue mode kicks in, or only when I tap "I'm stuck"?

---

## 14. A smarter brain

**The idea:** make the whole system genuinely intelligent, not just a set of features. Real intelligence comes from a few things working together. This builds on Ugo as a companion (idea 2): idea 2 is *what* Ugo does, this is *how he gets smart*. **Memory plus feedback (parts 1 and 2) is the biggest leap.**

### 1. Memory that builds up
- Ugo keeps a running file about me: my patterns, wins, struggles, and what has worked before.
- He reads it before every briefing and chat, and updates it after. That's what makes him feel like he knows me.
- I can open it and edit or delete anything. Saved on the phone and in the backup.

### 2. Close the loop
- Every suggestion Ugo makes gets tracked: did I take it, and did it help (did the quest get done, did my energy go up)?
- Over time he learns which nudges actually work on me and drops the ones that don't.

### 3. Richer signals
- The more Ugo knows, the smarter his calls get: sleep, mood and energy from the journal, journal notes, how long my shift was, how I talk in chats.
- Some of these don't exist yet (sleep, shift length). They'd come from other ideas, like the sleep keeper or the night ritual.

### 4. Reason, don't just react
- Before each briefing, Ugo thinks it through step by step first: "He slept badly and has the gym tonight, so suggest a lighter session."
- Then he tells me his reasoning in a line, so I can push back if he's wrong.

### 5. Weekly self-review
- Every Sunday, at the council, Ugo looks back at his own advice from the week: what worked, what didn't.
- He updates what he believes about me in his memory file ("Daniel trains better after a rest day", "reminders before 8 PM get ignored").

**Fits with what's built:** the nightly briefing and the Sunday council (`modules/game.js`, `modules/ascension.js`), Ugo and his tools in `modules/tribe.js`, the brain in `server/coach-worker.js`, the journal data.

**Things to watch:**
- More thinking and longer memory mean bigger Claude calls, so it costs more. This is where switching Ugo (alone) to Sonnet would make sense. **Ask me before changing the model or the server.**
- The memory file is personal: keep it on the phone, never in the public repository.

**Open questions for me:**
- Should Ugo always explain his reasoning, or only when I ask "why"?
- How much am I OK spending per month for a smarter Ugo?

---

## 15. Ugo rearranges my day · BUILT Dec 2026

Added Dec 18, 2026, from a voice chat. **Built Dec 18, 2026** (`modules/dayplan.js`, see CLAUDE.md). My answers: no phone calendar, up to 7 days ahead, a home card that opens the day with Undo, and Ugo moves that one day's bedtime on his own.

**The idea:** I tell Ugo something is coming up (for example "I have an appointment at 2 PM tomorrow"). He talks it over with whichever cavemen it touches, makes the decision himself, rearranges my day **on his own**, and then just shows me how that day is going to look.

**What it could look like:**
- **I tell him what's coming:** in Ugo's chat, in plain words. Something tomorrow, a late shift, plans with someone, being sick.
- **He asks the right cavemen:** Dozo for sleep (does my bedtime still work?), Bonk for the gym (move it, make it lighter, or skip it?), Sizz for food (pack an extra meal?), Pebbo if it costs money. He uses `ask_agent` like he does now.
- **He picks one answer:** the most effective plan for my goals (sleep by 1 PM, about 4 gym days a week, real meals), not a list of options. This fits how I like decisions: one answer, one reason.
- **He moves things himself:** he changes the plan without waiting for me to tap Accept. That's different from idea 2, where changes are only suggestions.
- **He shows me the day:** a simple timeline of the day (wake, gym, meals, work, me time, bedtime) with what changed marked, plus one line on why.

**Fits with what's built:** Ugo's `ask_agent` orders and the decision room (`modules/tribe.js`, `server/coach-worker.js`), Dozo's bedtime, Bonk's routines, Sizz's meal plan, the 4 PM day in `day.js`. **New:** the app has no day timeline or list of upcoming events yet, so this needs a new saved "my day" plan. That changes how data is saved, so **ask me before building.**

**Things to watch:**
- Ugo acting alone is fine for things that are easy to undo. Keep a big **Undo** on the day view in case I don't like his plan.
- Some cavemen ask me before certain changes (like Dozo changing my bedtime). Decide if Ugo's day plan skips those questions or still asks for those.
- More planning means bigger Claude calls, so it costs a bit more.

**Open questions for me:**
- Should this include things outside the app, like my real calendar? (Needs outside services, so ask first.)
- Does Ugo plan just one day ahead, or a few days?
- Show the new day as a card on the home screen, or its own screen?

---

## 16. Nudges that come to me

Added Dec 18, 2026, from a voice chat. **Not built yet.** Probably the most useful one for sleep.

**The idea:** right now the app only helps when I open it. The tribe should reach me at the moments that matter, as phone notifications.

**What it could look like:**
- **After my shift (about 9 AM):** Dozo: "Shift's over. How many episodes today?" This catches me *before* I press play, which is the whole point of the Me time button.
- **Before bedtime:** a nudge 30 minutes before my bedtime, then one at bedtime.
- **Gym nights:** Bonk: "Push day. Bag packed?" before my shift ends.
- **Few and short:** 2 or 3 a day at most, each using my real data. I pick which ones are on in Settings & backup.

**Fits with what's built:** Dozo's bedtime and Me time (`modules/sleep.js`), Bonk's next routine, the 4 PM day in `day.js`, the Cloudflare worker (it can send the notifications on a timer).

**Things to watch:**
- iPhone only allows notifications for a web app that's added to the Home Screen, and it needs extra setup on the server. **Ask me before adding.**
- Too many nudges and I'll ignore them all. Start with just the after-shift one.

**Open questions for me:**
- Which nudges do I want on at first?
- Should they come from the caveman by name ("Dozo: ...") or just the app?

---

## 17. To-do list for real life · BUILT Dec 2026

Added Dec 18, 2026, from a voice chat. **Built Dec 18, 2026** (`modules/todos.js`, see CLAUDE.md). My answers: a section on the Daily Quests screen, kept by Kran, 5 XP each, "Do it · Move it · Drop it" after a week.

**The idea:** the app tracks habits, but there's nowhere for one-off tasks: clean my room, an errand, a bill, a call to make. A real assistant holds those for me.

**What it could look like:**
- **A simple list:** add a task in a few words, with an optional day. Tick it off when done (small XP, like a quest).
- **Tell the tribe:** "remind me to pay the phone bill Friday" in Ugo's chat adds it.
- **Fits into my day:** Ugo's briefing mentions the one task that matters tonight. With idea 15, Ugo fits tasks into my day plan.
- **Old tasks don't pile up:** anything left for a week, Ugo asks: do it, move it, or drop it?

**Fits with what's built:** daily quests (`modules/quests.js`) for the tick and XP, Ugo's briefing, the decision room (cleaning my room vs. the gym), idea 15.

**Things to watch:**
- Keep it separate from daily quests, so one-off tasks don't change my streak.
- New saved data, so **ask me before building.**

**Open questions for me:**
- Its own tile, or part of Daily Quests?
- Should a caveman own it (a new one, or Kran)?

---

## 18. Weekly report card (upgrade to the council) · BUILT Dec 2026

Added Dec 18, 2026, from a voice chat. **Built Dec 18, 2026** (`modules/report.js`, see CLAUDE.md). My answers: Sunday when I wake (covers Monday to Saturday night), straight but not mean, the fix becomes next week's first goal, past cards on the epic quests screen. The Sunday tribe council already exists: Ugo reviews my week and sets 3 goals, but only when I hold it, and it's mostly about goals. This upgrade makes it a straight look at how my week really went.

**The idea:** every Sunday, Ugo gives me a short report card with real numbers, so I see the pattern instead of just day by day. That's where habits quietly slide.

**What it could look like:**
- **The numbers:** sleep (how many nights asleep by 1 PM, average bedtime), gym (days out of 4), fun money (spent out of $100), plus food (real meals packed).
- **One win, one slip, one fix:** three short lines, using my data. The fix becomes one of next week's 3 goals.
- **Compared to last week:** an arrow up or down for each number.
- **Shows up on its own:** a card on the home screen on Sunday, without me having to hold the council first. Then the council sets goals as it does now.
- **Kept:** old report cards are saved, so I can look back over the months (fits "Memory and history").

**Fits with what's built:** the council and weekly goals (`modules/ascension.js`, `set_weekly_goals` in `server/coach-worker.js`), sleep, gym, finance and chef data, the Monday line in Ugo's briefing. The numbers are simple counting on the phone; only the three lines need Claude.

**Open questions for me:**
- Sunday, or the morning after my last shift of the week?
- Should Ugo be gentle or blunt about the slip?

---

## Rules when building any of these

- Follow `CLAUDE.md`: plain words, ask before big decisions, never wipe saved data (upgrade old data instead), bump `VERSION` in `service-worker.js`.
- Anything new that needs the server or costs money: **ask me first.**
- Update the Status section of `CLAUDE.md` when one is built, and mark it built here.
