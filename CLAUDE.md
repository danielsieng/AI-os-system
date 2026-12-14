# AI OS: Project Guide

This file tells Claude (and future me) what this app is, how it should look and behave, and how the code is set up. Read it before changing anything.

## Status

- **Version 1 is built** (Dec 2026): home screen, Ascension banner, Daily Quests with XP, levels, streak, 4 PM reset, backup and offline mode. Tested on iPhone and iPad screen sizes.
- Hosting: **GitHub Pages** from the `danielsieng/AI-os-system` repository (branch `main`, root folder). Address: https://danielsieng.github.io/AI-os-system/
- **Version 2 (Gym) is built** (Dec 2026).
- **AI Coach is built** (Dec 2026) inside Daily Quests and Gym. It stays hidden until the coach server is set up (see `server/SETUP.md`).
- Next: ideas from the module list (Mate, Supplements, ...).

## How to try it

- **On a computer:** open `index.html` in a browser (Chrome or Safari). Everything works except offline mode, which needs a real web address.
- **On iPhone/iPad:** once the app is online, open its address in Safari, tap the Share button, then "Add to Home Screen".
- **After changing any file**, bump `VERSION` in `service-worker.js` (e.g. `aios-v2`) so phones pick up the new version.

## About me (the builder)

- I'm a beginner. Explain things in plain words, with no jargon unless you explain it too.
- **Ask me before any big decision**, such as adding a library or framework, changing how data is saved, changing the folder layout, or anything that deletes data. Small fixes are fine without asking.
- After each change, tell me in 2 or 3 sentences what changed and how to try it.
- Keep the code as simple as possible. Fewer files and fewer tools are better than clever ones.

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
- Feel: futuristic, dark background, glowing accents, smooth animations.
- Animations should be subtle and quick (under about half a second), and run smoothly on an iPhone. Respect the iPhone "Reduce Motion" setting by turning big animations off when it is on.
- All colors, fonts and glow strength live in **one place** (CSS variables at the top of `styles.css`) so I can restyle the whole app by editing a few lines.
- Design for phone first (portrait), then make sure it also looks good on iPad (more tiles per row).
- Buttons and tiles must be big enough to tap easily (at least 44 by 44 points).

### Starter theme: "Nocturne" (placeholder, I'll redesign it later)

Picked by Claude for now, since I work nights. Easy to change in `styles.css`.

- Background: near-black deep navy (`#070A12`), panels slightly lighter (`#0E1424`) and see-through with a soft blur.
- Main accent: electric teal (`#3CF2C8`) for glows, borders and active tiles.
- XP and rewards: warm amber (`#FFB547`).
- Text: soft white (`#E8ECF5`), dimmed text grey-blue (`#7C869E`).
- Font: the iPhone's built-in system font (no downloads), with a monospace font for numbers like XP and levels.
- Signature motion: thin glowing lines that slowly drift across the background, and tiles that "power on" one after another when the home screen opens.

## Modules

Each module is one tile on the home screen.

| Order | Module | What it does | When |
|---|---|---|---|
| 1 | **Daily Quests** | Solo Leveling style daily tasks that give XP | **Version 1** |
| 2 | **Gym** | Log workouts, sets, reps, weights | **Version 2** |
| 3 | Mate | Room cleaning tasks and checklists | Later |
| 4 | **AI Coach** (motivation coach) | AI chat coach inside Daily Quests and Gym | **Built** (see below) |
| 5 | Supplements | Track what I take and when | Later |
| 6 | Finance | Money tracking | Later |
| 7 | News | News briefing | Later |
| 8 | Stock briefing | Market and stock summary | Later |

Modules that aren't built yet show on the home screen as **locked tiles** (dimmed, with "Coming soon"), so I can see the whole plan.

Modules that need outside information (AI Coach, news, stocks) will need internet services and maybe API keys later. **Ask me before adding any of those.**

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

Planned with me in Dec 2026. I train **5 to 6 days a week** on a **push / pull / legs** split, in **pounds**.

