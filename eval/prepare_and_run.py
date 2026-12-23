#!/usr/bin/env python3
"""Build stratified LIAR eval set and run live VeritasAI evaluation.
Claim text only is sent to the API (no speaker/party/history leakage)."""
import csv, json, random, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

BASE = Path.home() / "workspace/veritasai-eval"
API = "https://veritasai-alpha-teal.vercel.app/api/verify/text"
SEED = 42
MAP3 = {"pants-fire": "false-ish", "false": "false-ish",
        "barely-true": "mixed", "half-true": "mixed",
        "mostly-true": "true-ish", "true": "true-ish"}

def build_eval_set():
    rows = []
    with open(BASE / "data/test.tsv", newline="", encoding="utf-8") as f:
        for r in csv.reader(f, delimiter="\t"):
            if len(r) < 3:
                continue
            label = r[1].strip()
            if label not in MAP3:
                continue
            rows.append({"id": r[0], "label6": label, "label3": MAP3[label],
                         "claim": r[2].strip(),
                         "speaker": r[4] if len(r) > 4 else "",
                         "party": r[7] if len(r) > 7 else ""})
    print(f"test split rows: {len(rows)}")
    rng = random.Random(SEED)
    by_class = {c: [r for r in rows if r["label3"] == c] for c in MAP3.values()}
    for c, v in by_class.items():
        print(c, len(v))
        rng.shuffle(v)
    # 200 total, as balanced as possible: 67/67/66
    quotas = {"false-ish": 67, "mixed": 67, "true-ish": 66}
    sample = []
    for c, q in quotas.items():
        sample.extend(by_class[c][:q])
    rng.shuffle(sample)
    with open(BASE / "eval_set.jsonl", "w", encoding="utf-8") as f:
        for i, r in enumerate(sample):
            f.write(json.dumps({"eval_id": i, **r}, ensure_ascii=False) + "\n")
    print(f"eval set: {len(sample)}")
    return sample

def verify_one(item):
    body = json.dumps({"text": item["claim"]}).encode()
    for attempt in range(3):
        t0 = time.time()
        try:
            req = urllib.request.Request(API, data=body,
                                         headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = json.loads(resp.read())
            return {**item, "verdict": data.get("verdict"),
                    "confidence": data.get("confidence"),
                    "credibility_score": data.get("credibility_score"),
                    "demo": data.get("demo"), "summary": data.get("summary"),
                    "latency_s": round(time.time() - t0, 2), "error": None}
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 2:
                time.sleep(30 * (attempt + 1))
                continue
            return {**item, "verdict": None, "demo": None,
                    "latency_s": round(time.time() - t0, 2),
                    "error": f"HTTP {e.code}"}
        except Exception as e:  # noqa: BLE001
            if attempt < 2:
                time.sleep(10)
                continue
            return {**item, "verdict": None, "demo": None,
                    "latency_s": round(time.time() - t0, 2),
                    "error": f"{type(e).__name__}: {e}"}

def main():
    sample = build_eval_set()
    done = {}
    results_path = BASE / "results.jsonl"
    if results_path.exists():  # resume support
        for line in results_path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                r = json.loads(line)
                if r.get("verdict"):
                    done[r["eval_id"]] = r
    todo = [s for s in sample if s["eval_id"] not in done] if False else \
           [dict(s, eval_id=i) for i, s in enumerate(sample) if i not in done]
    print(f"already done: {len(done)}, todo: {len(todo)}", flush=True)
    results = dict(done)
    with ThreadPoolExecutor(max_workers=3) as ex:
        futs = {ex.submit(verify_one, item): item for item in todo}
        n = 0
        for fut in as_completed(futs):
            r = fut.result()
            results[r["eval_id"]] = r
            n += 1
            if n % 10 == 0 or r.get("error"):
                print(f"{n}/{len(todo)} verdict={r.get('verdict')} demo={r.get('demo')} "
                      f"err={r.get('error')}", flush=True)
            with open(results_path, "w", encoding="utf-8") as f:
                for k in sorted(results):
                    f.write(json.dumps(results[k], ensure_ascii=False) + "\n")
    print("DONE", len(results))

if __name__ == "__main__":
    main()
