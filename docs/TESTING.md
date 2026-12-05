# Testing and validation

This page lists the tests and checks that were actually run, with their results, and separates two things
that are easy to confuse:

- **Local simulation.** The workflow code is executed on a laptop by `tests/n8n_sim.js` with every outside
  system replaced by a fake. This checks the logic. **It is not n8n** and proves nothing about the live
  services.
- **Live-system verification.** What was observed on the real n8n instance, Vertex AI and Google Sheets on
  5 December 2026.

## 1. Local tests (no network, no cost)

Run on 5 December 2026 with Python 3.13.9 and Node.js v26.14.0.

| Command | Result | What it covers |
|---|---|---|
| `python3 tests/test_workflows.py` | **301 of 301 checks passed** | See section 2 |
| `python3 tests/test_check_dataset.py` | **43 of 43** deliberately broken copies of the dataset rejected | That the dataset validator catches each kind of breakage |
| `python3 tools/check_dataset.py` | **PASSED**: 18 checks, 2 warnings, 0 errors | The dataset against the frozen filings: manifest hashes, schemas, prompts, evidence quotes verbatim, formulas, XBRL cross-checks, oracle contexts, weights, reference-scorer cases |
| `python3 tools/reference_scorer.py --test` | **55 of 55** scorer cases passed | The Python reference scorer against hand-written expected results |
| `python3 tools/build_final_results.py` | Completed; all checks in `verification.json` true | See section 3 |
| `python3 tools/verify_scores.py <benchmark_results.csv> <scored_results.csv>` | Reference scorer agrees on **104 of 104** scored runs | Python re-scoring of the exported rows |
| `shasum -a 256 -c SHA256SUMS` in the snapshot folder | 6 of 6 files OK | The snapshot files match their recorded checksums |

The two warnings from `check_dataset.py` are known: the SHA-256 of each filing's HTML differs from the value
recorded on 16 November (each file is 8 bytes longer). The cause is not established; see
`planning/data_validation.md` section 8. The text files used in the experiments match their manifest hashes.

## 2. What `tests/test_workflows.py` checks

It runs the exported workflow JSON in `tests/n8n_sim.js`. Model answers are scripted from
`tests/scorer_cases.json`.

| Area | Checks |
|---|---|
| Exports | The JSON files are current with `workflows/src/`, structurally sound, and free of secrets and pinned data |
| WF-B requests | Same request as the working pilot for E1 / C01; the right context for every experiment; no answer-key content in any prompt |
| WF-B failures | Failed requests are recorded; a re-execution retries only failures; the run stops before spending when the plan exceeds `max_model_calls` |
| WF-B plan | Exactly the planned calls, each with a distinct run ID; the loop refuses an item that is not the next in the plan |
| WF-C scorer | Same result as `tools/reference_scorer.py` on all 55 scorer cases and on 600 randomly mutated answers |
| WF-C judge | Judge results are reused on a re-run |
| WF-C summary | Summary numbers match an independent recomputation |
| WF-C row selection | Pilot rows and rows with other settings are ignored; one row per run ID |
| WF-A | Frozen inputs verified against the manifest; retrieval contexts frozen |

**What the fakes are.** GitHub is replaced by the local working tree. Vertex AI `generateContent` returns
scripted answers. The embedding endpoint returns a deterministic bag-of-words vector. Google Sheets is an
in-memory grid with 26 columns per tab. The simulator implements only the n8n behaviours the workflows rely
on (execute once, always output data, continue on error, Loop Over Items, expressions).

**What this cannot show.** That n8n executes the nodes the same way; that the credentials, endpoints, quotas
or request formats are accepted by the real services; that the real embedding model retrieves the same
chunks; anything about model quality.

## 3. Validation of the final results

`tools/build_final_results.py` runs the real WF-C code (in the simulator) on the saved spreadsheet rows and
then recomputes the metrics independently in Python. Recorded in `results/final/verification.json`:

