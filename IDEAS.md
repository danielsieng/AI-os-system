# AI OS: Big ideas (not built yet)

Ideas picked by me in Dec 2026 to take AI OS beyond a habit tracker, so it feels **alive** instead of like a checklist. **Nothing here is built yet.** When I'm ready to build one, Claude should read this file, ask me the open questions for it, and follow the rules in `CLAUDE.md`.

| # | Idea | Priority | Rough size |
|---|---|---|---|
| 1 | Living world | **Yes** | Medium |
| 2 | Ugo as a real companion | **Yes** | Big |
| 3 | Predictions | **Yes** | Medium |
| 4 | Story mode | Maybe | Medium |

Suggested order: **1 → 3 → 2 → 4.** The living world uses only data I already have. Predictions need a few weeks of data, so building them early lets data pile up. The companion uses the predictions, so it comes after them.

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

## Rules when building any of these

- Follow `CLAUDE.md`: plain words, ask before big decisions, never wipe saved data (upgrade old data instead), bump `VERSION` in `service-worker.js`.
- Anything new that needs the server or costs money: **ask me first.**
- Update the Status section of `CLAUDE.md` when one is built, and mark it built here.
