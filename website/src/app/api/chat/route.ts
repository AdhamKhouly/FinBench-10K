// POST /api/chat: the chat assistant's server side.
//
// Order of work for every message:
//   1. Validate the request (size, shape, same-origin) and apply a per-visitor rate limit.
//   2. Deterministic layer (src/lib/chat/engine.ts). If it recognises the question, its answer is
//      returned and no model is called.
//   3. Otherwise ask a language model through OpenRouter, grounded on a fact sheet built from
//      metrics.json, at temperature 0 with a short output limit. Free models only
//      (src/lib/chat/models.ts): each is confirmed free by id and by OpenRouter's listed price before
//      it is called, the request forbids paid endpoints, and the model that answered is checked again.
//      Tried in order, moving on when one is rate-limited or unavailable. If all fail, the chat
//      stays in offline mode, answering from the study's data only.
//   4. Deterministic check of the reply: every figure in it must appear in the fact sheet or the
//      question. If one does not, the reply is withheld.
//
// The OpenRouter key is read from the OPENROUTER_API_KEY environment variable on the server and never
// reaches the browser. Messages are not stored or logged.
import { metrics } from '@/lib/data';
import { answerDeterministic, factSheet, helpText, MAX_MESSAGE_CHARS, verifyNumbers } from '@/lib/chat/engine';
import { type CatalogEntry, FREE_MODEL_CHAIN, parseModelList, servedModelIsFree, verifiedFreeModels } from '@/lib/chat/models';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Turn = { role: 'user' | 'assistant'; content: string };
export type ChatResponse = {
  source: 'data' | 'ai' | 'refused' | 'unavailable' | 'withheld' | 'limited' | 'error';
  text: string;
  model?: string;
};

