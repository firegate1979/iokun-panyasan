"""Machine check of every recorded clip (run after generate-voices.mjs).

  python voice_qa.py <repo> <out.json> [clip_id ...]

For each clip in scripts/voice-script.tsv:
  * file exists, decodes, not silent; duration; 44.1 kHz
  * loudness (EBU R128 integrated) and true-ish peak
  * median F0 (Praat) for the expressiveness spread between lines
  * Whisper large-v3-turbo transcript, compared with the intended reading
    (both turned into kana by the VOICEVOX engine's analyser on :50021; long vowels,
    small tsu and punctuation are folded so "いなーい" vs "いない" is not a miss)
Needs (outside the repo): faster-whisper, praat-parselmouth, numpy, requests, imageio-ffmpeg.
"""
import csv, difflib, json, re, subprocess, sys
from pathlib import Path
import imageio_ffmpeg
import numpy as np
import parselmouth
import requests
from faster_whisper import WhisperModel

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
VV = "http://127.0.0.1:50021"
NAME_HINT = "いおくんのパンやさん。いおくん、"
SR = 44100


def decode(path, sr=SR):
    raw = subprocess.run([FFMPEG, "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def probe_rate(path):
    p = subprocess.run([FFMPEG, "-hide_banner", "-i", str(path)], capture_output=True)
    m = re.search(r"(\d+) Hz", p.stderr.decode("utf-8", "replace"))
    b = re.search(r"(\d+) kb/s", p.stderr.decode("utf-8", "replace"))
    return int(m.group(1)) if m else 0, int(b.group(1)) if b else 0


def loudness(x):
    y = np.concatenate([np.zeros(int(.2 * SR), np.float32), x, np.zeros(int(.6 * SR), np.float32)])
    p = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-f", "f32le", "-ac", "1", "-ar", str(SR), "-i", "-",
                        "-af", "ebur128=framelog=quiet", "-f", "null", "-"], input=y.tobytes(), capture_output=True, check=True)
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", p.stderr.decode("utf-8", "replace"))
    return float(m[-1]) if m else -70.0


def f0_median(x):
    snd = parselmouth.Sound(x.astype(np.float64), sampling_frequency=SR)
    f0 = snd.to_pitch_ac(time_step=0.01, pitch_floor=70, pitch_ceiling=800).selected_array["frequency"]
    f0 = f0[f0 > 0]
    return float(np.median(f0)) if f0.size >= 5 else None


_kana_cache = {}


def kana(text, accent_kana=None):
    if accent_kana:
        return re.sub(r"[^ァ-ヴー]", "", accent_kana)
    if text in _kana_cache:
        return _kana_cache[text]
    if not re.search(r"[ぁ-んァ-ヴ一-龯a-zA-Z0-9]", text):
        return ""
    q = requests.post(VV + "/audio_query", params={"text": text, "speaker": 2}, timeout=60).json()
    k = "".join(m["text"] for ap in q["accent_phrases"] for m in ap["moras"])
    _kana_cache[text] = k
    return k


VOWEL = {}
for row in ["アカサタナハマヤラワガザダバパャ", "イキシチニヒミリギジヂビピィ", "ウクスツヌフムユルグズヅブプュヴ", "エケセテネヘメレゲゼデベペェ", "オコソトノホモヨロヲゴゾドボポョ"]:
    for ch in row:
        VOWEL[ch] = row[0]


def fold(k):
    """Fold long vowels / sokuon / ん-variants so stretched speech compares with plain spelling."""
    out = []
    for ch in k:
        if ch in "ッー":
            continue
        if ch in "アイウエオ" and out and VOWEL.get(out[-1]) == ch:
            continue  # long vowel written as a repeated vowel
        out.append(ch)
    return "".join(out)


def main(repo, out_path, only):
    repo = Path(repo)
    rows = list(csv.DictReader(open(repo / "scripts" / "voice-script.tsv", encoding="utf-8"), delimiter="\t"))
    if only:
        rows = [r for r in rows if r["id"] in only]
    model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=12)
    res = []
    for i, r in enumerate(rows, 1):
        path = repo / "public" / "voices" / (r["file"] + ".mp3")
        item = {"id": r["id"], "voice": r["voice"], "emotion": r["emotion"], "say": r["say"]}
        if not path.exists() or path.stat().st_size == 0:
            item["error"] = "missing"
            res.append(item)
            continue
        x = decode(path)
        rate, kbps = probe_rate(path)
        act = np.flatnonzero(np.abs(x) > 0.008)
        item.update(rate=rate, kbps=kbps, bytes=path.stat().st_size, sec=round(len(x) / SR, 3),
                    voiced=round((act[-1] - act[0]) / SR, 3) if act.size else 0.0,
                    peak=round(float(np.max(np.abs(x))), 3), lufs=round(loudness(x), 2), f0=f0_median(x))
        y = decode(path, 16000)
        # the child's name is not in Whisper's vocabulary: give it as a hint for the io.* clips only
        hint = NAME_HINT if r["id"].startswith("io.") else None
        segs, _ = model.transcribe(y, language="ja", beam_size=3, condition_on_previous_text=False, vad_filter=False, initial_prompt=hint)
        heard = "".join(s.text for s in segs).strip()
        want = fold(kana(r["say"].replace("いーおくん", "いおくん")))
        got = fold(kana(heard)) if heard else ""
        item.update(heard=heard, want=want, got=got, score=round(difflib.SequenceMatcher(None, want, got).ratio(), 3))
        res.append(item)
        print(f'{i:4d}/{len(rows)} {item["score"]:.2f} {item["lufs"]:6.1f} {r["id"]:<26} {r["show"]} -> {heard}', flush=True)
    json.dump(res, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], set(sys.argv[3:]))
