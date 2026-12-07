import type { Metadata } from 'next';
import deckJson from '@/data/deck.json';
import narrationJson from '@/data/narration.json';
import narrationMeta from '@/data/narration_meta.json';
import { deckFacts } from '@/components/deck/facts';
import { Player } from '@/components/presentation/Player';
import type { Deck, NarrationEntry } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Presentation',
  description: 'Our FinBench-10K presentation as an interactive slide deck, with narration, captions, a full transcript, speaker notes and keyboard controls.',
  alternates: { canonical: '/presentation' },
};

export default function PresentationPage() {
  const deck = deckJson as unknown as Deck;
  const narration = narrationJson as unknown as NarrationEntry[];
  const meta = narrationMeta as Record<string, string | number>;
  const withAudio = narration.filter((n) => n.audio).length;
  const mainCount = deck.slides.filter((s) => !s.appendix).length;
  const backup = deck.slides.length - mainCount;
  return (
    <>
      <div className="wrap flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 pb-4 pt-6">
        <h1 className="font-display text-[clamp(1.6rem,2.4vw,2.2rem)] leading-none tracking-[-0.01em]">Presentation</h1>
        <p className="max-w-[46rem] text-sm text-soft">
          {mainCount} slides
          {withAudio ? `, narrated${meta.total_duration_readable ? ` (${meta.total_duration_readable})` : ''} by a synthetic voice` : ''}, then {backup} backup slides for questions, without narration. Sound starts only when you press
          Play. {withAudio ? 'Every slide also reads without sound: captions, a transcript and speaker notes are one key away.' : 'Narration was not available when this site was built; slides, notes and transcript work without it.'}
        </p>
      </div>
      <Player deck={deck} narration={narration} facts={deckFacts()} />
    </>
  );
}
