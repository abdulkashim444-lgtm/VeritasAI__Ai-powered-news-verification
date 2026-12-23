# VeritasAI Labelled Evaluation — LIAR Benchmark

Date: 2026-12-23 · System under test: live production https://veritasai-alpha-teal.vercel.app (`POST /api/verify/text`)

## Headline result

**Macro-F1 0.603, accuracy 0.606 — but on only 52.3% coverage.** VeritasAI abstained (`UNVERIFIED`) on 95 of 199 valid claims (47.7%). When it commits to a verdict it beats the majority-class baseline (0.356) clearly; the bigger product finding is how often it refuses to commit on short, context-free political claims.

## Methodology

- **Dataset:** LIAR (Wang, 2017), official test split, downloaded from the original UCSB source. 1,267 parseable test rows (file has 1,283 lines; some claims contain embedded newlines). Raw data stored locally only, not committed anywhere. Citation: William Yang Wang, "'Liar, Liar Pants on Fire': A New Benchmark Dataset for Fake News Detection", ACL 2017.
- **Eval set:** stratified sample of 200 claims, seed 42, balanced across 3 mapped classes — false-ish 67 (pants-fire+false), mixed 67 (barely-true+half-true), true-ish 66 (mostly-true+true). See `eval_set.jsonl`.
- **No leakage:** only the claim text was sent to the API. Speaker, party, and speaker credit-history counts were kept out.
- **System:** the actual deployed product (Gemini-backed, `demo: false` on all 199 valid rows — zero demo-fallback rows). Requests paced at concurrency 3 (API rate limit is 30/min/IP); median latency 4.6s, mean 7.1s.
- **Errors:** 19 initial HTTP 502s; after a pause, retry recovered 18. Final: 199/200 valid, 1 persistent 502 (eval_id 108), excluded.
- **Verdict mapping:** TRUE→true-ish, PARTIALLY_TRUE+MISLEADING→mixed, FALSE→false-ish. UNVERIFIED = abstention: reported, excluded from macro-F1 denominator, coverage stated.

## Results (n=104 scored of 199 valid; coverage 52.3%)

| Class | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| false-ish | 0.647 | 0.595 | 0.620 | 37 |
| mixed | 0.519 | 0.730 | 0.607 | 37 |
| true-ish | 0.778 | 0.467 | 0.583 | 30 |

- **Macro-F1: 0.603** · Accuracy: 0.606 · Majority-class baseline: 0.356
- If abstentions count as wrong, accuracy over all 199 valid claims is 0.317 — reported here so the headline cannot be cherry-picked.
- Verdict distribution: UNVERIFIED 95, FALSE 34, PARTIALLY_TRUE 31, MISLEADING 21, TRUE 18.
- Abstentions by gold class: true-ish 36, mixed 30, false-ish 29 — roughly uniform; the system is not selectively abstaining on one class.

Confusion matrix (rows = gold, cols = predicted):

|  | false-ish | mixed | true-ish |
|---|---|---|---|
| **false-ish** | 22 | 13 | 2 |
| **mixed** | 8 | 27 | 2 |
| **true-ish** | 4 | 12 | 14 |

## Error analysis (41 wrong of 104 scored; 10+ read in full)

1. **Temporal drift — judged with today's facts, labelled with yesterday's.** LIAR claims are from ~2007–2016; PolitiFact labelled them at the time. Example: "We have 80,000 abortions in Texas every year" (gold: true) → FALSE at 90 confidence, because the system reasoned from post-2021 Texas law. Same pattern on the paired barely-true variant. This is partly a benchmark artifact, partly a real product issue: the system does not anchor "as of when".
2. **Missing attribution/context.** Many LIAR claims begin "Says X…" with the speaker stripped out (by design here, to avoid leakage). The system sometimes verifies the underlying quote as accurate (gold false → TRUE, conf 95, Obama "American exceptionalism") when PolitiFact's rating hinged on context/framing.
3. **Hedging into the middle.** 13 of 37 false-ish claims were called mixed (PARTIALLY_TRUE/MISLEADING) rather than FALSE — e.g. "Wisconsin was literally broke…" → PARTIALLY_TRUE. The system softens hyperbolic falsehoods instead of calling them false. This is the single largest error cell.
4. **True-ish under-called.** True-ish recall is the weakest (0.467): 12 of 30 true-ish claims landed in mixed. The system rarely says TRUE outright (only 18 times in 199).
5. **Overconfident errors.** Several wrong verdicts carry 90–95 confidence (e.g. gold true → FALSE at 90, twice). Confidence is not calibrated; do not present it as a probability.
6. **Opinion/characterization claims** ("Obama is a socialist", gold pants-fire → MISLEADING) get treated as framing rather than falsehood — defensible product behaviour, counted wrong here.

## Limitations

- LIAR claims are short political statements **without evidence context**; VeritasAI is designed for articles/URLs with evidence. This measures claim-only verdict quality, not the full product experience.
- Labels are PolitiFact's editorial judgements at time of statement; temporal drift (above) penalises a present-day system.
- n=200 sample (104 scored) — confidence intervals are wide (±~0.09 on accuracy). Treat as a first benchmark, not a precise measurement.
- One run, one day, live Gemini backend — results can shift with model/prompt changes. Re-run after any prompt change; that is the point of having the set.
- 1 claim (eval_id 108) persistently returned HTTP 502 and is excluded.

## Resume bullet draft (real numbers only)

> Built a labelled evaluation harness for VeritasAI: stratified 200-claim sample from the LIAR benchmark's official test split (PolitiFact labels, claim-text only, no speaker leakage), ran it against the live production API, and measured macro-F1 0.60 / accuracy 0.61 on committed verdicts vs 0.36 majority baseline — with 52% coverage, identifying abstention rate and middle-verdict hedging as the top failure modes through error analysis.

Use the coverage number whenever the F1 is quoted. Dropping it would be exactly the kind of over-claim removed from the repos today.

## Files

- `eval_set.jsonl` — 200 sampled claims with 6-class and mapped 3-class labels
- `results.jsonl` — raw per-claim API results (verdict, confidence, demo flag, latency, summary)
- `metrics.json` — computed metrics · `prepare_and_run.py`, `score.py` — reproducible scripts (seed 42)
- `data/` — raw LIAR download (local only, do not commit; see `data/README.md`)
