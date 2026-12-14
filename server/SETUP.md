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

## If something goes wrong

- **"Wrong passcode"**: the passcode in the app doesn't match `APP_PASSCODE` in Cloudflare.
- **"credit balance is too low"**: add credits in the Claude Console (Billing).
- **"Couldn't reach" or "Failed to fetch"**: check the server address, and that you're online.
- To turn the coach off, clear both boxes in Settings and save.
