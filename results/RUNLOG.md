# Run log

A factual log of the benchmark runs, built from `results/final/attempt_history.csv` (259 rows, one per
attempt) and `results/raw/sheet_snapshot_2026-12-05/`. All times are UTC on 5 December 2026.

No operator notes were kept, so this log contains only what the saved rows show. It does not say who ran
what, or why a run was started at a given time.

Inputs for every planned run: commit `d4db9b4`, prompt `ANS_v2`, schema `SCH_v2`, settings
`tdefault-m8192-thMEDIUM`.

## By experiment

Attempts of planned runs only. The two excluded pilot rows are listed under "Pilot rows".

| Experiment | Model | Planned runs | Attempts | First attempt | Last attempt | OK | HTTP 401 | HTTP 429 | HTTP 503 | Completed runs | Unresolved runs |
|---|---|---:|---:|---|---|---:|---:|---:|---:|---:|---:|
| E0 | gemini-3.8-flash | 8 | 8 | 16:54:26 | 16:55:10 | 8 | 0 | 0 | 0 | 8 | 0 |
| E1 | gemini-3.8-flash | 24 | 34 | 16:28:40 | 17:19:49 | 24 | 10 | 0 | 0 | 24 | 0 |
| E2 | gemini-4-argon | 24 | 71 | 16:39:29 | 17:21:33 | 1 | 45 | 24 | 1 | 1 | 23 |
| E3 | gemini-3.8-flash | 24 | 72 | 17:05:48 | 17:26:56 | 24 | 48 | 0 | 0 | 24 | 0 |
| E4 | gemini-3.8-flash | 24 | 72 | 17:07:12 | 17:31:10 | 24 | 48 | 0 | 0 | 24 | 0 |
| **Total** | | **104** | **257** | 16:28:40 | 17:31:10 | **81** | **151** | **24** | **1** | **81** | **23** |

257 attempts of planned runs + 2 pilot rows = 259 rows.

Attempts per run: E0, 1 each. E1, 19 runs with 1 attempt and 5 runs with 3. E2, 23 runs with 3 attempts and
1 run with 2. E3 and E4, 3 attempts for every run.

## Sequence of events

| Time (UTC) | Event | Rows |
|---|---|---:|
| 14:53:37 | Pilot row, E1 / C01, written by the first pilot workflow. No run ID. Excluded | 1 |
| 16:04:50 | WF-A froze the retrieval contexts for the 8 questions (`created_at` in `retrieval_contexts.csv`) | |
| 16:08:43 | Pilot run, E1 / C01, settings `t0-m4096`, status OK. Excluded | 1 |
| 16:28:40 to 16:29:04 | E1 / C01, repeats 1 to 3: OK | 3 |
| 16:39:29 | E2 / C01, repeat 1: HTTP 429 RESOURCE_EXHAUSTED | 1 |
| 16:43:09 | E2 / C01, repeat 1: OK. The only Argon answer | 1 |
| 16:54:26 to 16:55:10 | E0, all 8 questions: OK | 8 |
| 16:55:17 to 17:03:02 | E1, 16 more runs: OK | 16 |
| 17:04:07 to 17:16:05 | HTTP 401 UNAUTHENTICATED on every attempt: 10 on E1, 45 on E2, 48 on E3, 48 on E4. Each affected run failed twice in this period | 151 |
| 17:12:59 | E2 / C03, repeat 3: HTTP 503 (in place of one of its two early failures) | 1 |
| 17:18:55 to 17:19:49 | E1, remaining 5 runs: OK on the third attempt | 5 |
| 17:20:07 to 17:21:33 | E2, remaining 23 runs: HTTP 429 RESOURCE_EXHAUSTED on the third attempt. No further E2 request was sent | 23 |
| 17:21:37 to 17:26:56 | E3, all 24 runs: OK on the third attempt | 24 |
| 17:27:13 to 17:31:10 | E4, all 24 runs: OK on the third attempt | 24 |
| about 18:14 | Spreadsheet exported to `results/raw/sheet_snapshot_2026-12-05/` | |

The 401 errors started at 17:04:07 and the first success after them was at 17:18:55. The error text is
"Request had invalid authentication credentials", which is what an expired access token returns. Successful
calls resumed after the token was replaced.

## Failures

| Error | Attempts | Experiments | Outcome |
|---|---:|---|---|
| HTTP 401 UNAUTHENTICATED | 151 | E1 (10), E2 (45), E3 (48), E4 (48) | Flash runs all succeeded on a later attempt. Argon runs then met HTTP 429 |
| HTTP 429 RESOURCE_EXHAUSTED | 24 | E2 only | 1 was followed by a success (C01, repeat 1). 23 are the final attempt of runs that never completed |
| HTTP 503 | 1 | E2 (C03, repeat 3) | The run then ended on HTTP 429 |

E2 unresolved runs: all 23 ended on HTTP 429 after two earlier failed attempts each (HTTP 401, with one
HTTP 503). They are C02, C03, C04, N01, N02, N03 and X01 for repeat 1, and all eight questions for repeats 2
and 3. No other model or provider was substituted and no capacity was purchased.

## Pilot rows (excluded from the results)

| Sheet row | Time | Experiment / question | Run ID | Settings | Disposition |
|---:|---|---|---|---|---|
| 2 | 14:53:37 | E1 / C01 | none | not recorded | `excluded_legacy_no_run_id` |
| 3 | 16:08:43 | E1 / C01, repeat 1 | `E1\|gemini-3.8-flash\|C01\|r1\|ANS_v2\|SCH_v2\|t0-m4096\|d4db9b4` | `t0-m4096` | `excluded_pilot_settings` |

## Scoring runs

- WF-C made 18 judge calls (N01 and X01 in E1, E3 and E4). The times of the judge calls are not recorded in
  the saved data; each judge record has its latency and token counts.
- The final results in `results/final/` were built locally from the snapshot by
  `tools/build_final_results.py`, with 0 model calls and 0 judge calls (`verification.json`).

## Longest and shortest calls

| | Run | Latency |
|---|---|---:|
| Slowest completed call | E1 / C03, repeat 2 | 196.9 s |
| Slowest E3 call | E3 / N02, repeat 2 | 38.1 s |
| Fastest completed call | an E0 call | 1.9 s |

## How to regenerate the counts

```bash
python3 - <<'EOF'
import csv, collections
rows = list(csv.DictReader(open('results/final/attempt_history.csv')))
for e in ['E0', 'E1', 'E2', 'E3', 'E4']:
    r = [x for x in rows if x['experiment_id'] == e and not x['disposition'].startswith('excluded')]
    t = sorted(x['timestamp'] for x in r)
    print(e, len(r), t[0], t[-1], dict(collections.Counter(x['http_code'] or x['status'] for x in r)))
EOF
```
