"""Scores reviews with cardiffnlp/twitter-xlm-roberta-base-sentiment and appends them to the cache CSV.
Usage: sentiment_score.py <todo.csv: review_id,text> <cache.csv>. Run as its own process (see flywheel_prep.py)."""
import sys
from pathlib import Path
import pandas as pd
from transformers import pipeline as hf

todo, cache = pd.read_csv(sys.argv[1]), Path(sys.argv[2])
clf = hf("text-classification", model="cardiffnlp/twitter-xlm-roberta-base-sentiment", top_k=None, truncation=True, max_length=128)
rows = []
for i in range(0, len(todo), 64):
    chunk = todo.iloc[i:i + 64]
    for rid, o in zip(chunk.review_id, clf(chunk.text.tolist(), batch_size=32)):
        m = {x["label"].lower(): x["score"] for x in o}
        rows.append({"review_id": rid, "sent": max(m, key=m.get), "sent_score": m.get("positive", 0) - m.get("negative", 0)})
    print(f"scored {min(i + 64, len(todo))}/{len(todo)}", flush=True)
new = pd.DataFrame(rows)
if cache.exists(): new = pd.concat([pd.read_csv(cache), new]).drop_duplicates("review_id", keep="last")
new.to_csv(cache, index=False)
