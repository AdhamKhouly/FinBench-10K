import type { Metadata } from 'next';
import deckJson from '@/data/deck.json';
import narrationJson from '@/data/narration.json';
import narrationMeta from '@/data/narration_meta.json';
import { Player } from '@/components/presentation/Player';
import type { Deck, NarrationEntry } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Presentation',
  description: 'The FinBench-10K talk as HTML slides, with narration, captions, a transcript, speaker notes and keyboard control.',
  alternates: { canonical: '/presentation' },
};

export default function PresentationPage() {
  const deck = deckJson as unknown as Deck;
  const narration = narrationJson as unknown as NarrationEntry[];
  const meta = narrationMeta as Record<string, string | number>;
  const withAudio = narration.filter((n) => n.audio).length;
  return (
    <>
      <div className="wrap flex flex-wrap items-baseline gap-x-5 gap-y-1 pb-3 pt-5">
        <h1 className="text-[1.7rem]">Presentation</h1>
        <p className="text-sm text-soft">
          {deck.slides.length} slides{withAudio ? `, ${withAudio} with narration${meta.total_duration_readable ? ` (${meta.total_duration_readable})` : ''}` : ''}. Audio starts
          only when you press Play. {withAudio ? 'The voice is synthetic.' : 'Narration was not available when this site was built; slides, notes and transcript work without it.'}
        </p>
      </div>
      <Player deck={deck} narration={narration} />
    </>
  );
}
