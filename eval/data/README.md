# LIAR dataset (local only — do not commit raw data)

Downloaded 2026-12-23 from the original source: https://www.cs.ucsb.edu/~william/data/liar_dataset.zip

Citation: William Yang Wang, "'Liar, Liar Pants on Fire': A New Benchmark Dataset for Fake News Detection", Proceedings of ACL 2017. https://aclanthology.org/P17-2067/

Official splits: train 10,269 / valid 1,284 / test 1,283 lines (1,267 parseable test rows; some claims contain embedded newlines). Six labels: pants-fire, false, barely-true, half-true, mostly-true, true.

Used here: official test split only, stratified 200-claim sample (seed 42) for VeritasAI evaluation. Speaker/party/credit-history fields were excluded from API inputs to avoid leakage.