const FACTS = factSheet(metrics);
const SYSTEM = `You are the assistant on the FinBench-10K website, a graduate student project (BA808, Boston University).
Answer only questions about this project, using only the facts below. Speak plainly, as the students would to a classmate. Prefer these names: "entire annual report" (E1), "automatically selected sections (RAG)" (E3), "manually selected section" (E4, an ideal case), "without the annual report" (E0), "response time" for latency, "estimated cost per response".
You may explain general ideas the study relies on (for example what RAG, an embedding, a token or a 10-K is) in one or two plain sentences, without numbers that are not in the facts. If the facts do not contain the answer, say you don't know and suggest asking about the results, the questions or the method.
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

const BASE = process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1';
const PER_MODEL_MS = 18_000;
const TOTAL_BUDGET_MS = 45_000;

// When every free model fails, the chat keeps working offline: the deterministic layer still answers.
const offline = (why: string) => json({ source: 'unavailable', text: `${why} ${helpText()}` });

// OpenRouter's public model list, used to confirm a model is free before calling it.
// Cached for 10 minutes; a stale copy is used for up to a day if the list cannot be fetched.
let catalogCache: { at: number; data: CatalogEntry[] } | null = null;
async function freeCatalog(): Promise<CatalogEntry[] | null> {
  const now = Date.now();
  if (catalogCache && now - catalogCache.at < 600_000) return catalogCache.data;
  try {
    const r = await fetch(`${BASE}/models`, { signal: AbortSignal.timeout(6_000), cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    const d = (await r.json()) as { data?: CatalogEntry[] };
    if (!Array.isArray(d.data) || d.data.length === 0) throw new Error('empty');
    catalogCache = { at: now, data: d.data.map((m) => ({ id: m.id, pricing: m.pricing })) };
    return catalogCache.data;
  } catch {
    return catalogCache && now - catalogCache.at < 86_400_000 ? catalogCache.data : null;
  }
}

// A model that answered 429 is skipped for a minute, so later visitors are not kept waiting on it.
const cooling = new Map<string, number>();

async function callModel(key: string, model: string, messages: unknown[], host: string | null, timeout: number):
  Promise<{ text: string; served: string } | null> {
  try {
    const r = await fetch(`${BASE}/chat/completions`, {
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
        // Room for models that think before answering; the visible answer is still asked to stay under 120 words.
        max_tokens: 1200,
        reasoning: { effort: 'low', exclude: true },
        messages,
        // OpenRouter must not route this request to any paid endpoint.
        provider: { max_price: { prompt: 0, completion: 0 } },
      }),
      signal: AbortSignal.timeout(timeout),
    });
    if (!r.ok) {
      // 429 rate limit, 402, 404 no free endpoint, 5xx: next model. Logs the model and status only, never the message.
      const err = ((await r.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? '';
      console.warn(`[chat] ${model} -> HTTP ${r.status} ${err.slice(0, 160)}`);
      if (r.status === 429) cooling.set(model, Date.now() + 60_000);
      return null;
    }
    const data = (await r.json()) as { model?: string; choices?: { message?: { content?: string } }[] };
    const text = (data.choices?.[0]?.message?.content ?? '').trim();
    if (!text) console.warn(`[chat] ${model} -> empty answer from ${data.model ?? 'unknown'}`);
    return text ? { text, served: data.model ?? model } : null;
  } catch (e) {
    console.warn(`[chat] ${model} -> ${e instanceof Error ? e.name : 'error'}`);
    return null; // timeout or network error: next model
  }
}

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

  // 3. Language model fallback: free models only, tried in order.
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return offline("I couldn't match that to the study's data, and the AI fallback is not switched on.");
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'unknown';
  if (limited(ip) || globalLimited()) {
    return json({ source: 'limited', text: 'The AI fallback has reached its limit for now. Questions about the results, the eight questions, the experiments and the workflows still work.' }, 429);
  }

  const catalog = await freeCatalog();
  const models = catalog ? verifiedFreeModels(parseModelList(process.env.OPENROUTER_MODELS) ?? FREE_MODEL_CHAIN, catalog) : [];
  if (!catalog || models.length === 0) return offline("I couldn't match that to the study's data, and no free AI model could be confirmed right now.");

  const history: Turn[] = Array.isArray(body.history)
    ? (body.history as Turn[])
        .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
        .slice(-6)
        .map((h) => ({ role: h.role, content: h.content.slice(0, 800) }))
    : [];
  const messages = [{ role: 'system', content: SYSTEM }, ...history, { role: 'user', content: message }];

  let reply = '';
  let model = '';
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  const ready = models.filter((m) => (cooling.get(m) ?? 0) < Date.now());
  // The free router picks a different model each time, so it gets a second try.
  const attempts = [...(ready.length ? ready : models), ...(models.includes('openrouter/free') ? ['openrouter/free'] : [])];
  for (const candidate of attempts) {
    const left = deadline - Date.now();
    if (left < 3_000) break;
    const got = await callModel(key, candidate, messages, host, Math.min(PER_MODEL_MS, left));
    if (got && servedModelIsFree(got.served, catalog)) { reply = got.text; model = got.served; break; }
    if (got) console.warn(`[chat] ${candidate} answered with ${got.served}, not confirmed free: reply dropped`);
    // Rate-limited, unavailable, empty, or answered by a model we cannot confirm is free: try the next one.
  }
  if (!reply) return offline("I couldn't match that to the study's data, and the free AI models are busy right now.");

  // 4. Deterministic check of the model's reply.
  const check = verifyNumbers(reply, `${FACTS}\n${message}`);
  if (!check.ok) {
    return json({ source: 'withheld', text: 'The AI\'s answer contained a figure I could not find in the study\'s data, so I did not show it. Try asking more directly, for example "What was the accuracy of retrieval?"' });
  }
  // The box shows plain text: drop markdown emphasis and heading marks.
  const plain = reply.replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^#+\s*/gm, '');
  return json({ source: 'ai', text: plain.slice(0, 1500), model });
}
