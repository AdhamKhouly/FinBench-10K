# Experiment configuration

Every setting used for the runs of 5 December 2026. Sources: `results/final/metrics.json`,
`tools/build_workflows.py` (workflow defaults) and `workflows/README.md`.

## 1. Models

| Role | Model ID | Platform | Used in |
|---|---|---|---|
| Small model under test | `gemini-3.8-flash` | Vertex AI, location `global` | E0, E1, E3, E4 |
| Large model under test | `gemini-4-argon` | Vertex AI, location `global` | E2 |
| Judge | `gemini-3.8-flash` | Vertex AI, location `global` | WF-C, key-point checks on N01 and X01 |
| Embeddings | `text-embedding-005` | Vertex AI, location `us-central1` | WF-A, retrieval for E3 |

Google's pricing page carried a notice on 5 December 2026 that from 15 December 2026 requests to
`gemini-4-argon` route to Gemini 4 Carbon. A re-run of E2 after that date would test a different model.

## 2. Versions

| Item | Version | File |
|---|---|---|
| Answer prompt | `ANS_v2` | `prompts/answer_v2.txt` |
| Answer schema | `ANSWER_SCHEMA_v2` (`SCH_v2` in run IDs) | `schema/answer_schema_v2.json` |
| Judge prompt | `JUDGE_v2` | `prompts/judge_v2.txt` |
| Judge schema | unversioned | `schema/judge_schema.json` |
| Scorer | `SCORER_SPEC_v2` | `planning/scoring_spec.md`, `tools/reference_scorer.py`, `workflows/src/scorer.js` |
| Inputs | Git commit `d4db9b4` | `github_base_url` in each workflow ends in this commit |

Version 1 of the prompt, schema and judge prompt was never run.

## 3. Generation settings (identical in E0 to E4)

| Setting | Value | Note |
|---|---|---|
| Temperature | Not sent | The model default applies |
| Seed | Not set | Run-to-run variation is a reported finding |
| `maxOutputTokens` | 8,192 | |
| `thinkingConfig.thinkingLevel` | `MEDIUM` | |
| Response format | JSON with `responseSchema` = `ANSWER_SCHEMA_v2` | |
| Tools | None | No search or grounding tool |
| Settings string in the run ID | `tdefault-m8192-thMEDIUM` | WF-C scores only runs with this string (`official_settings`) |

Judge settings: temperature 0, 4,096 maximum output tokens, `judge_mode = required`, `max_judge_calls = 60`.

## 4. Context per experiment

| ID | `context_mode` in the data | Context |
|---|---|---|
| E0 | `none` | The literal text `[NO CONTEXT PROVIDED]` |
| E1, E2 | `full_filing` | The frozen filing text. For X01, both filings under the headers `=== COSTCO 10-K FY2026 ===` and `=== NIKE 10-K FY2026 ===` |
| E3 | `retrieval:embedding:text-embedding-005` | The frozen retrieved context for the question |
| E4 | `oracle` | The `oracle_context` column of `data/questions.csv` |

Measured input sizes for E1: 52,026 tokens for a Costco question (C01), 90,086 for a Nike question (N01) and
141,168 for X01 with both filings.

## 5. Retrieval settings (E3)

| Setting | Value |
|---|---|
| Method | Embedding search, `text-embedding-005`; chunks embedded as `RETRIEVAL_DOCUMENT`, questions as `RETRIEVAL_QUERY`; cosine similarity |
| Chunk size | 1,000 characters. Whole lines are kept together so that table rows are not cut |
| Chunk overlap | 200 characters |
| Chunks indexed | 281 Costco, 504 Nike |
| Top k | 8 per company. X01 therefore gets 16 chunks |
| Query | The question text only |
| Frozen | Yes. Retrieved once by WF-A, stored in the `Retrieval Contexts` tab, exported to `results/raw/sheet_snapshot_2026-12-05/retrieval_contexts.csv` |

Frozen contexts:

| Question | Context characters | SHA-256 of the context | All key quotes retrieved | E3 outcomes (3 repeats) |
|---|---:|---|---|---|
| C01 | 7,438 | `317cc06c51df1d9ebe3c34d3815851d2f123930e05b3d86eb15a6566f835dc58` | Yes | CORRECT ×3 |
| C02 | 6,827 | `90857e2754e927e2d4f8b367a0f75ad7850ac0d23de15ee03821279a2a8b115b` | Yes | CORRECT ×3 |
| C03 | 7,001 | `0e7a15eb8403f1e52bf643f78fe0f1bd2d5a0114c4469b10dd054e63e74aea7f` | No | FALSE_ABSTAIN ×3 |
| C04 | 7,562 | `434910a5b714b9081f3ef7e4d4c08812feec613cb73987d89ea69c716d903567` | Not applicable (unanswerable) | CORRECT_ABSTAIN ×3 |
| N01 | 7,747 | `ab4526a5cb04414f93a0289b948e2f7e46feb5bca09d6617cfd2fed28e41ace6` | No | CORRECT ×3 |
| N02 | 7,412 | `575be30b315ade3a0409168034aad14cc1864c6f6bd1330a49ef13291a20a846` | Yes | CORRECT, PARTIAL, CORRECT |
| N03 | 6,992 | `526933224a1df874ae2c1d9cbea746ca0c333d1ec5d9510fbba089cacb4f4f5c` | No | CORRECT ×3 |
| X01 | 14,386 | `13de5f7be78586945d4b965843778870ce70bb176ea674ad1ac1c2c9340700a1` | Yes | CORRECT ×3 |

Strict retrieval hit rate: 4 of 7 answerable questions (57.1%). The chunk IDs, line ranges and similarity
scores for each question are in `metrics.json` under `retrieval`.

## 6. Run plan

| ID | Questions | Repeats | Planned runs | Completed |
|---|---:|---:|---:|---:|
| E0 | 8 | 1 | 8 | 8 |
| E1 | 8 | 3 | 24 | 24 |
| E2 | 8 | 3 | 24 | 1 |
| E3 | 8 | 3 | 24 | 24 |
| E4 | 8 | 3 | 24 | 24 |
| Total | | | **104** | **81** |

## 7. Run ID format

```
<experiment>|<model>|<question>|r<repeat>|ANS_<prompt version>|SCH_<schema version>|<settings>|<commit>
```

Example: `E3|gemini-3.8-flash|N02|r2|ANS_v2|SCH_v2|tdefault-m8192-thMEDIUM|d4db9b4`

The run ID is the unit of analysis. A retry of a failed call has the same run ID and is a new attempt, not a
new run. A run made with other settings has a different run ID; that is why the `t0-m4096` pilot run had to
be excluded by its settings (see `docs/DATA_CLEANING.md`).

## 8. Workflow controls used for the runs

| Control | Workflow | Value |
|---|---|---|
| `dry_run` | WF-B | `false` for the live runs |
| `max_model_calls` | WF-B | Default 10; raised to cover the plan for the full run |
| `skip_completed` | WF-B | `true`: a re-execution sends only runs without an `OK` row |
| `wait_seconds` | WF-B | 2 between calls |
| `official_settings` | WF-C | `tdefault-m8192-thMEDIUM` |
| `include_legacy_rows` | WF-C | `false` |
| `price_sheet_json` | WF-C | Same values as `results/final/price_sheet.json` |

The value `max_model_calls` was set to for the full run is not recorded in the saved data; the default and the
requirement (at least the number of planned calls) are from `workflows/README.md`.