| Check | Result |
|---|---|
| Planned runs | 104 |
| Canonical runs, unique run IDs | 104 |
| Per-experiment counts as planned | 8, 24, 24, 24, 24 |
| Pilot rows excluded, none in the canonical set | 2 excluded (1 with no run ID, 1 with `t0-m4096` settings) |
| Every successful attempt of a planned run is canonical | True |
| Failure history rows kept | 176 |
| History rows equal sheet rows | 259 |
| Reference scorer agrees on all canonical runs | 104 of 104 |
| WF-C summary cells matching the Python recomputation | 1,500 |
| Model calls made during the build | 0 |
| Judge calls made during the build | 0 |

The build was also run in a separate copy of the repository on 5 December 2026. Its output was identical to
`results/final/` except for the `generated` timestamp in `finbench_report.md`.

Limits of this validation: both scorers and both metric computations were written in the same AI-assisted
process. Their agreement shows consistency with the specification, not that the specification is right. No
human has hand-scored any run (`labels/scorer_audit_sheet.csv` is prepared and empty).

## 4. Live-system verification

What the saved data shows about the real system on 5 December 2026:

| Observation | Evidence |
|---|---|
| WF-B ran against Vertex AI and wrote one row per attempt to Google Sheets | 259 rows in `results/raw/sheet_snapshot_2026-12-05/benchmark_results.csv` |
| 81 calls returned a parsed, schema-valid answer | `results/final/canonical_runs.csv`, `exec_status = OK`, schema compliance 100% |
| Failed calls were recorded, not dropped | 176 failure rows with their HTTP error text |
| Retry of failures only worked on the live system | After the token refresh, runs that had failed with HTTP 401 completed; no run ID has two successful attempts |
| WF-A retrieved and froze contexts using the real embedding model | 8 rows in `retrieval_contexts.csv` with method, settings and SHA-256 |
| WF-C called the real judge 18 times | Judge records (model, tokens, latency, reasoning) in `canonical_runs.json` |
| Vertex AI accepted `responseSchema` v2 and `thinkingLevel = MEDIUM` for Flash, and for Argon on the one call that completed | The completed rows |

Not verified on the live system:

- The WF-C corrections of 5 December (official settings filter, completed-runs metrics, `no_evidence` tag)
  were applied to the saved rows through the local build. This page has no record of the corrected WF-C
  being re-executed in n8n afterwards.
- The sanitized public workflow files have not been imported into a fresh n8n workspace by a second person.
- E2 at full scale: 23 of 24 Argon runs got no response.
- The cost guard and dry-run behaviour are verified in the simulator; there is no saved record of them from
  the live instance.

## 5. Checks done by hand or by script for the documentation

| Check | Result | Where |
|---|---|---|
| Answer-key audit against frozen text, SEC HTML and XBRL (AI-assisted) | No discrepancy in 8 rows | `docs/ANSWER_KEY_AUDIT.md` |
| Hedging-word search over the 81 completed answers | No hedged wrong answer; no confident error | `docs/EVALUATION.md` section 6 |
| Secret scan of the snapshot CSVs, `results/final/` and `labels/` for token and key patterns | No match | `results/raw/README.md` |
| `tools/make_label_sheets.py` run twice | Byte-identical output; all human columns empty | `labels/` |
| `labels/agreement.py` on the empty sheets | Refuses to report, exit code 2 | `labels/` |

## 6. Website and presentation QA

Recorded in detail in `website/QA.md`, `presentation/QA.md` and `presentation/AUDIO_REVIEW.md`. In summary:

- **Website, production (https://finbench-10k.vercel.app):** 150 Playwright tests on Chromium, Firefox, WebKit
  and two emulated phones, 142 passed and 8 skipped by design; Lighthouse 97 to 100 on every category for three
  pages, mobile and desktop. Real devices, screen readers and GPU frame rate were not tested.
- **Deck:** all 18 slides rendered and inspected; PowerPoint 16 opened the file, listed 18 slides, 18 sound
  objects and the transitions, ran the slide show, and reported each clip as playing when started by script.
  Whether the sound is audible, and whether a mouse click on the speaker icon starts it, was not checked by a person.
- **Narration:** 11 min 16 s in 18 clips. Loudness, pauses and pace were measured, and a local speech-to-text
  pass gave a word error rate of about 1%. Nobody has listened to it; naturalness and the pronunciation of the
  team's names need a human ear (`presentation/audio/review_sample.mp3`).
