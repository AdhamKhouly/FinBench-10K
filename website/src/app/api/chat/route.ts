// POST /api/chat: the chat assistant's server side.
//
// Order of work for every message:
//   1. Validate the request (size, shape, same-origin) and apply a per-visitor rate limit.
//   2. Deterministic layer (src/lib/chat/engine.ts). If it recognises the question, its answer is
//      returned and no model is called.
//   3. Otherwise ask the language model through OpenRouter, grounded on a fact sheet built from
//      metrics.json, at temperature 0 with a short output limit.
//   4. Deterministic check of the reply: every figure in it must appear in the fact sheet or the
//      question. If one does not, the reply is withheld.
//
// The OpenRouter key is read from the OPENROUTER_API_KEY environment variable on the server and never
// reaches the browser. Messages are not stored or logged.
import { metrics } from '@/lib/data';
import { answerDeterministic, factSheet, helpText, MAX_MESSAGE_CHARS, verifyNumbers } from '@/lib/chat/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Turn = { role: 'user' | 'assistant'; content: string };
export type ChatResponse = {
  source: 'data' | 'ai' | 'refused' | 'unavailable' | 'withheld' | 'limited' | 'error';
  text: string;
  model?: string;
};

const FACTS = factSheet(metrics);
const SYSTEM = `You are the assistant on the FinBench-10K website, a student research project.
Answer only questions about this study, using only the facts below. If the facts do not contain the answer, say you don't know and suggest asking about the results, the questions or the method.
Never invent or estimate a number: every figure you write must appear in the facts. Do not give investment advice. Keep answers under 120 words, in plain English, no markdown tables.

FACTS
${FACTS}`;

// ---- best-effort rate limit (per server instance) ----
const PER_MINUTE = 8;
const PER_DAY = Number(process.env.CHAT_DAILY_LIMIT_PER_VISITOR ?? 40);
const GLOBAL_PER_DAY = Number(process.env.CHAT_DAILY_LIMIT ?? 300);
const hits = new Map<string, number[]>();
let globalDay = '';
let globalCount = 0;

function limited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 86_400_000);
  if (list.filter((t) => now - t < 60_000).length >= PER_MINUTE || list.length >= PER_DAY) return true;
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return false;
}
function globalLimited(): boolean {
  const day = new Date().toISOString().slice(0, 10);
  if (day !== globalDay) { globalDay = day; globalCount = 0; }
  if (globalCount >= GLOBAL_PER_DAY) return true;
  globalCount += 1;
  return false;
}

const json = (body: ChatResponse, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: Request): Promise<Response> {
  // Same-origin only: the endpoint exists for this site's own chat box.
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (origin && host && new URL(origin).host !== host) return json({ source: 'error', text: 'Not allowed.' }, 403);

  let body: { message?: unknown; history?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ source: 'error', text: 'Bad request.' }, 400);
  }
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) return json({ source: 'data', text: helpText() });
  if (message.length > MAX_MESSAGE_CHARS) return json({ source: 'refused', text: `Please keep questions under ${MAX_MESSAGE_CHARS} characters.` });

  // 2. Deterministic layer, always re-run on the server.
  const det = answerDeterministic(message, metrics);
  if (det) return json({ source: det.kind === 'refuse' ? 'refused' : 'data', text: det.text });

  // 3. Language model fallback.
  const key = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_MODEL;
  if (!key || !model) {
    return json({ source: 'unavailable', text: `I couldn't match that to the study's data, and the AI fallback is not switched on. ${helpText()}` });
  }
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'unknown';
  if (limited(ip) || globalLimited()) {
    return json({ source: 'limited', text: 'The AI fallback has reached its limit for now. Questions about the results, the eight questions, the experiments and the workflows still work.' }, 429);
  }

  const history: Turn[] = Array.isArray(body.history)
    ? (body.history as Turn[])
        .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
        .slice(-6)
        .map((h) => ({ role: h.role, content: h.content.slice(0, 800) }))
    : [];

  let reply = '';
  try {
    const r = await fetch(`${process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1'}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'X-Title': 'FinBench-10K',
        ...(host ? { 'HTTP-Referer': `https://${host}` } : {}),
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 400,
        messages: [{ role: 'system', content: SYSTEM }, ...history, { role: 'user', content: message }],
      }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!r.ok) throw new Error(`OpenRouter ${r.status}`);
    const data = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    reply = (data.choices?.[0]?.message?.content ?? '').trim();
  } catch {
    return json({ source: 'error', text: 'The AI fallback did not respond. Try a question about the results, the experiments or the eight questions.' }, 502);
  }
  if (!reply) return json({ source: 'error', text: 'The AI fallback returned an empty answer.' }, 502);

  // 4. Deterministic check of the model's reply.
  const check = verifyNumbers(reply, `${FACTS}\n${message}`);
  if (!check.ok) {
    return json({ source: 'withheld', text: 'The AI\'s answer contained a figure I could not find in the study\'s data, so I did not show it. Try asking more directly, for example "What was the accuracy of retrieval?"' });
  }
  return json({ source: 'ai', text: reply.slice(0, 1500), model });
}
