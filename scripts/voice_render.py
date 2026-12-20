"""Render + master voice clips with local engines (used by generate-voices.mjs).

Engines (started separately, on this machine only):
  AivisSpeech Engine  http://127.0.0.1:10101   (おねえさん: 花音)
  VOICEVOX Engine     http://127.0.0.1:50021   (なかま: one character each)
Input: JSON list of jobs {id, file, engine, styleId, role, emotion, say, kana}.
Output: <file> MP3 (44.1 kHz mono 96 kbps) + <report> JSON with per-clip measurements.
Mastering: trim silence, 8 ms fade-in / 30 ms fade-out, loudness to -16 LUFS
(lullaby / sleepy -18.5 LUFS: deliberately softer), peak limit -1 dBFS.
Needs: numpy, requests, soundfile, imageio-ffmpeg (keep the venv outside the repo).
"""
import io, json, re, subprocess, sys, threading
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import imageio_ffmpeg
import numpy as np
import requests
import soundfile as sf

SR = 44100
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
BASE = {"aivis": "http://127.0.0.1:10101", "voicevox": "http://127.0.0.1:50021"}
TARGET = {"lullaby": -18.5, "sleepy": -18.5}
DEFAULT_TARGET = -16.0

# ---------------------------------------------------------------- direction
# おねえさん (AivisSpeech 花音: one style, so direction = speed / pitch / tempo dynamics / volume)
ONEE = {
    "cheer": dict(speed=.97, pitch=.04, tempo=1.3),
    "call": dict(speed=.93, pitch=.02, tempo=1.25),
    "warm": dict(speed=.92, tempo=1.1),
    "ask": dict(speed=.9, pitch=.02, tempo=1.2),
    "guide": dict(speed=.9, tempo=1.05),
    "found": dict(speed=1.0, pitch=.05, tempo=1.3),
    "name": dict(speed=.93, pitch=.02, tempo=1.2),
    "praise": dict(speed=.92, pitch=.05, tempo=1.3),
    "count": dict(speed=.85, pitch=.02, tempo=1.2),
    "teach": dict(speed=.9, tempo=1.05),
    "suspense": dict(speed=.72, pitch=-.06, tempo=.8, vol=.85),
    "lullaby": dict(speed=.8, pitch=-.07, tempo=.8, vol=.8),
    # the family-photo friend's lines, spoken by おねえさん
    "hungry": dict(speed=.9, tempo=1.1), "happy": dict(speed=.95, pitch=.02, tempo=1.3),
    "burst": dict(speed=.9, pitch=.05, tempo=1.4), "hello": dict(speed=.97, pitch=.02, tempo=1.3),
}
# なかま (VOICEVOX: speed / pitch / intonation + mora-level edits)
FRIEND = {
    "cheer": dict(speed=1.0, pitch=.03, into=1.5),
    "happy": dict(speed=.95, pitch=.05, into=1.6),
    "hungry": dict(speed=.85, pitch=-.02, into=1.0),
    "eat": dict(speed=1.0, pitch=.03, into=1.4),
    "burst": dict(speed=.8, pitch=.05, into=1.6, vol=1.15),
    "hello": dict(speed=1.0, pitch=.04, into=1.5),
    "sleepy": dict(speed=.72, pitch=-.05, into=.7, vol=.7, pause=1.6),
}
# per-character offsets (keep each friend's own colour)
CHARACTER = {
    "elephant": dict(speed=-.05, pitch=-.01),
    "lion": dict(pitch=-.01),
    "mouse": dict(speed=.03),
}
# per-clip overrides found during review (Whisper / pitch checks)
PLAIN = dict(edit="none", into=1.2)
OVERRIDE = {
    "lion.greet1": PLAIN, "lion.greet2": PLAIN, "frog.greet1": PLAIN, "robot.greet1": PLAIN,
    # the final ん of an isolated "さーん" fades on 花音: its own accent phrase, a little slower
    "feed.count3": dict(speed=.78, pitch=.02, tempo=1.2),
}
# winners of scripts/voice_retake.py (VOICEVOX directions chosen by the Whisper check)
_OV = Path(__file__).with_name("voice-overrides.json")
if _OV.exists():
    OVERRIDE.update(json.load(open(_OV, encoding="utf-8")))