- **Routines:** Push, Pull and Legs templates with starter exercises, which I can edit (one exercise per line).
- **Next up:** the Gym screen suggests the next routine in the rotation (after Push comes Pull, and so on), with one big Start button. I can also pick another routine.
- **Logging:** each set is weight (lb) × reps. New sets are pre-filled from my last set or my last workout, so most of the time I just tap ✓. I can add sets and exercises during the workout.
- **Rest timer:** starts when I tick a set (default 90 seconds), with −15 / +15 / Skip.
- **Finish:** +30 Body XP per workout, plus +10 for every personal best (heavier than my previous best on that exercise; the first time doing an exercise doesn't count as a PR).
- **Personal bests and history:** best set per exercise, and a list of recent workouts.
- **Daily quest link:** a "Go to the gym (or rest day)" daily quest (Body, 15 XP) ticks itself when I finish a workout. On rest days I tap "Log rest day" so my streak doesn't break.
- A workout in progress is saved, so closing the app mid-workout doesn't lose it.

## AI Coach (built Dec 2026)

The AI coach lives **inside Daily Quests and Gym** as a "Coach" card, not as its own tile. Built Dec 2026 after I asked to add the agent to those two modules.

- **Daily Quests:** quick "Check in on my night" and "Suggest a new quest". Suggested quests have a one-tap "+ add" button.
- **Gym:** "Plan targets for my next workout" (target weight × reps per exercise, with a "Use these targets" button that fills them into the workout) and "Feedback on my last workout". Works during a workout too.
- **Server:** `server/coach-worker.js` runs on **Cloudflare Workers** (free plan). It holds the API key and a passcode; only my app's address may call it. Setup steps for me: `server/SETUP.md`.
- **In the app:** Settings & backup (bottom of the home screen) has the coach server address and passcode. Empty = coach hidden.
- **Chat history:** kept in memory only, cleared when the app closes. The coach always gets a fresh summary of my progress instead.
- Personality (default, change in the worker's `SYSTEM` text): direct, hype but honest, short replies.

- **What it does:** chats with me, knows my quests, streak, level and (later) gym progress, and gives encouragement, reminders and honest feedback. It should fit my night schedule (my "morning" is around 5 PM).
- **AI model:** Claude **Haiku 5.5** (`claude-haiku-5-5`), the cheapest Claude model. It's plenty for a daily coach. Rough cost: **under $1 a month** at about 30 chats a day, paid as prepaid API credits (the key itself is free).
- **Keeping the key safe:** the API key must **never** be inside the app's files, because anyone could read it there. Instead, a **small server** (a single short function online) holds the key. The app sends my message plus a short summary of my progress to that server, the server asks Claude, and the answer comes back.
- **What gets sent:** only what the coach needs (quest names, done or not, streak, level). Keep it short to keep costs low.
- **Spending limit:** set a monthly limit in the Claude Console so costs can never surprise me.

## How it's built (tech)

**Decided (Dec 2026):** plain HTML, CSS and JavaScript as a PWA.

- **Plain HTML, CSS and JavaScript.** No frameworks, no build tools, no installs needed. Open `index.html` and it works.
- It's a **PWA** (Progressive Web App): a website with a small "manifest" file and app icon, so iPhone lets me add it to the home screen and it opens full screen. A small "service worker" file makes it work offline.
- **Data is saved on the device** using the browser's `localStorage` (a small built-in storage box in the browser). No accounts, no server, no cloud for now.
  - All saving and loading goes through one file (`storage.js`) so it can be swapped for cloud sync later without touching the rest of the app.
  - Note: if I delete the app from my home screen or clear Safari data, the saved data is lost. Add an **Export / Import backup** button (saves a file I can keep) so I don't lose progress.
  - iPhone and iPad will **not** share data in this version, since each device keeps its own copy.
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
    coach.js         AI Coach card used inside Quests and Gym
  server/
    coach-worker.js  the coach's small server (runs on Cloudflare, not in the app)
    SETUP.md         how to set up the coach server
  manifest.json      tells iPhone the app's name, icon and colors
  service-worker.js  makes the app work offline
  icons/             app icons for the home screen
```

Each module is one file in `modules/`, and adding a module should mean: create its file, add its tile. Nothing else.

**Every module gets its own AI Coach card** (my rule, Dec 2026). When building a new module: add a `Coach.mount("<module>", ...)` box to its screen, quick prompts in `Coach.PROMPTS`, the module's data in `Coach.context()`, and what the coach should do there in the worker's `SYSTEM` text (then I re-paste the worker into Cloudflare).

## Rules for writing code here

- Keep it simple and readable. Short functions, clear names, comments that explain *why* in plain English.
- No new libraries or tools without asking me.
- Test on a phone-sized screen after every visual change.
- Never delete or reset my saved data without asking. If the shape of saved data changes, write code that upgrades old data instead of wiping it.

## Open decisions (ask me)

1. My own final theme (I'll design it later; "Nocturne" is a placeholder).
