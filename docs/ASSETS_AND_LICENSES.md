# Assets and licences

A register of third-party material and the licence of the project's own work. Detailed per-file credits are in
the files named in each row.

| Asset | Used in | Source | Licence or terms | Status |
|---|---|---|---|---|
| Costco Wholesale Corporation Form 10-K, fiscal 2026 (HTML, converted text, Company Facts JSON) | `frozen/`, model contexts, `data/` | SEC EDGAR, accession 0000909832-26-000093. URL in `frozen/MANIFEST.json` | Public document filed with the SEC and published on EDGAR. The content is the company's. Quoted here for research and teaching | Listed |
| NIKE, Inc. Form 10-K, fiscal 2026 (HTML, converted text, Company Facts JSON) | `frozen/`, model contexts, `data/` | SEC EDGAR, accession 0000320187-26-000088. URL in `frozen/MANIFEST.json` | As above | Listed |
| Project code, workflows, dataset, documentation | Whole repository | The team | MIT License, copyright 2026 FinBench-10K Contributors. See `LICENSE` at the repository root | Listed |
| Python packages: beautifulsoup4, lxml, pandas, jsonschema, openpyxl | `tools/`, `requirements.txt` | PyPI | Each under its own open-source licence. Not redistributed in this repository | Listed |
| n8n | Workflow execution | n8n | n8n's own licence. Not redistributed; only workflow exports are included | Listed |
| Google Vertex AI models (Gemini 3.8 Flash, Gemini 4 Argon, `text-embedding-005`) | Experiments | Google Cloud | Google Cloud terms of service. Model outputs are saved in `results/` | Listed |
| Course materials (handouts, workflow templates) | Not included | BA808 | Not redistributed. `workflows/templates/` is git-ignored | Listed |
| Fonts | Website, presentation | See `website/ASSETS.md` and `presentation/README.md` | Open font licences, as listed there | Listed |
| 3D models, images, icons | Website, presentation | See `website/ASSET_CREDITS.md` and `website/ASSETS.md` | As listed per file there | Listed |
| Audio: narration | Presentation, website | Kokoro TTS (`kokoro-onnx`), run locally; see `presentation/README.md` and `presentation/narration_manifest.json` | Synthetic text-to-speech voice, not a real person; model licence recorded in `narration_manifest.json` | Listed |
| JavaScript or CSS libraries used by the website | Website | See `website/package.json` and `website/ASSETS.md` | Each under its own open-source licence | Listed |

## Notes

- **Company names and trademarks.** "Costco" and "Nike" are used only to identify the filings analysed. The
  project is not affiliated with or endorsed by either company, the SEC or Google.
- **SEC data.** EDGAR filings are public. The MIT licence of this repository covers the team's own work; it
  does not change the status of the filings' content.

Third-party visual assets and copied component source added to the website on 6 December 2026 (a CC0 studio
HDRI from Poly Haven, Lucide icons, Simple Icons technology marks and adapted Magic UI components) are credited
row by row, with licences and the candidates that were rejected, in [`website/ASSET_CREDITS.md`](../website/ASSET_CREDITS.md).