def lift(add, stretch=1.0, cons=1.0):
    """Raise every voiced mora and lengthen vowels; cons > 1 sharpens each phrase's first consonant (VOICEVOX)."""
    def edit(q):
        for ap in q["accent_phrases"]:
            for i, m in enumerate(ap["moras"]):
                if m["pitch"] > 0:
                    m["pitch"] += add
                m["vowel_length"] *= stretch
                if i == 0 and m.get("consonant_length"):
                    m["consonant_length"] *= cons
    return edit


def tail_rise(add, stretch=1.0):
    """Lift the last accent phrase (phrase-final emphasis, as in speech to small children)."""
    def edit(q):
        ap = q["accent_phrases"][-1]
        for m in ap["moras"]:
            if m["pitch"] > 0:
                m["pitch"] += add
        if ap["moras"]:
            ap["moras"][-1]["vowel_length"] *= stretch
    return edit


EDIT = {"burst": lift(.10, 2.3), "cheer": tail_rise(.06, 1.15), "happy": tail_rise(.05, 1.15), "hello": tail_rise(.06, 1.2)}


# ---------------------------------------------------------------- engine I/O
def _split_spec(spec):
    out = []
    for part in spec.replace("、", "/").replace("？", "").split("/"):
        head = part.split("'")[0]
        accent = sum(1 for ch in head if ch not in "ャュョァィゥェォ")
        out.append((part.replace("'", ""), accent))
    return out


def regroup(q, spec):
    """AivisSpeech: keep the engine's moras, regroup them into the given accent phrases / accents."""
    flat = [m for ap in q["accent_phrases"] for m in ap["moras"]]
    phrases, i = [], 0
    for kana, accent in _split_spec(spec):
        moras, got = [], ""
        while i < len(flat) and (got != kana or flat[i]["vowel"] == "pau"):
            m = flat[i]
            if m["vowel"] != "pau":
                if got == kana:
                    break
                got += m["text"]
            moras.append(m)
            i += 1
        if got != kana:
            raise ValueError(f"kana mismatch: wanted {kana} got {got}")
        phrases.append({"moras": moras, "accent": accent, "pause_mora": None,
                        "is_interrogative": any(m["text"] == "?" for m in moras)})
    if i != len(flat):
        raise ValueError("unconsumed moras: " + "".join(m["text"] for m in flat[i:]))
    q["accent_phrases"] = phrases


def kana_of(q):
    out = []
    for ap in q["accent_phrases"]:
        s = ""
        for i, m in enumerate(ap["moras"], 1):
            s += m["text"] + ("'" if i == ap["accent"] else "")
        out.append(s + ("？" if ap.get("is_interrogative") else ""))
    return "/".join(out)


def synth(job):
    base = BASE[job["engine"]]
    sid = job["styleId"]
    r = requests.post(base + "/audio_query", params={"text": job["say"], "speaker": sid}, timeout=180)
    r.raise_for_status()
    q = r.json()
    kana = OVERRIDE.get(job["id"], {}).get("kana", job.get("kana"))
    if kana and job["engine"] == "voicevox":
        r = requests.post(base + "/accent_phrases", params={"text": kana, "speaker": sid, "is_kana": "true"}, timeout=120)
        r.raise_for_status()
        q["accent_phrases"] = r.json()
    elif kana:
        regroup(q, kana)
    if job["engine"] == "aivis":
        p = dict(ONEE[job["emotion"]])
    else:
        p = dict(FRIEND[job["emotion"]])
        for k, v in CHARACTER.get(job["role"], {}).items():
            p[k] = p.get(k, 1.0 if k == "speed" else 0.0) + v
    p.update(OVERRIDE.get(job["id"], {}))
    q.update(speedScale=p.get("speed", 1.0), pitchScale=p.get("pitch", 0.0), intonationScale=p.get("into", 1.0),
             volumeScale=p.get("vol", 1.0), prePhonemeLength=.08, postPhonemeLength=.12,
             outputSamplingRate=SR, outputStereo=False)
    if "pause" in p:
        q["pauseLengthScale"] = p["pause"]
    if "tempo" in p:
        q["tempoDynamicsScale"] = p["tempo"]
    edit = p.get("edit", EDIT.get(job["emotion"]))
    if isinstance(edit, (list, tuple)):
        edit = {"lift": lift, "tail": tail_rise}[edit[0]](*edit[1:])
    if job["engine"] == "voicevox" and callable(edit):
        edit(q)
    r = requests.post(base + "/synthesis", params={"speaker": sid}, data=json.dumps(q),
                      headers={"Content-Type": "application/json"}, timeout=600)
    r.raise_for_status()
    x, got = sf.read(io.BytesIO(r.content), dtype="float32")
    if x.ndim > 1:
        x = x.mean(axis=1)
    assert got == SR, got
    return x, kana_of(q)


