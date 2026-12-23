#!/usr/bin/env python3
import json
from collections import Counter
from pathlib import Path

BASE = Path.home() / "workspace/veritasai-eval"
CLASSES = ["false-ish", "mixed", "true-ish"]
VMAP = {"FALSE": "false-ish", "MISLEADING": "mixed",
        "PARTIALLY_TRUE": "mixed", "TRUE": "true-ish"}

rows = [json.loads(l) for l in (BASE / "results.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
total = len(rows)
errors = [r for r in rows if not r.get("verdict")]
demo = [r for r in rows if r.get("demo")]
valid = [r for r in rows if r.get("verdict") and not r.get("demo")]
abstain = [r for r in valid if r["verdict"] == "UNVERIFIED"]
scored = [r for r in valid if r["verdict"] in VMAP]
for r in scored:
    r["pred3"] = VMAP[r["verdict"]]

print(f"total={total} errors={len(errors)} demo={len(demo)} valid={len(valid)} "
      f"abstain(UNVERIFIED)={len(abstain)} scored={len(scored)}")
print("verdict dist:", Counter(r["verdict"] for r in valid))
print("gold dist (scored):", Counter(r["label3"] for r in scored))
print("coverage: %.1f%%" % (100 * len(scored) / max(1, len(valid))))

conf = {g: Counter() for g in CLASSES}
for r in scored:
    conf[r["label3"]][r["pred3"]] += 1
print("\nconfusion (rows=gold, cols=pred):", CLASSES)
for g in CLASSES:
    print(g, [conf[g][p] for p in CLASSES])

correct = sum(1 for r in scored if r["pred3"] == r["label3"])
acc = correct / max(1, len(scored))
maj = max(Counter(r["label3"] for r in scored).values()) / max(1, len(scored))
print(f"\naccuracy={acc:.3f} majority_baseline={maj:.3f}")

f1s = {}
for c in CLASSES:
    tp = conf[c][c]
    fp = sum(conf[g][c] for g in CLASSES if g != c)
    fn = sum(conf[c][p] for p in CLASSES if p != c)
    prec = tp / (tp + fp) if tp + fp else 0
    rec = tp / (tp + fn) if tp + fn else 0
    f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0
    f1s[c] = (prec, rec, f1)
    print(f"{c}: P={prec:.3f} R={rec:.3f} F1={f1:.3f} support={sum(conf[c].values())}")
macro = sum(v[2] for v in f1s.values()) / 3
print(f"macro-F1={macro:.3f}")

lat = sorted(r["latency_s"] for r in valid if r.get("latency_s"))
if lat:
    print(f"latency median={lat[len(lat)//2]:.1f}s mean={sum(lat)/len(lat):.1f}s")

wrong = [r for r in scored if r["pred3"] != r["label3"]]
print(f"\nwrong={len(wrong)}; sample of 12:")
for r in wrong[:12]:
    print(f"- gold={r['label6']}({r['label3']}) pred={r['verdict']} conf={r.get('confidence')} :: {r['claim'][:140]}")

summary = {"total": total, "errors": len(errors), "demo": len(demo),
           "valid": len(valid), "abstain": len(abstain), "scored": len(scored),
           "coverage_pct": round(100 * len(scored) / max(1, len(valid)), 1),
           "accuracy": round(acc, 3), "majority_baseline": round(maj, 3),
           "macro_f1": round(macro, 3),
           "per_class": {c: {"precision": round(f1s[c][0], 3), "recall": round(f1s[c][1], 3),
                             "f1": round(f1s[c][2], 3)} for c in CLASSES},
           "confusion": {g: {p: conf[g][p] for p in CLASSES} for g in CLASSES},
           "verdict_dist": dict(Counter(r["verdict"] for r in valid))}
(BASE / "metrics.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
print("\nwrote metrics.json")
