'use client';

import { AnimatePresence, MotionConfig, motion, useInView, type Variants } from 'motion/react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { Downloads } from '@/components/Downloads';
import { Icon } from '@/components/icons';
import { DeskStage } from '@/components/deck/DeskStage';
import type { SceneFacts, SceneKey } from '@/components/deck/DeskScene';
import type { DeckFacts } from '@/components/deck/facts';
import { Slide, SCENES, SLIDE_PHOTO, surfaceFor } from '@/components/deck/Slide';
import st from '@/components/deck/stage.module.css';
import { useHydrated, useReducedMotionPref, useWebGL } from '@/lib/hooks';
import { PHOTOS } from '@/lib/photos';
import type { Deck, NarrationEntry } from '@/lib/types';

const RATES = [0.75, 1, 1.25, 1.5];
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* Slide changes, all under 700 ms and never blocking input (the new slide is live at once):
 * - "desk": both slides sit on the shared 3D scene. Only the words cross-fade; the camera does the travelling.
 * - "turn": the surface changes (night to paper or back). The new page rises over the old like a sheet.
 * - "wipe": same surface. The new slide wipes in from the side it comes from, led by a lit edge.
 * Reduced motion: a short cross-fade. */
type CutKind = 'desk' | 'turn' | 'wipe';
interface Cut { dir: number; kind: CutKind; reduced: boolean }
const EASE = [0.65, 0, 0.2, 1] as const;
const VARIANTS: Variants = {
  enter: ({ dir, kind, reduced }: Cut) =>
    reduced || kind === 'desk' ? { opacity: 0, clipPath: 'inset(0% 0% 0% 0%)', y: 0, x: 0 }
    : kind === 'turn' ? { opacity: 1, clipPath: 'inset(100% 0% 0% 0%)', y: '4%', x: 0 }
    : { opacity: 1, clipPath: dir > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)', x: `${dir * 2.5}%`, y: 0 },
  center: ({ kind, reduced }: Cut) => ({
    opacity: 1, clipPath: 'inset(0% 0% 0% 0%)', x: 0, y: 0, zIndex: 2,
    transition: { duration: reduced ? 0.18 : kind === 'desk' ? 0.45 : kind === 'turn' ? 0.62 : 0.55, ease: kind === 'desk' ? 'easeOut' : EASE },
  }),
  exit: ({ dir, kind, reduced }: Cut) => ({
    opacity: 0,
    x: reduced || kind !== 'wipe' ? 0 : `${dir * -2}%`,
    y: reduced || kind !== 'turn' ? 0 : '-2%',
    zIndex: 1,
    transition: { duration: reduced ? 0.15 : kind === 'desk' ? 0.3 : 0.5, ease: EASE },
  }),
};

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

