// One outcome, shown with an icon AND a plain label, never colour alone. The outcome codes come from the
// scoring system and are not renamed; only the visible label is plain English (OUTCOME_LABEL in lib/data).
import { Icon, type IconName } from '@/components/icons';
import { OUTCOME_LABEL } from '@/lib/data';

const LOOK: Record<string, { icon: IconName; tone: string }> = {
  CORRECT: { icon: 'circle-check', tone: 'text-good' },
  CORRECT_ABSTAIN: { icon: 'circle-check', tone: 'text-good' },
  PARTIAL: { icon: 'triangle-alert', tone: 'text-signal' },
  FALSE_ABSTAIN: { icon: 'circle-slash', tone: 'text-bad' },
  CONFIDENT_ERROR: { icon: 'x', tone: 'text-bad' },
  EXEC_FAIL: { icon: 'circle-slash', tone: 'text-muted' },
};

export function OutcomeBadge({ outcome, short = false, showCode = false, className = '' }: {
  outcome: string; short?: boolean; showCode?: boolean; className?: string;
}) {
  const look = LOOK[outcome] ?? { icon: 'hash' as IconName, tone: 'text-muted' };
  const label = OUTCOME_LABEL[outcome] ?? outcome;
  return (
    <span className={`inline-flex items-center gap-1.5 ${look.tone} ${className}`} data-outcome={outcome}>
      <Icon name={look.icon} size={16} aria-hidden="true" />
      <span className={short ? 'sr-only' : ''}>{label}</span>
      {showCode ? <span className="fig text-[0.72rem] text-muted">{outcome}</span> : null}
    </span>
  );
}
