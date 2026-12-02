# FinBench-10K

Benchmarking large language model accuracy, reliability,
latency, and cost in financial analysis of SEC 10-K filings.

## Overview

FinBench-10K evaluates the ability of large language models
to extract, interpret, and calculate financial information
from corporate annual reports.

## Dataset

- Costco FY2026 10-K
- Nike FY2026 10-K
- 26 planned financial benchmark questions

## Experimental Design

| Configuration | Model | Context |
|---|---|---|
| E0 | Flash | No context |
| E1 | Flash | Full filing |
| E2 | Larger model | Full filing |
| E3 | Flash | RAG |
| E4 | Flash | Human-selected evidence |

## Technology Stack

- n8n
- Google Cloud Vertex AI
- Gemini
- Python
- SEC EDGAR

## Team

- Adham Elkhouly
- Ashwin Pillanda Ravindra
- Sanjay Kumar
- Xiaoquan Dai

Developed for BA808 - Generative AI for Business Analytics,
Boston University Questrom School of Business.

## Status

Under active development.
