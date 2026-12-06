# Assets and licences

A register of third-party material and the licence of the project's own work. Rows marked **to be listed**
are placeholders: their content must be copied from the file named in the row, not guessed.

| Asset | Used in | Source | Licence or terms | Status |
|---|---|---|---|---|
| Costco Wholesale Corporation Form 10-K, fiscal 2026 (HTML, converted text, Company Facts JSON) | `frozen/`, model contexts, `data/` | SEC EDGAR, accession 0000909832-26-000093. URL in `frozen/MANIFEST.json` | Public document filed with the SEC and published on EDGAR. The content is the company's. Quoted here for research and teaching | Listed |
| NIKE, Inc. Form 10-K, fiscal 2026 (HTML, converted text, Company Facts JSON) | `frozen/`, model contexts, `data/` | SEC EDGAR, accession 0000320187-26-000088. URL in `frozen/MANIFEST.json` | As above | Listed |
| Project code, workflows, dataset, documentation | Whole repository | The team | MIT License, copyright 2026 FinBench-10K Contributors. See `LICENSE` at the repository root | Listed |
| Python packages: beautifulsoup4, lxml, pandas, jsonschema, openpyxl | `tools/`, `requirements.txt` | PyPI | Each under its own open-source licence. Not redistributed in this repository | Listed; licences not individually checked |
| n8n | Workflow execution | n8n | n8n's own licence. Not redistributed; only workflow exports are included | Listed; not checked |
| Google Vertex AI models (Gemini 3.8 Flash, Gemini 4 Argon, `text-embedding-005`) | Experiments | Google Cloud | Google Cloud terms of service. Model outputs are saved in `results/` | Listed; terms not reviewed |
| Course materials (announcement, workflow templates) | Not included | BA808 | Not redistributed. `workflows/templates/` is git-ignored | Listed |
| Fonts | Website, presentation | **To be listed** from `website/ASSETS.md` and `presentation/README.md` | To be listed | Placeholder |
| 3D models, images, icons | Website, presentation | **To be listed** from `website/ASSETS.md` and `presentation/README.md` | To be listed | Placeholder |
| Audio: narration and any music or sound | Presentation, website | **To be listed** from `presentation/README.md` and `website/ASSETS.md` | To be listed. The narration is a synthetic text-to-speech voice, not a real person; record the service and its usage terms | Placeholder |
| JavaScript or CSS libraries used by the website | Website | **To be listed** from `website/ASSETS.md` | To be listed | Placeholder |

## Notes

- **Company names and trademarks.** "Costco" and "Nike" are used only to identify the filings analysed. The
  project is not affiliated with or endorsed by either company, the SEC or Google.
- **SEC data.** EDGAR filings are public. The MIT licence of this repository covers the team's own work; it
  does not change the status of the filings' content.
- **Before submission.** Replace every placeholder row with one row per asset: name, where it is used,
  source URL, licence, and whether attribution is required. If `website/ASSETS.md` or `presentation/README.md`
  does not list an asset that is in use, add it there first.

Third-party visual assets and copied component source added to the website on 6 December 2026 (a CC0 studio
HDRI from Poly Haven, Lucide icons, Simple Icons technology marks and adapted Magic UI components) are credited
row by row, with licences and the candidates that were rejected, in [`website/ASSET_CREDITS.md`](../website/ASSET_CREDITS.md).
