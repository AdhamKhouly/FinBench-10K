import type { ReactNode } from 'react';
import { Chip, Label } from '@/components/ds';
import { FilingPage, type FilingLine } from '@/components/filing/FilingPage';

export interface CaseFile {
  qid: string;
  /** The tab on the folder, in a few words. */
  tab: string;
  title: string;
  question: string;
  score: string;
  verdict: string;
  /** What the reader should take from it, one or two sentences. */
  body: ReactNode;
  exhibit: ReactNode;
  links: { href: string; label: string }[];
}

/** A case file: a manila folder tab, a paper sheet, the exhibit pinned to it. */
function File({ c, offset }: { c: CaseFile; offset: boolean }) {
  return (
    <article className={`relative ${offset ? 'lg:mt-28' : ''}`} aria-labelledby={`case-${c.qid}`} data-case={c.qid}>
      <div className="relative ml-4 inline-flex items-baseline gap-3 rounded-t-[2px] bg-[#c9b48a] px-4 pb-2 pt-2.5 text-paper-ink">
        <span className="fig text-sm font-medium">{c.qid}</span>
        <span className="text-[0.8rem]">{c.tab}</span>
      </div>
      <div className="sheet relative p-5 sm:p-7">
        <h3 id={`case-${c.qid}`} className="display-s text-paper-ink">{c.title}</h3>
        <p className="mt-2 text-[0.9rem] text-paper-ink/75">{c.question}</p>
        <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-y border-paper-ink/15 py-2.5">
          <span className={`fig text-[1.35rem] ${c.score.startsWith('0 ') ? 'text-[#b03a22]' : 'text-paper-ink'}`}>{c.score}</span>
          <span className="text-[0.85rem] text-paper-ink/80">{c.verdict}</span>
        </p>
        <div className="mt-5 text-[0.95rem] leading-relaxed text-paper-ink/85">{c.body}</div>
        <div className="mt-6">{c.exhibit}</div>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[0.9rem] text-paper-ink">
          {c.links.map((l) => (
            <a key={l.href} href={l.href} className="go text-paper-ink">{l.label}</a>
          ))}
        </p>
      </div>
    </article>
  );
}

export function CaseFiles({ files }: { files: CaseFile[] }) {
  return (
    <section aria-labelledby="cases-h" id="misses" className="night section-pad relative overflow-hidden">
      <div className="wrap">
        <div className="grid-12 gap-y-6">
          <div className="lg:col-span-7">
            <Label n="07">Two case files</Label>
            <h2 id="cases-h" className="display-l mt-5">Where retrieval lost points. Never by guessing.</h2>
          </div>
          <p className="lede lg:col-span-4 lg:col-start-9 lg:self-end">
            All four retrieval misses trace to two questions, for two different reasons.
          </p>
        </div>
        <div className="mt-16 grid gap-x-12 gap-y-16 lg:grid-cols-2">
          {files.map((c, i) => <File key={c.qid} c={c} offset={i === 1} />)}
        </div>
        <p className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-1"><Chip kind="measured" /><span className="small">Recorded runs from 5 December 2026. Filing text from the frozen copies.</span></p>
      </div>
    </section>
  );
}

/** The exhibit for C03: the segment rows that retrieval never returned, set as the filing page. */
export function MissedRows({ lines, total, missed }: { lines: FilingLine[]; total: number; missed: number }) {
  return <FilingPage title="Costco 10-K, Note 11 Segment Reporting" lines={lines} totalLines={total} marks={{ [missed]: 'wrong' }} highlightEvidence={false} className="shadow-none ring-1 ring-paper-ink/10" />;
}
