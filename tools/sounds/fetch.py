"""Fetches the recordings that recipes.py names into raw/, and their lists into fsd/."""
import csv
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
FROM = "https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main"


def fetch(source, to):
    if not to.exists():
        to.parent.mkdir(exist_ok=True)
        urllib.request.urlretrieve(f"{FROM}/{source}", to)


wanted = set(re.findall(r'"(\d{5,6})"', (HERE / "recipes.py").read_text()))
jobs = []
for part in ("dev", "eval"):
    fetch(f"labels/{part}.csv", HERE / f"fsd/{part}.csv")
    fetch(f"metadata/{part}_clips_info_FSD50K.json", HERE / f"fsd/{part}_info.json")
    with open(HERE / f"fsd/{part}.csv") as rows:
        jobs += [(f"clips/{part}/{r['fname']}.wav", HERE / f"raw/{r['fname']}.wav") for r in csv.DictReader(rows) if r["fname"] in wanted]
with ThreadPoolExecutor(12) as pool:
    list(pool.map(lambda job: fetch(*job), jobs))
print(len(jobs), "recordings of", len(wanted))
