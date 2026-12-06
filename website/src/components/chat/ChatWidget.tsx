'use client';
// "Ask the study": a small chat box on every page except the presentation.
// The deterministic layer (src/lib/chat/engine.ts) runs in the browser first; only messages it cannot
// place are posted to /api/chat, which runs the same layer again and then the OpenRouter fallback.
// The engine and metrics.json are loaded only when the box is first opened.
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import type { DetResult } from '@/lib/chat/engine';
import type { Metrics } from '@/lib/types';

type Source = 'data' | 'ai' | 'refused' | 'unavailable' | 'withheld' | 'limited' | 'error';
type Msg = { role: 'user' | 'assistant'; text: string; source?: Source; model?: string };

const SUGGESTIONS = [
  'How accurate was retrieval?',
  'Retrieval vs full filing cost',
  "What was Costco's total revenue?",
  'Why did the Argon runs fail?',
  'What does WF-B do?',
];

const TAG: Record<Source, { label: string; tone: string }> = {
  data: { label: 'From the study data', tone: 'text-good' },
  ai: { label: 'AI answer, figures checked', tone: 'text-signal' },
  refused: { label: 'Outside what I answer', tone: 'text-muted' },
  unavailable: { label: 'Not in the data', tone: 'text-muted' },
  withheld: { label: 'AI answer withheld', tone: 'text-bad' },
  limited: { label: 'Limit reached', tone: 'text-muted' },
  error: { label: 'No answer', tone: 'text-bad' },
};

type Engine = { answer: (m: string) => DetResult | null };

export function ChatWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const engine = useRef<Engine | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  const loadEngine = useCallback(async (): Promise<Engine> => {
    if (engine.current) return engine.current;
    const [{ answerDeterministic }, data] = await Promise.all([import('@/lib/chat/engine'), import('@/data/metrics.json')]);
    const m = (data.default ?? data) as unknown as Metrics;
    engine.current = { answer: (q) => answerDeterministic(q, m) };
    return engine.current;
  }, []);

  // Return focus to the button after the panel closes (the button is re-mounted then).
  useEffect(() => {
    if (!open && wasOpen.current) buttonRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    void loadEngine();
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loadEngine]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [msgs, busy]);

  const send = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q || busy) return;
      setInput('');
      const history = msgs.slice(-6).map((m) => ({ role: m.role, content: m.text }));
      setMsgs((prev) => [...prev, { role: 'user', text: q }]);
      setBusy(true);
      try {
        const eng = await loadEngine();
        const det = eng.answer(q);
        if (det) {
          setMsgs((prev) => [...prev, { role: 'assistant', text: det.text, source: det.kind === 'refuse' ? 'refused' : 'data' }]);
          return;
        }
        const r = await fetch('/api/chat/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: q, history }),
        });
        const data = (await r.json().catch(() => null)) as { source?: Source; text?: string; model?: string } | null;
        setMsgs((prev) => [
          ...prev,
          { role: 'assistant', text: data?.text ?? 'Something went wrong. Please try again.', source: data?.source ?? 'error', model: data?.model },
        ]);
      } catch {
        setMsgs((prev) => [...prev, { role: 'assistant', text: 'Something went wrong. Please try again.', source: 'error' }]);
      } finally {
        setBusy(false);
      }
    },
    [busy, msgs, loadEngine],
  );

  if (pathname?.startsWith('/presentation')) return null;

  return (
    <div className="night">
      {!open && (
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-4 right-4 z-[60] flex items-center gap-2 border border-rule bg-surface-2 px-4 py-3 text-sm text-fg shadow-lg transition-colors hover:border-amber focus-visible:outline-2 focus-visible:outline-amber"
          aria-haspopup="dialog"
          data-testid="chat-open"
        >
          <Icon name="message-square-text" size={18} className="text-amber" />
          Ask about the study
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-labelledby="chat-title"
          className="fixed inset-x-2 bottom-2 z-[60] flex max-h-[min(36rem,85dvh)] flex-col border border-rule bg-surface-2 text-fg shadow-2xl sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-[24rem]"
          data-testid="chat-panel"
        >
          <header className="flex items-start justify-between gap-3 border-b border-rule px-4 py-3">
            <div>
              <h2 id="chat-title" className="font-display text-lg leading-tight">Ask about the study</h2>
              <p className="mt-1 text-xs leading-snug text-muted">
                Answers come from the study&apos;s data first. Anything else goes to an AI model, and its figures are checked
                against the data before they are shown.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 text-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-amber"
              aria-label="Close chat"
            >
              <Icon name="x" size={18} />
            </button>
          </header>

          <div ref={logRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite" data-testid="chat-log">
            {msgs.length === 0 && (
              <div>
                <p className="text-sm text-soft">Try one of these:</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        onClick={() => void send(s)}
                        className="border border-rule px-2.5 py-1.5 text-left text-xs text-soft hover:border-amber hover:text-fg focus-visible:outline-2 focus-visible:outline-amber"
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === 'user' ? (
                <p key={i} className="ml-8 bg-surface-3 px-3 py-2 text-sm">
                  <span className="sr-only">You: </span>
                  {m.text}
                </p>
              ) : (
                <div key={i} className="mr-4 border-l-2 border-rule pl-3" data-source={m.source}>
                  <p className={`font-mono text-[0.68rem] uppercase tracking-wider ${TAG[m.source ?? 'data'].tone}`}>
                    {TAG[m.source ?? 'data'].label}
                    {m.model ? <span className="normal-case text-muted"> · {m.model}</span> : null}
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-soft">{m.text}</p>
                </div>
              ),
            )}
            {busy && <p className="text-xs text-muted">Thinking…</p>}
          </div>

          <form
            className="flex items-end gap-2 border-t border-rule p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
          >
            <label htmlFor="chat-input" className="sr-only">Your question</label>
            <textarea
              id="chat-input"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              maxLength={500}
              rows={1}
              placeholder="Ask a question…"
              className="max-h-28 min-h-10 flex-1 resize-none border border-rule bg-surface px-3 py-2 text-sm text-fg placeholder:text-muted focus-visible:outline-2 focus-visible:outline-amber"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="flex h-10 w-10 items-center justify-center bg-amber text-night disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
              aria-label="Send"
            >
              <Icon name="arrow-right" size={18} />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
