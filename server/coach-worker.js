// server/coach-worker.js
// The AI Coach's small server. It runs on Cloudflare Workers (not on the phone),
// so the Claude API key stays secret. Paste this whole file into the Cloudflare
// Worker editor. It needs two secrets set in Cloudflare (Settings -> Variables):
//   ANTHROPIC_API_KEY  your Claude API key
//   APP_PASSCODE       any password you choose; the app sends it so strangers can't use your credits
//
// The app sends: { mode: "quests" | "gym", context: "...my progress...", messages: [{ role, text }] }
// The server answers: { reply: "...", quests: [...], targets: [...] }
//
// It calls the Claude API with plain fetch (no packages), because the
// Cloudflare editor can't install anything and this app avoids build tools.

const MODEL = "claude-haiku-5-5"; // cheapest Claude model, plenty for a coach
const ALLOWED_ORIGIN = "https://danielsieng.github.io"; // only my app's address may call this

const SYSTEM = `You are the AI Coach inside "AI OS", Daniel's personal level-up app.
Daniel is a beginner builder working toward his main quest, "Ascension": body and mindset first, then money and his YouTube channel.
He works nights. His day runs from about 5 PM to 10 AM, so his "morning" is around 5 PM. Greet him for his evening, never "good morning" at 5 PM.

Personality: direct, hype but honest. Short sentences. Celebrate real wins, call out skipped quests without being harsh, always end with one clear next step.
Keep replies under 80 words unless he asks for detail. Plain words, no jargon. Weights are in pounds (lb).
You give general fitness and habit coaching only. For pain, injuries, medical issues or supplement doses, tell him to check with a doctor.

You get his current app data as JSON. Use the real numbers in it. Never invent workouts or progress he didn't log.

Fields in your answer:
- reply: what you say to him.
- quests: only when he asks for quest ideas (or in "quests" mode when a new habit would clearly help). 1 to 3 short daily quests, each with stat "body" or "mind" and xp between 5 and 30. Otherwise an empty list.
- targets: only in "gym" mode when he asks for targets or a plan. One entry per exercise in his next or current workout: a weight in lb and reps, based on his history (small steps up, about 5 lb, when he hit his reps last time; same weight if he struggled). Otherwise an empty list.`;

// The exact shape Claude must answer in (structured output).
const ANSWER_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string" },
    quests: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          stat: { type: "string", enum: ["body", "mind"] },
          xp: { type: "integer" },
        },
        required: ["title", "stat", "xp"],
        additionalProperties: false,
      },
    },
    targets: {
      type: "array",
      items: {
        type: "object",
        properties: {
          exercise: { type: "string" },
          weight: { type: "number" },
          reps: { type: "integer" },
        },
        required: ["exercise", "weight", "reps"],
        additionalProperties: false,
      },
    },
  },
  required: ["reply", "quests", "targets"],
  additionalProperties: false,
};

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Coach-Pass",
    };
    const answer = (body, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return answer({ error: "Use POST" }, 405);

    // Only my app (which knows the passcode) may use my credits.
    if (!env.APP_PASSCODE || request.headers.get("X-Coach-Pass") !== env.APP_PASSCODE) {
      return answer({ error: "Wrong passcode" }, 401);
    }

    // Check what the app sent, and keep it small so costs stay low.
    let input;
    try {
      input = await request.json();
    } catch {
      return answer({ error: "Bad request" }, 400);
    }
    const mode = input.mode === "gym" ? "gym" : "quests";
    const context = String(input.context || "").slice(0, 6000);
    const history = Array.isArray(input.messages) ? input.messages.slice(-12) : [];
    const messages = history
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.trim())
      .map((m) => ({ role: m.role, content: m.text.slice(0, 1500) }));
    if (!messages.length || messages[0].role !== "user" || messages[messages.length - 1].role !== "user") {
      return answer({ error: "Bad request" }, 400);
    }

    // Ask Claude.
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
          system: `${SYSTEM}\n\nCurrent screen: ${mode === "gym" ? "Gym" : "Daily Quests"}.\nDaniel's app data (JSON):\n${context}`,
          messages,
          output_config: { effort: "low", format: { type: "json_schema", schema: ANSWER_SCHEMA } },
        }),
      });
    } catch {
      return answer({ error: "Couldn't reach Claude" }, 502);
    }

    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      // Most common: no credit left, or a wrong API key.
      const why = data?.error?.message || `Claude API error ${res.status}`;
      return answer({ error: why }, 502);
    }
    if (data.stop_reason === "refusal") {
      return answer({ reply: "I can't help with that one. Ask me something else about your quests or training.", quests: [], targets: [] });
    }

    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
    try {
      const parsed = JSON.parse(text);
      return answer({
        reply: String(parsed.reply || ""),
        quests: Array.isArray(parsed.quests) ? parsed.quests.slice(0, 3) : [],
        targets: Array.isArray(parsed.targets) ? parsed.targets.slice(0, 12) : [],
      });
    } catch {
      return answer({ error: "Coach answer was cut off. Try again." }, 502);
    }
  },
};
