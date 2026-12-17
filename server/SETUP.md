# Waking up the Tribe (AI agents)

The Tribe needs two things: a **Claude API key** (pays for the AI) and a **small server** on Cloudflare (keeps the key secret). This takes about 15 minutes, all in a web browser. Costs: Cloudflare is free; Claude Haiku 5.5 is well under $1 a month for normal use.

## Part 1: Claude API key

1. Go to **https://platform.claude.com** and sign up or log in. This is the Claude Console, separate from the Claude chat app.
2. Open **Billing** and buy **$5 of credits**. That lasts many months for the coach.
3. Open **Limits** (or **Spend limits**) and set a **monthly limit**, for example $5. Then the coach can never cost more than that.
4. Open **API keys**, then **Create key**. Name it `ai-os-coach`, then copy the key (it starts with `sk-ant-`). It's shown only once, so keep the page open until Part 2 is done.

Never paste this key into the app, into chat, or into GitHub. It only goes into Cloudflare.

## Part 2: The coach server on Cloudflare

1. Go to **https://dash.cloudflare.com** and sign up for a free account.
2. In the left menu, open **Workers & Pages** (under Compute), then **Create** (or **Create application**).
3. Choose **Start with Hello World** (a blank Worker). Name it `ai-os-coach`, then tap **Deploy**.
4. Tap **Edit code**. Delete everything in the editor, paste the whole contents of `server/coach-worker.js` from the GitHub project, then tap **Deploy**.
5. Go back to the Worker, then **Settings** → **Variables and Secrets** → **Add**:
   - Type **Secret**, name `ANTHROPIC_API_KEY`, value: the key from Part 1.
   - Type **Secret**, name `APP_PASSCODE`, value: any password you make up (for example 4 random words). Save it somewhere, since you'll type it into the app.
   - Tap **Deploy** (or **Save**).
6. Copy the Worker's address. It looks like `https://ai-os-coach.YOUR-NAME.workers.dev`.

## Part 3: Connect the app

1. Open AI OS, scroll to the bottom of the home screen, and tap **Settings & backup**.
2. Paste the Worker address into **Server address** and your passcode into **Passcode**.
3. Tap **Save coach settings**. A **Coach** card now shows in Daily Quests and Gym.

## Part 4: Sync between phone, iPad and Mac (optional)

This keeps one shared copy of your app data on your Cloudflare server, so every device shows the same quests, XP and logs. Free on Cloudflare's plan.

1. In the Cloudflare dashboard, open **Storage & Databases** → **Workers KV** (called **KV** in some menus), then **Create** (or **Create namespace**). Name it `aios-data` and save.
2. Open your Worker `ai-os-coach` → **Settings** → **Bindings** → **Add** → **KV namespace**.
   - Variable name: `AIOS_DATA` (exactly this, in capitals).
   - KV namespace: `aios-data`.
   - Tap **Deploy** (or **Save**).
3. Re-paste the newest `server/coach-worker.js` into the Worker (Edit code → paste → Deploy), as in Part 2 step 4.
4. **Start on the device with your real progress (your iPhone).** Open AI OS → **Settings & backup** → tick **Sync my data through my tribe server**. The line below it should say "Synced" and a time.
5. Then on the Mac (and iPad): fill in the same server address and passcode, tap **Save tribe settings**, open Settings & backup again and tick the same box. A new device with no progress takes the iPhone's data by itself.

How it behaves:
- Changes are sent a few seconds after you make them, and when you leave the app. Opening the app (or coming back to it) picks up changes from the other devices.
- If two devices both changed things since they last synced, the app asks **"Which copy wins?"**. Nothing is merged or lost: **Undo last sync** brings back this device's copy from before the last sync.
- The server also keeps one backup per day for 30 days (keys named `backup-2026-12-17` and so on in the `aios-data` box).
- The server address and passcode are never synced; each device keeps its own.
- Free plan limit: 1,000 saves a day, far more than the app uses.

## If something goes wrong

- **"Wrong passcode"**: the passcode in the app doesn't match `APP_PASSCODE` in Cloudflare.
- **"credit balance is too low"**: add credits in the Claude Console (Billing).
- **"Couldn't reach" or "Failed to fetch"**: check the server address, and that you're online.
- To turn the coach off, clear both boxes in Settings and save.
- **"Sync isn't set up on the server yet"**: the `AIOS_DATA` binding from Part 4 is missing or misspelled, or the old worker code is still there.
- **"Offline. Will sync later."**: no internet right now. Your changes stay on the device and go out next time.
