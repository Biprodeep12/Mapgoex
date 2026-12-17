import type { NextApiRequest, NextApiResponse } from "next";
import { connectToDatabase } from "@/utils/mongodb";
import BusRouteInfoModel from "@/models/busRouteInfo";
import { FARE, farePerTicket } from "@/lib/fare";
import type { BusData } from "@/types/bus";

type ChatMessage = { role: "user" | "assistant" | "system"; content: string };
type AIResponse = { reply: string; routeId?: string | null };

// Free models on OpenRouter come and go, get rate-limited and sometimes answer with
// nothing, so try a few in turn and end with the free router (which picks any working one).
const MODELS = (process.env.OPENROUTER_MODELS || "google/gemma-4-31b-it:free,nvidia/nemotron-3.5-lightning:free,z-ai/glm-5.3:free,openrouter/free,openrouter/free").split(",").map((m) => m.trim()).filter(Boolean);
const MAX_MESSAGES = 12;
const MAX_CHARS = 1000;

function systemPrompt(routes: BusData[]): string {
  const network = routes
    .map((r) => `Route ${r.Route}: ${r.startPoint.name} to ${r.endPoint.name}. Stops in order: ${r.busStops.map((s) => s.name).join(", ")}.`)
    .join("\n");
  return `You are Geox, the assistant inside MapGeox, a bus tracking and ticketing app for Kolkata.

The bus network you know about (this is the complete list):
${network || "No routes are loaded right now."}

Facts about the app:
- Fares: Rs ${FARE.base} for up to ${FARE.stopsPerBlock} stops, then Rs ${FARE.perBlock} more for every further ${FARE.stopsPerBlock} stops, per ticket. Tickets are valid for 24 hours and show a QR code.
- Riders can watch a bus live on the map with arrival times per stop, get walking or driving directions to any place, book tickets and review routes.

How to answer:
- Be brief, warm and practical. Two to five short sentences, plain text or light markdown.
- When a question is about getting somewhere, name the route that serves it and the stop to board and leave at.
- Do not list every stop of a route; the app shows the stops on a card under your answer.
- Never invent routes, stops, timetables or prices that are not given above. If you do not know, say so.
- Answer in the language the rider writes in.`;
}

function clean(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatMessage[] = [];
  for (const m of raw) {
    const role = (m as ChatMessage)?.role;
    const content = String((m as ChatMessage)?.content ?? "").trim().slice(0, MAX_CHARS);
    if (!content || (role !== "user" && role !== "assistant")) continue;
    out.push({ role, content });
  }
  return out.slice(-MAX_MESSAGES);
}

/** The route the conversation is about: named by the rider, else by the reply, else the only route with a stop the rider named. */
function routeInFocus(routes: BusData[], question: string, reply: string): string | null {
  const find = (text: string) => {
    const upper = text.toUpperCase();
    return routes.find((r) => new RegExp(`\\b${r.Route.toUpperCase()}\\b`).test(upper))?.Route ?? null;
  };
  const byStop = (text: string) => {
    const lower = text.toLowerCase();
    const hits = routes.filter((r) => r.busStops.some((s) => lower.includes(s.name.toLowerCase())));
    return hits.length === 1 ? hits[0].Route : null;
  };
  return find(question) ?? find(reply) ?? byStop(question);
}

async function ask(messages: ChatMessage[]): Promise<string> {
  let lastError = "The assistant is unavailable.";
  let onlyRateLimits = true;
  const deadline = Date.now() + 50000;
  for (const model of MODELS) {
    if (Date.now() > deadline) break;
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "X-Title": "MapGeox",
        },
        // Reasoning is switched off: with it on, the free models take a minute and often return nothing.
        body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 700, reasoning: { enabled: false } }),
        signal: AbortSignal.timeout(20000),
      });
      if (response.status === 429) continue;
      onlyRateLimits = false;
      if (!response.ok) {
        lastError = `${model} answered ${response.status}: ${(await response.text()).slice(0, 200)}`;
        continue;
      }
      const data = (await response.json()) as { choices?: Array<{ message?: { content?: string | null } }> };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (text) return text;
      lastError = `${model} returned an empty answer.`;
    } catch (error) {
      onlyRateLimits = false;
      lastError = `${model}: ${(error as Error).message}`;
    }
  }
  throw new Error(onlyRateLimits ? "RATE_LIMIT" : lastError);
}

/**
 * Small models get fare sums wrong, so when the rider names two stops of one route
 * the fare is worked out here and handed to the model as a fact.
 */
function fareFacts(routes: BusData[], question: string): string {
  const text = question.toLowerCase();
  const facts: string[] = [];
  for (const route of routes) {
    const named = route.busStops
      .map((stop, index) => ({ stop, index, at: text.indexOf(stop.name.toLowerCase()) }))
      .filter((m) => m.at >= 0)
      // A short name inside a longer one that also matched ("Jadavpur" in "Jadavpur University Gate No.4") is not a second stop.
      .filter((m, _, all) => !all.some((o) => o !== m && o.stop.name.length > m.stop.name.length && o.stop.name.toLowerCase().includes(m.stop.name.toLowerCase()) && text.includes(o.stop.name.toLowerCase())));
    if (named.length !== 2) continue;
    const [a, b] = named.sort((x, y) => x.at - y.at);
    const apart = Math.abs(a.index - b.index);
    facts.push(`Route ${route.Route}, ${a.stop.name} to ${b.stop.name}: ${apart} stops, Rs ${farePerTicket(apart)} per ticket.`);
  }
  return facts.length ? `\n\nWorked out for this question (use these exact figures):\n${facts.join("\n")}` : "";
}

// Several models may be tried one after another.
export const config = { maxDuration: 60 };

export default async function handler(req: NextApiRequest, res: NextApiResponse<AIResponse | { error: string }>) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!process.env.OPENROUTER_API_KEY) {
    return res.status(503).json({ error: "The assistant is not set up on this server." });
  }

  const messages = clean(req.body?.messages);
  const question = [...messages].reverse().find((m) => m.role === "user")?.content;
  if (!question) return res.status(400).json({ error: "Ask a question first." });

  let routes: BusData[] = [];
  try {
    await connectToDatabase();
    routes = (await BusRouteInfoModel.find({}, { _id: 0, __v: 0 }).lean()) as BusData[];
  } catch (error) {
    console.error("Assistant could not load routes:", error);
  }

  try {
    const reply = await ask([{ role: "system", content: systemPrompt(routes) + fareFacts(routes, question) }, ...messages]);
    return res.status(200).json({ reply, routeId: routeInFocus(routes, question, reply) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    console.error("Assistant failed:", message);
    if (message === "RATE_LIMIT") {
      return res.status(429).json({ error: "Geox is getting a lot of questions right now. Please try again in a minute." });
    }
    return res.status(502).json({ error: "Geox could not answer just now. Please try again." });
  }
}
