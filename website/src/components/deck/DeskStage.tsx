'use client';

import dynamic from 'next/dynamic';
import { Component, type ReactNode } from 'react';
import type { SceneFacts, SceneKey } from './DeskScene';

const DeskScene = dynamic(() => import('./DeskScene'), { ssr: false, loading: () => null });

/** If WebGL fails after all (lost context, driver refusal), the slides keep their own pictures. */
class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The one canvas behind the slides. It is mounted once (by the player, lazily) and never re-created on a
 *  slide change: slides only change `sceneKey` and `step`, and the scene eases to the new state. */
export function DeskStage({ facts, sceneKey, step, total, running, onReady, onFail }: {
  facts: SceneFacts;
  sceneKey: SceneKey;
  step: number;
  total: number;
  /** Draw frames (false a moment after the deck leaves the desk, and while the player is off screen). */
  running: boolean;
  onReady: () => void;
  onFail: () => void;
}) {
  return (
    <Guard onFail={onFail}>
      <DeskScene facts={facts} sceneKey={sceneKey} step={step} total={total} active={running} onReady={onReady} />
    </Guard>
  );
}
