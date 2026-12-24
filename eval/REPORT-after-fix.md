# VeritasAI after-fix re-measurement — before/after report

Date: 2026-12-24. Commit `d5f5703` pushed to GitHub main and auto-deployed
to Vercel production (deployment `dpl_AAENq5ZtQ9TMHn3h2gU1YH8dDpKX`, READY,
https://veritasai-alpha-teal.vercel.app). Changes: UNVERIFIED/coverage
prompt fix, same-question answer cache, homepage demo-section removal.
Backend tests 13/13 pass, frontend build pass, secret scan clean.
Live checks: homepage 200 with no "DEMO ANALYSIS" section (bundle contains
"Five verdicts, no guesswork" and "Cached result" chip), `/api/health`
ok with Gemini configured, demo_mode false.

## Method

Same protocol as the original eval: LIAR official test split, claim text
only (no speaker/party/history), live production API, paced under the
30/min rate limit, verdict mapping TRUE→true-ish,
PARTIALLY_TRUE+MISLEADING→mixed, FALSE→false-ish, UNVERIFIED = abstention
(excluded from macro-F1/accuracy denominators, coverage reported).
All requests sent `force_refresh: true` so the new answer cache could not
replay stored answers (0 cached rows in both runs, verified).
Demo-fallback rows: 0 in both runs. Errors: 0 in both runs.

- **200 set**: the exact original stratified sample (`eval_set.jsonl`).
- **Holdout**: fresh 150 claims (`holdout_set.jsonl`, 50/50/50, seed 7),
  disjoint from the 200 — the prompt fix was designed from the 200 set's
  failures, so holdout tests generalization.

## Results — 200 set, before vs after

| Metric | Before | After |
|---|---|---|
| Valid / scored | 199 / 104 | 200 / 145 |
| Abstentions (UNVERIFIED) | 95 | 55 |
| **Coverage** | **52.3%** | **72.5%** |
| Macro-F1 (committed verdicts) | 0.603 | 0.451 |
| Accuracy (committed verdicts) | 0.606 | 0.448 |
| Accuracy counting abstentions as wrong | 0.317 | 0.325 |

Per-class F1 after: false-ish 0.472 (P .424/R .532), mixed 0.380
(P .365/R .396), true-ish 0.500 (P .618/R .420).
Confusion after (gold→pred false/mixed/true): false-ish [25,18,4],
mixed [20,19,9], true-ish [14,15,21].
Verdict distribution after: FALSE 59, TRUE 34, PARTIALLY_TRUE 34,
MISLEADING 18, UNVERIFIED 55 (before: 34/18/31/21/95).
Abstentions by gold class after: false-ish 20, mixed 19, true-ish 16.

## Results — 150 holdout (after only, no before baseline)

- Valid/scored: 150/104, abstentions 46, **coverage 69.3%**
- **Macro-F1 0.510**, accuracy on committed verdicts 0.519,
  accuracy counting abstentions as wrong 0.360
- Per-class F1: false-ish 0.610 (P .521/R .735), mixed 0.471
  (P .500/R .444), true-ish 0.448 (P .542/R .382)
- Confusion: false-ish [25,7,2], mixed [11,16,9], true-ish [12,9,13]
- Majority-class accuracy baseline: 0.333

## Honest reading — a trade-off, not a pure win

The fix did what it targeted: coverage rose 52.3% → 72.5% on the same
claims (abstentions 95 → 55), and holdout coverage (69.3%) shows this
generalizes rather than overfitting the 200 set. TRUE verdicts nearly
doubled (18 → 34).

But committing more often on hard, context-free claims cost precision:
macro-F1 on committed verdicts fell 0.603 → 0.451 and committed accuracy
0.606 → 0.448. Counting abstentions as wrong — the user-facing number —
accuracy barely moved (0.317 → 0.325 on the 200 set; 0.360 on holdout).
So the system now answers more and is right about as often overall;
whether that is better depends on the product choice between "refuse
when unsure" and "best judgement with stated uncertainty". The middle
class remains weakest (F1 0.38–0.47), and some wrong verdicts still carry
85–95 confidence, so confidence remains imperfectly calibrated.
Remaining abstentions still cite missing context/timeframe — the prompt
rule reduced but did not eliminate blanket refusal.

Suggested next step (not done): a middle setting — commit only above a
confidence threshold, or route low-confidence claims to evidence search —
then re-measure coverage/accuracy trade-off on the holdout.

## Cache live check

Same claim sent twice without force_refresh: first response
`cached: false`, second `cached: true` with `cached_at` timestamp, same
FALSE verdict, `demo: false` both times. Cache works live; note it is
per-instance in-memory on the current deployment (no database
configured), so a cold start or different instance can miss.

## Limitations

LIAR claims are short, context-free, mostly 2007–2016 political
statements judged claim-only; this measures claim-only verdict quality,
not the full article-verification experience. Sample sizes (145/104
scored) give wide confidence intervals; small metric differences should
not be over-read. This report has not been pushed to GitHub yet.