# ---------------------------------------------------------------- mastering
def trim(x, lead=.03, tail=.08):
    thr = max(1e-4, float(np.max(np.abs(x))) * 10 ** (-40 / 20))
    idx = np.flatnonzero(np.abs(x) >= thr)
    if idx.size == 0:
        return x
    a = max(0, idx[0] - int(lead * SR))
    b = min(len(x), idx[-1] + int(tail * SR))
    return x[a:b]


def fades(x, fin=.008, fout=.03):
    x = x.copy()
    n1, n2 = int(fin * SR), int(fout * SR)
    x[:n1] *= np.linspace(0, 1, n1, dtype=np.float32)
    x[-n2:] *= np.linspace(1, 0, n2, dtype=np.float32)
    return x


def loudness(x):
    """Integrated loudness (EBU R128 / BS.1770) via ffmpeg's ebur128; padded so short clips get a full gate block."""
    y = np.concatenate([np.zeros(int(.2 * SR), np.float32), x, np.zeros(int(.6 * SR), np.float32)])
    p = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-f", "f32le", "-ac", "1", "-ar", str(SR), "-i", "-",
                        "-af", "ebur128=framelog=quiet", "-f", "null", "-"], input=y.astype(np.float32).tobytes(),
                       capture_output=True, check=True)
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", p.stderr.decode("utf-8", "replace"))
    return float(m[-1]) if m else -70.0


def limit(x, ceiling=10 ** (-1 / 20), release=.05):
    """Simple look-ahead peak limiter (5 ms) so loudness matching never clips."""
    a = np.abs(x)
    w = int(.005 * SR)
    env = np.maximum.reduce([np.roll(a, -k) for k in range(w)])
    g = np.minimum(1.0, ceiling / np.maximum(env, 1e-9))
    # smooth gain recovery
    coef = np.exp(-1 / (release * SR))
    out = np.empty_like(g)
    cur = 1.0
    for i, v in enumerate(g):
        cur = v if v < cur else v + (cur - v) * coef
        out[i] = cur
    return (x * out).astype(np.float32)


def master(x, emotion, target_lufs=None):
    x = fades(trim(x))
    target = TARGET.get(emotion, DEFAULT_TARGET) if target_lufs is None else target_lufs
    for _ in range(3):
        l = loudness(x)
        x = (x * 10 ** ((target - l) / 20)).astype(np.float32)
        if float(np.max(np.abs(x))) > 10 ** (-1 / 20):
            x = limit(x)
        if abs(loudness(x) - target) < .3:
            break
    return x


def encode(x, path):
    subprocess.run([FFMPEG, "-v", "error", "-y", "-f", "f32le", "-ac", "1", "-ar", str(SR), "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", "96k", "-ar", str(SR), "-ac", "1", path],
                   input=x.astype(np.float32).tobytes(), check=True)


def main(jobs_path, report_path):
    jobs = json.load(open(jobs_path, encoding="utf-8"))
    report, failed, lock = {}, [], threading.Lock()

    def run(job):
        for attempt in range(3):
            try:
                x, kana = synth(job)
                y = master(x, job["emotion"], job.get("targetLufs"))
                encode(y, job["file"])
                with lock:
                    report[job["id"]] = {"kana": kana, "sec": round(len(y) / SR, 3), "lufs": round(loudness(y), 2),
                                         "peak": round(float(np.max(np.abs(y))), 3)}
                    print(f'ok {len(report):4d}/{len(jobs)} {job["id"]:<28} {job["say"]}', flush=True)
                return
            except Exception as e:  # engine hiccup: retry
                print("retry", attempt, job["id"], e, flush=True)
        with lock:
            failed.append(job["id"])

    # one lane per engine (AivisSpeech is the slow one), so both engines stay busy
    lanes = {e: [j for j in jobs if j["engine"] == e] for e in BASE}
    with ThreadPoolExecutor(max_workers=2) as pool:
        futs = [pool.submit(lambda js: [run(j) for j in js], js) for js in lanes.values() if js]
        for f in futs:
            f.result()
    json.dump(report, open(report_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if failed:
        sys.exit("failed clips: " + ",".join(failed))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