export function Player({ deck, narration, facts, initial = 0 }: { deck: Deck; narration: NarrationEntry[]; facts: DeckFacts; initial?: number }) {
  const slides = deck.slides;
  const count = slides.length;
  const [index, setIndex] = useState(initial);
  const [cut, setCut] = useState<Omit<Cut, 'reduced'>>({ dir: 1, kind: 'wipe' });
  const [moved, setMoved] = useState(false);
  const reduced = useReducedMotionPref();
  const hydrated = useHydrated();
  const webgl = useWebGL();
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
  const [woke, setWoke] = useState(false);
  const [mounted3d, setMounted3d] = useState(false);
  const [glReady, setGlReady] = useState(false);
  const [glFailed, setGlFailed] = useState(false);

  const audio = useRef<HTMLAudioElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLOListElement>(null);
  const autoplayNext = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const inView = useInView(stageRef);

  const slide = slides[index];
  const entry = useMemo(() => narration.find((e) => e.slide === slide?.n) ?? null, [narration, slide]);
  const hasAudio = Boolean(entry?.audio) && !audioError;
  const appendix = Boolean(slide?.appendix);
  /** Narrated slides come first; backup slides follow and are never auto-played. */
  const mainCount = useMemo(() => slides.filter((s) => !s.appendix).length, [slides]);
  const total = slide?.reveal?.length ?? 0;
  const chapters = useMemo(() => {
    const out: { name: string; first: number }[] = [];
    slides.forEach((s, i) => {
      const name = s.chapter ?? '';
      if (name && out[out.length - 1]?.name !== name) out.push({ name, first: i });
    });
    return out;
  }, [slides]);
  const sceneFacts = useMemo<SceneFacts>(() => {
    const total = facts.plausible.find((p) => p.key === 'total_revenue');
    const k = facts.c01Key;
    return {
      heading: facts.statement.heading,
      note: facts.statement.note,
      columns: facts.statement.columns,
      rows: facts.statement.rows,
      target: facts.statement.target,
      question: facts.question,
      chunks: facts.filings.find((f) => f.short === 'costco')?.chunks ?? 0,
      lit: facts.c01.map((c) => c.index),
      answer: {
        company: k?.company ?? '',
        period: k?.period ?? '',
        value: total?.value ?? '',
        unit: (k?.unit ?? '').replace('_', ' '),
        basis: (k?.basis ?? '').replace('_reported', ''),
        evidence: `"${facts.statement.target} ${total?.value ?? ''}"`,
      },
    };
  }, [facts]);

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
      const from = slides[index]?.id ?? '';
      const to = slides[target]?.id ?? '';
      const desk = Boolean(SCENES[from] && SCENES[to] && glReady && !glFailed);
      setCut({ dir: target > index ? 1 : -1, kind: desk ? 'desk' : surfaceFor(from) !== surfaceFor(to) ? 'turn' : 'wipe' });
      setMoved(true);
      setIndex(target);
      window.history.replaceState(null, '', `?slide=${target + 1}`);
    },
    [count, index, slides, glReady, glFailed],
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
      const at = q && Number.isInteger(n) && n >= 2 && n <= count ? n - 1 : 0;
      if (at) {
        setStaged(1);
        setIndex(at);
      }
      setReady(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, [count, slides]);

  // The 3D desk waits for the visitor's first sign of life (or six quiet seconds) and an idle moment, so it
  // never competes with the first paint. It is then mounted once and kept for the rest of the visit.
  useEffect(() => {
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
    let timer = 0;
    let handle = 0;
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      events.forEach((e) => window.removeEventListener(e, go));
      const ric = window.requestIdleCallback;
      if (ric) handle = ric(() => setWoke(true), { timeout: 2000 });
      else timer = window.setTimeout(() => setWoke(true), 200);
    };
    events.forEach((e) => window.addEventListener(e, go, { once: true, passive: true }));
    timer = window.setTimeout(go, 6000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, go));
      window.clearTimeout(timer);
      if (handle) window.cancelIdleCallback?.(handle);
    };
  }, []);

  // Mount the canvas only once the visitor rests on a slide next to the desk: compiling the scene's shaders
  // takes the main thread for a moment, and that must not land in the middle of quick slide changes.
  const canGl = hydrated && webgl && !reduced && !glFailed;
  useEffect(() => {
    if (mounted3d || !canGl || !woke) return;
    if (![index - 1, index, index + 1].some((j) => Boolean(SCENES[slides[j]?.id ?? '']))) return;
    const t = window.setTimeout(() => setMounted3d(true), 1200);
    return () => window.clearTimeout(t);
  }, [index, canGl, woke, mounted3d, slides]);

  // Build the slide step by step when it appears (skipped while narration drives the build).
  useEffect(() => {
    if (staged >= total) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => setStaged((v) => (reduce ? total : v + 1)), reduce ? 0 : index === 0 && staged === 1 ? 900 : 650);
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

  // Fetch the next slide's photograph ahead of time (only that one).
  useEffect(() => {
    const want = SLIDE_PHOTO[slides[index + 1]?.id ?? ''];
    const p = want ? PHOTOS[want.name] : undefined;
    if (!p || !want) return;
    // Phones do not show that photograph at all (sizes "1px"): fetch nothing.
    if (want.sizes.includes(' 1px') && window.matchMedia('(max-width: 640px)').matches) return;
    const ext = p.formats.includes('avif') ? 'avif' : 'webp';
    preload(`${p.base}-${p.widths[0]}.${ext}`, {
      as: 'image',
      type: `image/${ext}`,
      imageSrcSet: p.widths.map((w) => `${p.base}-${w}.${ext} ${w}w`).join(', '),
      imageSizes: want.sizes,
    });
  }, [index, slides]);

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

  const onGlReady = useCallback(() => setGlReady(true), []);
  const onGlFail = useCallback(() => setGlFailed(true), []);
  const sceneKey: SceneKey | undefined = SCENES[slide?.id ?? ''];
  const lastKey = useLastScene(sceneKey);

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
  const mount3d = canGl && mounted3d;
  const glOn = mount3d && glReady && Boolean(sceneKey);
  const custom: Cut = { ...cut, reduced };
  const sourceLine = typeof deck.source_line === 'string' ? deck.source_line : undefined;

  return (
    <MotionConfig reducedMotion="user">
      <div ref={shell} data-testid="player" data-ready={ready} data-full={full} className={`${st.shell} ${full ? '' : 'wrap'}`}>
        <div className={st.columns} data-presenter={presenter}>
          <div className={st.stageWrap}>
            <div
              ref={stageRef}
              className={st.stage}
              data-main="true"
              role="group"
              aria-roledescription="slide"
              aria-label={`Slide ${index + 1} of ${count}: ${slide.title}`}
              data-testid="stage"
              data-slide={index + 1}
              data-appendix={appendix ? 'true' : undefined}
              data-gl={glOn ? 'on' : 'off'}
              data-scene={sceneKey ?? 'none'}
              data-3d={mount3d ? 'mounted' : 'off'}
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
              {mount3d ? (
                <div className={st.canvas} data-on={glOn} data-testid="deck-canvas">
                  <DeskStage
                    facts={sceneFacts}
                    sceneKey={sceneKey ?? lastKey}
                    step={sceneKey ? revealed : 0}
                    total={sceneKey ? total : 0}
                    running={Boolean(sceneKey) && inView}
                    onReady={onGlReady}
                    onFail={onGlFail}
                  />
                </div>
              ) : null}
              <div className={st.slides}>
                <AnimatePresence initial={false} custom={custom} mode="popLayout">
                  <motion.div key={slide.id} custom={custom} variants={VARIANTS} initial="enter" animate="center" exit="exit" className={st.slideBox} data-cut={cut.kind}>
                    <Slide slide={slide} facts={facts} step={revealed} total={total} count={count} live sourceLine={sourceLine} />
                  </motion.div>
                </AnimatePresence>
              </div>
              {moved && !reduced && cut.kind === 'wipe' ? (
                <motion.span
                  key={`seam-${slide.id}`}
                  aria-hidden="true"
                  className={st.seam}
                  initial={{ left: cut.dir > 0 ? '100%' : '0%', opacity: 1 }}
                  animate={{ left: cut.dir > 0 ? '0%' : '100%', opacity: [1, 1, 0] }}
                  transition={{ duration: 0.55, ease: EASE, opacity: { duration: 0.62, times: [0, 0.8, 1] } }}
                />
              ) : null}

              {captions ? (
                <p className={st.caption} aria-live="off" data-testid="caption">
                  <span>{cue ? cue.text : entry?.cues.length ? (playing ? '…' : 'Captions on. Press play to start the narration.') : 'No captions for this slide.'}</span>
                </p>
              ) : null}

              <div className={st.progress} role="progressbar" aria-label="Position in the deck" aria-valuemin={1} aria-valuemax={count} aria-valuenow={index + 1} data-testid="deck-progress">
                <span style={{ width: `${((index + 1) / count) * 100}%` }} />
              </div>
            </div>
          </div>

          {presenter ? (
            <aside aria-label="Presenter view" className={`${st.panel} ${st.presenter}`} data-testid="presenter">
              <div>
                <h2 className={st.panelTitle}>Speaker notes</h2>
                <p className={st.notes}>{slide.notes || 'No notes for this slide.'}</p>
              </div>
              <div>
                <h2 className={st.panelTitle}>Next</h2>
                {nextSlide ? (
                  <button type="button" onClick={next} className={st.thumbBtn} style={{ marginTop: '0.5rem' }} aria-label={`Next slide: ${nextSlide.title}`}>
                    <span className={st.mini} aria-hidden="true" inert>
                      <Slide slide={nextSlide} facts={facts} step={nextSlide.reveal?.length ?? 0} total={nextSlide.reveal?.length ?? 0} count={count} live={false} sourceLine={sourceLine} />
                    </span>
                  </button>
                ) : (
                  <p className="small mt-1">This is the last slide.</p>
                )}
              </div>
            </aside>
          ) : null}
        </div>

        {/* transport */}
        <div className={st.bar}>
          <div className={st.group}>
            <button type="button" className={`btn ${st.tbtn}`} onClick={prev} disabled={index === 0} aria-label="Previous slide" data-testid="prev">
              <Icon name="arrow-left" size={17} /> <span className="hidden sm:inline">Previous</span>
            </button>
            <p className={st.counter} aria-live="polite" data-testid="counter">{index + 1} / {count}</p>
            <button type="button" className={`btn btn-primary ${st.tbtn}`} onClick={next} disabled={index === count - 1} aria-label="Next slide" data-testid="next">
              <span className="hidden sm:inline">Next</span> <Icon name="arrow-right" size={17} />
            </button>
          </div>

          <div className={st.narr} role="group" aria-label="Narration" data-testid="narration" data-available={hasAudio}>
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
                if (continuous && index < mainCount - 1) goTo(index + 1, { keepPlaying: true });
              }}
            />
            {hasAudio ? (
              <>
                <button type="button" className={`btn btn-primary ${st.tbtn} min-w-[5.5rem]`} onClick={togglePlay} data-testid="play" aria-label={playing ? 'Pause narration' : 'Play narration'}>
                  <Icon name={playing ? 'pause' : 'play'} size={16} />
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button type="button" className={`btn ${st.tbtn}`} onClick={restart} data-testid="restart" aria-label="Restart narration"><Icon name="rotate-ccw" size={16} /></button>
                <label className={st.seek}>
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
                    data-testid="seek"
                    aria-valuetext={`${clock(time)} of ${clock(duration || entry?.duration_seconds || 0)}`}
                  />
                  <span className={st.time} data-testid="time">{clock(time)} / {clock(duration || entry?.duration_seconds || 0)}</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  <span className="sr-only sm:not-sr-only">Speed</span>
                  <select className={st.select} value={rate} onChange={(e) => setRate(Number(e.target.value))} data-testid="speed" aria-label="Narration speed">
                    {RATES.map((r) => <option key={r} value={r}>{r}&times;</option>)}
                  </select>
                </label>
                <button type="button" className={`btn ${st.tbtn}`} aria-pressed={muted} onClick={() => setMuted((v) => !v)} data-testid="mute" title="Mute (M)">{muted ? 'Muted' : 'Mute'}</button>
                <button type="button" className={`btn ${st.tbtn}`} aria-pressed={continuous} onClick={() => setContinuous((v) => !v)} data-testid="continuous" title="Play each slide's narration and advance automatically">Continuous play</button>
              </>
            ) : (
              <p className="py-1.5 text-sm text-soft" data-testid="no-audio" data-appendix={appendix ? 'true' : undefined}>
                {appendix
                  ? `Backup slide for questions: no narration. The narrated presentation is slides 1 to ${mainCount}.`
                  : `Narration not available${audioError ? ' (the audio file could not be loaded)' : ' for this slide'}. Captions and the transcript still work.`}
              </p>
            )}
          </div>

          <div className={st.group}>
            <button type="button" className={`btn ${st.tbtn}`} aria-pressed={captions} onClick={() => setCaptions((v) => !v)} data-testid="captions-toggle" title="Captions (C)">Captions</button>
            <button type="button" className={`btn ${st.tbtn}`} aria-pressed={transcript} onClick={() => setTranscript((v) => !v)} data-testid="transcript-toggle" title="Transcript (T)">Transcript</button>
            <button type="button" className={`btn ${st.tbtn}`} aria-pressed={presenter} onClick={() => setPresenter((v) => !v)} data-testid="presenter-toggle" title="Speaker notes and next slide (N)">Notes</button>
            <button type="button" className={`btn ${st.tbtn}`} aria-pressed={full} onClick={toggleFull} data-testid="fullscreen" title="Fullscreen (F)">
              <Icon name={full ? 'minimize' : 'maximize'} size={16} />
              {full ? 'Exit fullscreen' : 'Fullscreen'}
            </button>
          </div>
        </div>

        {/* plain-language terms introduced on this slide */}
        {slide.glossary?.length ? (
          <details className={`${st.panel} ${st.glossary}`} data-testid="glossary">
            <summary>New on this slide, in plain words: {slide.glossary.map((g) => g.term).join(', ')}</summary>
            <dl>
              {slide.glossary.map((g) => (
                <div key={g.term}>
                  <dt>{g.term}</dt>
                  <dd>{g.plain}</dd>
                </div>
              ))}
            </dl>
          </details>
        ) : null}

        {transcript ? (
          <section aria-label="Transcript" className={`${st.panel} ${st.transcript}`} data-testid="transcript">
            <h2 className={st.panelTitle}>Transcript, slide {index + 1}</h2>
            {entry?.cues.length ? (
              <p>
                {entry.cues.map((c, i) => (cue === c ? <mark key={i}>{c.text} </mark> : <span key={i}>{c.text} </span>))}
              </p>
            ) : (
              <p>{entry?.transcript || slide.narration || 'No transcript for this slide.'}</p>
            )}
          </section>
        ) : null}

        {/* chapters and thumbnails */}
        <div className={st.nav} hidden={full}>
          <nav aria-label="Chapters" className={st.chapters}>
            {chapters.map((c, i) => (
              <button key={c.name} type="button" className={st.chapter} aria-pressed={chapterNow === c.name} onClick={() => goTo(c.first)}>
                <b aria-hidden="true">{String(i + 1).padStart(2, '0')}</b>{c.name}
              </button>
            ))}
          </nav>
          <nav aria-label="Slides">
            <ol ref={strip} className={st.thumbs} data-testid="thumbs">
              {slides.map((s, i) => (
                <li key={s.id}>
                  <button type="button" onClick={() => goTo(i)} aria-current={i === index ? 'true' : undefined} className={st.thumbBtn}>
                    <Thumb>
                      <Slide slide={s} facts={facts} step={s.reveal?.length ?? 0} total={s.reveal?.length ?? 0} count={count} live={false} sourceLine={sourceLine} />
                    </Thumb>
                    <span className={st.thumbMeta}>
                      <span className="fig"><span className="sr-only">Slide </span>{i + 1}</span>
                      <span>{s.title}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>

        {!full ? (
          <div className={st.foot}>
            <div>
              <h2 className={st.panelTitle}>Downloads</h2>
              <div className="mt-2"><Downloads compact /></div>
            </div>
            <div>
              <h2 className={st.panelTitle}>Keyboard</h2>
              <p className="mt-2 text-sm text-soft">
                <kbd>&larr;</kbd> <kbd>&rarr;</kbd> or <kbd>PageUp</kbd> <kbd>PageDown</kbd> change slide, <kbd>Space</kbd> next, <kbd>Home</kbd> <kbd>End</kbd> first and last,{' '}
                <kbd>F</kbd> fullscreen, <kbd>P</kbd> play or pause, <kbd>C</kbd> captions, <kbd>T</kbd> transcript, <kbd>N</kbd> notes, <kbd>M</kbd> mute, <kbd>Esc</kbd> leave
                fullscreen. Swipe on a touch screen.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </MotionConfig>
  );
}

/** A thumbnail draws its slide only once it comes near the screen, so the miniatures cost nothing at load. */
function Thumb({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const near = useInView(ref, { once: true, margin: '0px 400px 200px 400px' });
  return (
    <span ref={ref} className={st.mini} aria-hidden="true" inert>
      {near ? children : null}
    </span>
  );
}

/** The last desk state the deck was in, so the canvas keeps its picture while it fades out. */
function useLastScene(key: SceneKey | undefined): SceneKey {
  const [last, setLast] = useState<SceneKey>(key ?? 'desk');
  if (key && key !== last) setLast(key);
  return key ?? last;
}
