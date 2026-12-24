#!/usr/bin/env python3
"""Re-measure live VeritasAI after UNVERIFIED/cache fixes.
200-claim eval set + 150 holdout, force_refresh=true, claim text only."""
import json, threading, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

BASE = Path.home() / "workspace/veritasai-eval"
API = "https://veritasai-alpha-teal.vercel.app/api/verify/text"

_lock = threading.Lock()
_last_start = [0.0]
MIN_INTERVAL = 60.0 / 28.0  # stay under 30/min

def pace():
    with _lock:
        now = time.time()
        wait = _last_start[0] + MIN_INTERVAL - now
        if wait > 0:
            time.sleep(wait)
        _last_start[0] = time.time()

def verify(claim, force_refresh=True):
    body = json.dumps({"text": claim, "force_refresh": force_refresh}).encode()
    last_err = None
    for attempt in range(4):
        pace()
        t0 = time.time()
        try:
            req = urllib.request.Request(API, data=body,
                                         headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = json.loads(resp.read())
            return {"verdict": data.get("verdict"),
                    "confidence": data.get("confidence"),
                    "credibility_score": data.get("credibility_score"),
                    "demo": data.get("demo"), "cached": data.get("cached"),
                    "cached_at": data.get("cached_at"),
                    "summary": data.get("summary"),
                    "latency_s": round(time.time() - t0, 2), "error": None}
        except urllib.error.HTTPError as e:
            last_err = f"HTTP {e.code}"
            if e.code in (429, 502, 503, 504) and attempt < 3:
                time.sleep(15 * (attempt + 1))
                continue
            break
        except Exception as e:
            last_err = f"{type(e).__name__}: {e}"
            if attempt < 3:
                time.sleep(10 * (attempt + 1))
                continue
            break
    return {"verdict": None, "confidence": None, "demo": None, "cached": None,
            "summary": None, "latency_s": None, "error": last_err}

def run_set(infile, outfile, idkey):
    items = [json.loads(l) for l in open(BASE / infile)]
    print(f"{infile}: {len(items)} claims", flush=True)
    results = {}
    with ThreadPoolExecutor(max_workers=3) as ex:
        futs = {ex.submit(verify, it["claim"], True): it for it in items}
        done = 0
        for fut in as_completed(futs):
            it = futs[fut]
            results[it[idkey]] = {**it, **fut.result()}
            done += 1
            if done % 25 == 0:
                print(f"  {done}/{len(items)}", flush=True)
    with open(BASE / outfile, "w") as f:
        for k in sorted(results):
            f.write(json.dumps(results[k], ensure_ascii=False) + "\n")
    errs = sum(1 for r in results.values() if r["error"])
    print(f"{outfile}: done, errors={errs}", flush=True)
    return results

if __name__ == "__main__":
    # Cache sanity: same claim twice, no force_refresh
    claim = "The Earth is flat and NASA is hiding the edge of the world."
    r1 = verify(claim, force_refresh=False)
    r2 = verify(claim, force_refresh=False)
    print("CACHE_CHECK", json.dumps({"first": {k: r1[k] for k in ("verdict","demo","cached","error")},
                                     "second": {k: r2[k] for k in ("verdict","demo","cached","cached_at","error")}}), flush=True)
    json.dump({"first": r1, "second": r2}, open(BASE / "cache_check.json", "w"), indent=1)
    run_set("eval_set.jsonl", "results_after_fix.jsonl", "eval_id")
    run_set("holdout_set.jsonl", "holdout_results.jsonl", "holdout_id")
    print("ALL_DONE", flush=True)
