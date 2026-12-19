"""Retake weak clips and keep the clearest one (Whisper, scored after the same MP3 round trip as voice_qa.py).
  * AivisSpeech (Style-Bert-VITS2) varies from take to take: record a few takes, keep the best file.
  * VOICEVOX is deterministic: try a few directions instead and store the winner in
    scripts/voice-overrides.json so generate-voices.mjs reproduces it.

  python voice_retake.py <repo> <qa.json> [--below 0.9] [--takes 4] [--ids a,b]

The child's name is not in Whisper's vocabulary, so the io.* clips are transcribed with the
name as a hint; plain "よく" still comes back as "よく" with the same hint, so this does not
hide a wrong reading. Needs the same environment as voice_render.py + voice_qa.py.
"""
import argparse, csv, difflib, json, sys
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel

sys.path.insert(0, str(Path(__file__).parent))
import voice_qa as qa  # noqa: E402
import voice_render as vr  # noqa: E402

NAME_HINT = "いおくんのパンやさん。いおくん、"

ap = argparse.ArgumentParser()
ap.add_argument("repo")
ap.add_argument("qa")
ap.add_argument("--below", type=float, default=0.9)
ap.add_argument("--takes", type=int, default=4)
ap.add_argument("--ids", default="")
a = ap.parse_args()
repo = Path(a.repo)
rows = {r["id"]: r for r in csv.DictReader(open(repo / "scripts" / "voice-script.tsv", encoding="utf-8"), delimiter="\t")}
report = {x["id"]: x for x in json.load(open(a.qa, encoding="utf-8"))}
ids = [i for i in a.ids.split(",") if i] or [i for i, x in report.items() if x.get("score", 0) < a.below]
OV_PATH = repo / "scripts" / "voice-overrides.json"
overrides = json.load(open(OV_PATH, encoding="utf-8")) if OV_PATH.exists() else {}
# directions tried for a VOICEVOX clip (on top of the emotion preset)
TRIES = [{}, {"edit": "none", "into": 1.2}, {"edit": ["lift", .06, 1.5], "into": 1.3}, {"speed": .9}, {"edit": "none", "into": 1.0, "speed": .92},
         {"pitch": .03, "into": 1.4}, {"edit": ["lift", .1, 1.9], "into": 1.5, "speed": .85}]
model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=12)


def score(y, r, hint):
    tmp = str(repo / "public" / "voices" / "_retake.mp3")
    vr.encode(y, tmp)
    y16 = qa.decode(tmp, 16000)
    Path(tmp).unlink()
    segs, _ = model.transcribe(y16, language="ja", beam_size=3, condition_on_previous_text=False, initial_prompt=hint)
    heard = "".join(s.text for s in segs).strip()
    want = qa.fold(qa.kana(r["say"].replace("いーおくん", "いおくん")))
    got = qa.fold(qa.kana(heard)) if heard else ""
    return difflib.SequenceMatcher(None, want, got).ratio(), heard


for n, cid in enumerate(ids, 1):
    r = rows[cid]
    aivis = r["voice"].startswith("AivisSpeech")
    role = "photo" if cid.startswith("photo.") else "onee" if aivis else cid.split(".")[0]
    job = {"id": cid, "engine": "aivis" if aivis else "voicevox", "styleId": int(r["styleId"]), "role": role,
           "emotion": r["emotion"], "say": r["say"], "kana": r["kana"] or None}
    hint = NAME_HINT if cid.startswith("io.") else None
    best = (report[cid].get("score", 0), None, report[cid].get("heard"), None)
    for t in range(a.takes if aivis else len(TRIES)):
        if not aivis:
            vr.OVERRIDE[cid] = TRIES[t]
        x, _ = vr.synth(job)
        y = vr.master(x, job["emotion"])
        s, heard = score(y, r, hint)
        if job["emotion"] == "burst" and len(y) / vr.SR < .65:
            continue  # ばあっ！ must stay long enough to feel
        if s > best[0] + 1e-9:
            best = (s, y, heard, None if aivis else TRIES[t])
        if s >= 0.999:
            break
    if best[3]:
        overrides[cid] = best[3]
    elif best[3] is not None:
        overrides.pop(cid, None)
    if best[1] is not None:
        vr.encode(best[1], str(repo / "public" / "voices" / (r["file"] + ".mp3")))
        report[cid].update(score=round(best[0], 3), heard=best[2], retake=True)
    print(f'{n:3d}/{len(ids)} {best[0]:.2f} {cid:<26} {r["show"]} -> {best[2]}', flush=True)
json.dump(list(report.values()), open(a.qa, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(dict(sorted(overrides.items())), open(OV_PATH, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
