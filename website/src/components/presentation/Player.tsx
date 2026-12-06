'use client';

import { AnimatePresence, MotionConfig, motion, type Variants } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Downloads } from '@/components/Downloads';
import { Icon } from '@/components/icons';
import { useReducedMotionPref } from '@/lib/hooks';
import type { Deck, NarrationEntry } from '@/lib/types';
import { SlideView } from './SlideView';

const RATES = [0.75, 1, 1.25, 1.5];
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* Slide changes. Inside a chapter the next slide wipes in from the side it comes from, over the old
   slide, which dims and settles back. Across chapters the old slide pushes through and the new one
   resolves out of a short blur. Both finish in about half a second; reduced motion gets a plain fade. */
interface Cut { dir: number; chapter: boolean; reduced: boolean }
const REST = { opacity: 1, scale: 1, x: '0%', filter: 'blur(0px) brightness(1)', clipPath: 'inset(0% 0% 0% 0%)' };
const SLIDE_VARIANTS: Variants = {
  enter: ({ dir, chapter, reduced }: Cut) =>
    reduced ? { opacity: 0 }
    : chapter ? { ...REST, opacity: 0, scale: 0.94, filter: 'blur(10px) brightness(1)' }
    : { ...REST, x: `${dir * 3.5}%`, clipPath: dir > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' },
  center: ({ chapter, reduced }: Cut) => ({
    ...(reduced ? { opacity: 1 } : REST),
    zIndex: 2,
    transition: reduced ? { duration: 0.01 } : { duration: chapter ? 0.6 : 0.52, ease: chapter ? [0.2, 0.7, 0.2, 1] : [0.65, 0, 0.2, 1] },
  }),
  exit: ({ dir, chapter, reduced }: Cut) => ({
    ...(reduced ? { opacity: 0 }
      : chapter ? { ...REST, opacity: 0, scale: 1.07, filter: 'blur(10px) brightness(1)' }
      : { ...REST, opacity: 0.35, scale: 0.965, x: `${dir * -2.5}%`, filter: 'blur(0px) brightness(0.55)' }),
    zIndex: 1,
    transition: reduced ? { duration: 0.01 } : { duration: chapter ? 0.45 : 0.52, ease: [0.65, 0, 0.2, 1] },
  }),
};

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

export function Player({ deck, narration, initial = 0 }: { deck: Deck; narration: NarrationEntry[]; initial?: number }) {
  const slides = deck.slides;
  const count = slides.length;
  const [index, setIndex] = useState(initial);
  const [dir, setDir] = useState(1);
  const [chapterCut, setChapterCut] = useState(false);
  const [moved, setMoved] = useState(false);
  const reduced = useReducedMotionPref();
  const [staged, setStaged] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [captions, setCaptions] = useState(false);
  const [transcript, setTranscript] = useState(false);
  const [presenter, setPresenter] = useState(false);
  const [full, setFull] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [ready, setReady] = useState(false);

  const audio = useRef<HTMLAudioElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLOListElement>(null);
  const autoplayNext = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const slide = slides[index];
  const entry = useMemo(() => narration.find((e) => e.slide === slide?.n) ?? null, [narration, slide]);
  const hasAudio = Boolean(entry?.audio) && !audioError;
  const total = slide?.reveal?.length ?? 0;
  const chapters = useMemo(() => {
    const out: { name: string; first: number }[] = [];
    slides.forEach((s, i) => {
      const name = s.chapter ?? '';
      if (name && out[out.length - 1]?.name !== name) out.push({ name, first: i });
    });
    return out;
  }, [slides]);

  /** The only way the slide changes. Always silences the current clip first. */
  const goTo = useCallback(
    (next: number, opts: { keepPlaying?: boolean } = {}) => {
      const target = Math.min(count - 1, Math.max(0, next));
      if (target === index) return;
      const a = audio.current;
      autoplayNext.current = Boolean(opts.keepPlaying);
      if (a) a.pause();
      setPlaying(false);
      setTime(0);
      setDuration(0);
      setAudioError(false);
      setStaged(1);
      setDir(target > index ? 1 : -1);
      setChapterCut((slides[target]?.chapter ?? '') !== (slides[index]?.chapter ?? ''));
      setMoved(true);
      setIndex(target);
      window.history.replaceState(null, '', `?slide=${target + 1}`);
    },
    [count, index, slides],
  );
  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  const toggleFull = useCallback(() => {
    const el = shell.current as FsEl | null;
    const d = document as FsDoc;
    if (!el) return;
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      void (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.());
      return;
    }
    if (full) {
      setFull(false);
      return;
    }
    const req = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.();
    // Where the Fullscreen API is missing or refused (for example iPhone Safari), fill the window instead.
    if (req && typeof req.then === 'function') req.catch(() => setFull(true));
    else if (!req) setFull(true);
  }, [full]);

  const togglePlay = useCallback(() => {
    const a = audio.current;
    if (!a || !hasAudio) return;
    if (a.paused) void a.play().catch(() => setAudioError(true));
    else a.pause();
  }, [hasAudio]);
  const restart = useCallback(() => {
    const a = audio.current;
    if (!a || !hasAudio) return;
    a.currentTime = 0;
    setTime(0);
  }, [hasAudio]);

  // Deep link: /presentation/?slide=7 or #7. Read once after hydration so the first slide is in the static HTML.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const q = new URLSearchParams(window.location.search).get('slide') ?? window.location.hash.replace(/^#(slide-)?/, '');
      const n = Number(q);
      if (q && Number.isInteger(n) && n >= 2 && n <= count) {
        setStaged(1);
        setIndex(n - 1);
      }
      setReady(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, [count]);

  // Build the slide step by step when it appears (skipped while narration drives the build).
  useEffect(() => {
    if (staged >= total) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => setStaged((v) => (reduce ? total : v + 1)), reduce ? 0 : 520);
    return () => window.clearTimeout(t);
  }, [staged, total, index]);

  // A new clip was loaded for the new slide: apply speed and mute, and continue only in continuous mode.
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    a.defaultPlaybackRate = rate;
    a.playbackRate = rate;
    a.muted = muted;
    if (autoplayNext.current && entry?.audio) {
      autoplayNext.current = false;
      void a.play().catch(() => {});
    }
  }, [index, entry, rate, muted]);

  useEffect(() => {
    const onChange = () => {
      const d = document as FsDoc;
      setFull(Boolean(d.fullscreenElement || d.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const onControl = tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY';
      switch (e.key) {
        case 'ArrowRight': case 'PageDown': e.preventDefault(); next(); break;
        case 'ArrowLeft': case 'PageUp': e.preventDefault(); prev(); break;
        case ' ': if (!onControl) { e.preventDefault(); next(); } break;
        case 'Home': e.preventDefault(); goTo(0); break;
        case 'End': e.preventDefault(); goTo(count - 1); break;
        case 'f': case 'F': toggleFull(); break;
        case 'c': case 'C': setCaptions((v) => !v); break;
        case 't': case 'T': setTranscript((v) => !v); break;
        case 'm': case 'M': setMuted((v) => !v); break;
        case 'n': case 'N': setPresenter((v) => !v); break;
        case 'p': case 'P': togglePlay(); break;
        case 'Escape': if (full && !(document as FsDoc).fullscreenElement) setFull(false); break;
        default:
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, goTo, count, toggleFull, togglePlay, full]);

  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('[aria-current="true"]');
    const box = strip.current;
    if (el && box) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'auto' });
  }, [index]);

  if (!slide) {
    return (
      <div className="wrap py-16">
        <p className="panel p-8 text-soft">The slide file was not available when this site was built. Run <span className="fig">npm run sync</span> after the deck has been generated.</p>
      </div>
    );
  }

  const narrating = hasAudio && (playing || (time > 0 && time < duration));
  const revealed = narrating && duration > 0 ? Math.min(total, 1 + Math.floor((time / (duration * 0.8)) * total)) : Math.min(staged, total);
  const cue = entry?.cues.find((c) => time >= c.start && time <= c.end) ?? null;
  const nextSlide = slides[index + 1];
  const chapterNow = chapters.filter((c) => c.first <= index).pop()?.name;
  const cut: Cut = { dir, chapter: chapterCut, reduced };

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={shell}
        data-testid="player"
        data-ready={ready}
        data-full={full}
        className={`flex flex-col bg-ink ${full ? 'fixed inset-0 z-[100] h-dvh p-2 sm:p-4' : 'wrap pb-6'}`}
      >
        {/* chapters */}
        <nav aria-label="Chapters" className={`flex flex-wrap items-center gap-1.5 pb-3 ${full ? 'hidden' : ''}`}>
          {chapters.map((c) => (
            <button key={c.name} type="button" className="btn !min-h-9 !px-3 !py-1 text-sm" aria-pressed={chapterNow === c.name} onClick={() => goTo(c.first)}>
              {c.name}
            </button>
          ))}
        </nav>

        <div className={`grid min-h-0 flex-1 gap-4 ${presenter ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : ''}`}>
          {/* stage */}
          <div className="flex min-h-0 min-w-0 flex-col items-center justify-center">
            <div
              className={`stage relative w-full overflow-hidden rounded-md border border-rule bg-ink ${full ? 'stage-full' : 'stage-fit'}`}
              data-main="true"
              role="group"
              aria-roledescription="slide"
              aria-label={`Slide ${index + 1} of ${count}: ${slide.title}`}
              data-testid="stage"
              data-slide={index + 1}
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) touch.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={(e) => {
                const t = e.changedTouches[0];
                const s = touch.current;
                touch.current = null;
                if (!t || !s) return;
                const dx = t.clientX - s.x;
                const dy = t.clientY - s.y;
                if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) (dx < 0 ? next : prev)();
              }}
            >
              <AnimatePresence initial={false} custom={cut} mode="popLayout">
                <motion.div key={slide.id} custom={cut} variants={SLIDE_VARIANTS} initial="enter" animate="center" exit="exit" className="absolute inset-0 will-change-transform" data-cut={chapterCut ? 'chapter' : 'slide'}>
                  <SlideView slide={slide} count={count} revealed={revealed} sourceLine={typeof deck.source_line === 'string' ? deck.source_line : undefined} />
                </motion.div>
              </AnimatePresence>
              {/* the lit edge of the wipe */}
              {moved && !reduced && !chapterCut ? (
                <motion.span
                  key={`seam-${slide.id}`}
                  aria-hidden="true"
                  className="slide-seam"
                  initial={{ left: dir > 0 ? '100%' : '0%', opacity: 1 }}
                  animate={{ left: dir > 0 ? '0%' : '100%', opacity: [1, 1, 0] }}
                  transition={{ duration: 0.52, ease: [0.65, 0, 0.2, 1], opacity: { duration: 0.6, times: [0, 0.8, 1] } }}
                />
              ) : null}

              {captions ? (
                <p className="pointer-events-none absolute inset-x-0 bottom-[7%] z-10 flex justify-center px-4" aria-live="off" data-testid="caption">
                  <span className="max-w-[85%] rounded-sm bg-black/85 px-3 py-1.5 text-center text-[clamp(0.8rem,2cqw,1.6rem)] leading-snug text-white">
                    {cue ? cue.text : entry?.cues.length ? (playing ? '…' : 'Captions on. Press play to start the narration.') : 'No captions for this slide.'}
                  </span>
                </p>
              ) : null}

              <div className="absolute inset-x-0 top-0 h-1 bg-ink-3" role="progressbar" aria-label="Position in the deck" aria-valuemin={1} aria-valuemax={count} aria-valuenow={index + 1} data-testid="deck-progress">
                <div className="h-full bg-ledger transition-[width] duration-300" style={{ width: `${((index + 1) / count) * 100}%` }} />
              </div>
            </div>
          </div>

          {/* presenter view */}
          {presenter ? (
            <aside aria-label="Presenter view" className="panel flex min-h-0 flex-col gap-3 overflow-y-auto p-4" data-testid="presenter">
              <div>
                <h2 className="font-sans text-sm font-medium tracking-normal text-muted">Speaker notes</h2>
                <p className="mt-1 text-[0.97rem] text-paper">{slide.notes || 'No notes for this slide.'}</p>
              </div>
              <div>
                <h2 className="font-sans text-sm font-medium tracking-normal text-muted">Next</h2>
                {nextSlide ? (
                  <button type="button" onClick={next} className="mt-1 block w-full rounded-sm text-left" aria-label={`Next slide: ${nextSlide.title}`}>
                    <span className="stage relative block w-full overflow-hidden rounded-sm border border-rule" aria-hidden="true">
                      <SlideView slide={nextSlide} count={count} />
                    </span>
                  </button>
                ) : (
                  <p className="mt-1 text-sm text-soft">This is the last slide.</p>
                )}
              </div>
            </aside>
          ) : null}
        </div>

        {/* plain-language terms introduced on this slide */}
        {slide.glossary?.length ? (
          <details className="panel mt-3 px-4 py-2 text-sm" data-testid="glossary">
            <summary className="cursor-pointer text-muted">New terms on this slide, in plain words ({slide.glossary.length})</summary>
            <dl className="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {slide.glossary.map((g) => (
                <div key={g.term}>
                  <dt className="font-medium text-paper">{g.term}</dt>
                  <dd className="text-soft">{g.plain}</dd>
                </div>
              ))}
            </dl>
          </details>
        ) : null}

        {/* controls */}
        <div className="mt-3 grid gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn" onClick={prev} disabled={index === 0} aria-label="Previous slide" data-testid="prev">
              <Icon name="arrow-left" size={17} /> <span className="hidden sm:inline">Previous</span>
            </button>
            <p className="fig min-w-[4.5rem] text-center text-sm text-paper" aria-live="polite" data-testid="counter">
              {index + 1} / {count}
            </p>
            <button type="button" className="btn btn-primary" onClick={next} disabled={index === count - 1} aria-label="Next slide" data-testid="next">
              <span className="hidden sm:inline">Next</span> <Icon name="arrow-right" size={17} />
            </button>
            <span className="mx-1 hidden h-6 w-px bg-rule sm:block" aria-hidden="true" />
            <button type="button" className="btn" aria-pressed={captions} onClick={() => setCaptions((v) => !v)} data-testid="captions-toggle" title="Captions (C)"><Icon name="captions" size={17} className="hidden sm:block" />Captions</button>
            <button type="button" className="btn" aria-pressed={transcript} onClick={() => setTranscript((v) => !v)} data-testid="transcript-toggle" title="Transcript (T)"><Icon name="scroll-text" size={17} className="hidden sm:block" />Transcript</button>
            <button type="button" className="btn" aria-pressed={presenter} onClick={() => setPresenter((v) => !v)} data-testid="presenter-toggle" title="Speaker notes and next slide (N)"><Icon name="notebook-pen" size={17} className="hidden sm:block" />Notes</button>
            <button type="button" className="btn ml-auto" aria-pressed={full} onClick={toggleFull} data-testid="fullscreen" title="Fullscreen (F)">
              <Icon name={full ? 'minimize' : 'maximize'} size={16} className="hidden sm:block" />
              {full ? 'Exit fullscreen' : 'Fullscreen'}
            </button>
          </div>

          {/* narration */}
          <div className="panel flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2" role="group" aria-label="Narration" data-testid="narration" data-available={hasAudio}>
            {/* One shared element: a second clip can never start while another plays. */}
            <audio
              ref={audio}
              src={entry?.audio ?? undefined}
              preload="metadata"
              data-testid="audio"
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={() => entry?.audio && setAudioError(true)}
              onEnded={() => {
                setPlaying(false);
                if (continuous && index < count - 1) goTo(index + 1, { keepPlaying: true });
              }}
            />
            {hasAudio ? (
              <>
                <button type="button" className="btn btn-primary !min-h-10 min-w-[5.5rem]" onClick={togglePlay} data-testid="play" aria-label={playing ? 'Pause narration' : 'Play narration'}>
                  <Icon name={playing ? 'pause' : 'play'} size={16} />
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button type="button" className="btn !min-h-10" onClick={restart} data-testid="restart" aria-label="Restart narration"><Icon name="rotate-ccw" size={16} className="hidden sm:block" />Restart</button>
                <label className="flex min-w-[9rem] flex-1 items-center gap-2 text-xs text-muted">
                  <span className="sr-only">Narration position</span>
                  <input
                    type="range"
                    min={0}
                    max={duration || entry?.duration_seconds || 0}
                    step={0.1}
                    value={Math.min(time, duration || time)}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (audio.current) audio.current.currentTime = v;
                      setTime(v);
                    }}
                    className="h-6 w-full accent-[#5fd0a8]"
                    data-testid="seek"
                    aria-valuetext={`${clock(time)} of ${clock(duration || entry?.duration_seconds || 0)}`}
                  />
                  <span className="fig whitespace-nowrap text-soft" data-testid="time">{clock(time)} / {clock(duration || entry?.duration_seconds || 0)}</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  Speed
                  <select className="btn !min-h-10 !px-2" value={rate} onChange={(e) => setRate(Number(e.target.value))} data-testid="speed">
                    {RATES.map((r) => (
                      <option key={r} value={r}>{r}&times;</option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn !min-h-10" aria-pressed={muted} onClick={() => setMuted((v) => !v)} data-testid="mute" title="Mute (M)">{muted ? 'Muted' : 'Mute'}</button>
                <button type="button" className="btn !min-h-10" aria-pressed={continuous} onClick={() => setContinuous((v) => !v)} data-testid="continuous" title="Play each slide's narration and advance automatically">
                  Continuous play
                </button>
              </>
            ) : (
              <p className="py-1.5 text-sm text-soft" data-testid="no-audio">
                Narration not available{audioError ? ' (the audio file could not be loaded)' : ' for this slide'}. Captions and the transcript still work.
              </p>
            )}
          </div>
        </div>

        {/* transcript */}
        {transcript ? (
          <section aria-label="Transcript" className={`panel mt-3 p-4 ${full ? 'max-h-[22dvh] overflow-y-auto' : ''}`} data-testid="transcript">
            <h2 className="font-sans text-sm font-medium tracking-normal text-muted">Transcript, slide {index + 1}</h2>
            {entry?.cues.length ? (
              <p className="mt-1 max-w-3xl text-[1.02rem] leading-relaxed text-soft">
                {entry.cues.map((c, i) => (
                  <span key={i} className={cue === c ? 'bg-ledger/25 text-paper' : undefined}>{c.text} </span>
                ))}
              </p>
            ) : (
              <p className="mt-1 max-w-3xl text-[1.02rem] leading-relaxed text-soft">{entry?.transcript || slide.narration || 'No transcript for this slide.'}</p>
            )}
          </section>
        ) : null}

        {/* thumbnails */}
        <nav aria-label="Slides" className={`mt-4 ${full ? 'hidden' : ''}`}>
          <ol ref={strip} className="flex gap-2 overflow-x-auto pb-2" data-testid="thumbs">
            {slides.map((s, i) => (
              <li key={s.id} className="w-36 shrink-0 sm:w-44">
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={i === index ? 'true' : undefined}
                  className="group block w-full rounded-sm text-left"
                >
                  <span className={`stage relative block w-full overflow-hidden rounded-sm border ${i === index ? 'border-ledger ring-2 ring-ledger' : 'border-rule'}`} aria-hidden="true">
                    <SlideView slide={s} count={count} />
                  </span>
                  <span className="mt-1 flex gap-1.5 text-xs text-muted group-aria-[current=true]:text-paper">
                    <span className="fig"><span className="sr-only">Slide </span>{i + 1}</span>
                    <span className="truncate">{s.title}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {!full ? (
          <div className="mt-5 grid gap-5 border-t border-rule pt-5 md:grid-cols-2">
            <div>
              <h2 className="font-sans text-sm font-medium tracking-normal text-muted">Downloads</h2>
              <div className="mt-2"><Downloads compact /></div>
            </div>
            <div>
              <h2 className="font-sans text-sm font-medium tracking-normal text-muted">Keyboard</h2>
              <p className="mt-2 text-sm text-soft">
                <kbd className="fig">&larr;</kbd> <kbd className="fig">&rarr;</kbd> or <kbd className="fig">PageUp</kbd> <kbd className="fig">PageDown</kbd> change slide,{' '}
                <kbd className="fig">Space</kbd> next, <kbd className="fig">Home</kbd> <kbd className="fig">End</kbd> first and last, <kbd className="fig">F</kbd> fullscreen,{' '}
                <kbd className="fig">P</kbd> play or pause, <kbd className="fig">C</kbd> captions, <kbd className="fig">T</kbd> transcript, <kbd className="fig">N</kbd> notes,{' '}
                <kbd className="fig">M</kbd> mute, <kbd className="fig">Esc</kbd> leave fullscreen. Swipe on a touch screen.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </MotionConfig>
  );
}
