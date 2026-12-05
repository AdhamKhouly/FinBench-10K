import runsJson from '@/data/canonical_runs.json';
import type { ExpId, Run } from './types';

/** The 104 canonical runs. Imported only by the pages that list individual runs. */
export const runs = runsJson as unknown as Run[];

export function findRun(exp: ExpId, qid: string, repeat: number): Run | undefined {
  return runs.find((r) => r.experiment_id === exp && r.qid === qid && r.run_number === repeat);
}
