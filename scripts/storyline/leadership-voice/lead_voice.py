"""Owner-voice narration for the leadership courses, with the approved settings of /home/user/voice-work/gen.py
(Qwen3-TTS 0.6B base, the owner's reference, x-vector identity, same seeds, sampling, checks and pauses).

Jobs: a JSON list of {"id", "text"} in JOBS. Each chunk of words is kept in CACHE once made, keyed by its words, so a
line shared by many courses is made once and an edited script remakes only what changed. WORKER/WORKERS split the jobs.
Writes OUT/<id>.wav and OUT/<id>.log.json. Run from /home/user/voice-work with its venv.
"""
import hashlib, json, os, sys, time
import numpy as np, soundfile as sf
src = open("/home/user/voice-work/gen.py").read().split('if __name__ == "__main__":')[0]
src = src.replace("torch.set_num_threads(4)", f"torch.set_num_threads({int(os.environ.get('THREADS', '2'))})")
ns = {"__name__": "lead_voice"}
exec(compile(src, "gen.py", "exec"), ns)
model, prompt, ref, chunks = ns["model"], ns["prompt"], ns["ref"], ns["chunks"]
torch, cosine_similarity = ns["torch"], ns["cosine_similarity"]
CACHE, OUT = os.environ["CACHE"], os.environ["OUT"]
os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
RATE = 24000

def chunk_audio(ch):
    key = hashlib.sha256(ch.encode()).hexdigest()[:24]
    path = f"{CACHE}/{key}.npz"
    if os.path.exists(path):
        d = np.load(path); return d["w"], float(d["score"]), float(d["wps"]), int(d["attempts"]), int(d["rate"])
    best = None
    for attempt in range(4):
        seed = int(hashlib.sha256(f"voice:{ch}:{attempt}".encode()).hexdigest()[:8], 16)
        with torch.inference_mode():
            torch.manual_seed(seed)
            waves, rate = model.generate_voice_clone(text=ch, language="English", voice_clone_prompt=prompt,
                non_streaming_mode=True, do_sample=True, top_k=20, top_p=.8, temperature=.7,
                repetition_penalty=1.05, max_new_tokens=min(700, len(ch.split()) * 14 + 180))
            w = waves[0]; dur = len(w) / rate
            cand = model.create_voice_clone_prompt(ref_audio=(w, rate), ref_text="", x_vector_only_mode=True)
            score = cosine_similarity(cand[0].ref_spk_embedding.reshape(1, -1).float(), ref).item()
        wps = len(ch.split()) / max(dur, .1)
        ok = score >= 0.90 and 1.6 <= wps <= 4.2
        if best is None or score > best[0]: best = (score, w, wps, attempt + 1, rate)
        if ok: break
    np.savez(path, w=best[1], score=best[0], wps=best[2], attempts=best[3], rate=best[4])
    return best[1], best[0], best[2], best[3], best[4]

def render(cid, text):
    path = f"{OUT}/{cid}.wav"
    if os.path.exists(path) and os.path.exists(f"{OUT}/{cid}.log.json") and json.load(open(f"{OUT}/{cid}.log.json")).get("text") == text: return
    parts, log, rate = [], [], RATE
    for para in [p for p in text.split("\n") if p.strip()]:
        for ch in chunks(para):
            w, score, wps, attempts, rate = chunk_audio(ch)
            log.append({"text": ch, "score": round(score, 3), "wps": round(wps, 2), "attempts": attempts, "start": round(sum(len(p) for p in parts) / rate, 3)})
            parts += [w, np.zeros(int(rate * .28), dtype=w.dtype)]
        parts.append(np.zeros(int(rate * .45), dtype=parts[0].dtype))
    sf.write(path, np.concatenate(parts), rate, subtype="PCM_16")
    json.dump({"text": text, "chunks": log}, open(f"{OUT}/{cid}.log.json", "w"), indent=1)
    print(cid, round(sum(len(p) for p in parts) / rate, 1), "s, lowest match", min(l["score"] for l in log), flush=True)

if __name__ == "__main__":
    worker, workers = int(os.environ.get("WORKER", "0")), int(os.environ.get("WORKERS", "1"))
    jobs = json.load(open(os.environ["JOBS"]))
    mine = [j for i, j in enumerate(jobs) if i % workers == worker]
    t0 = time.time()
    for j in mine:
        t = time.time(); render(j["id"], j["text"]); 
    print("ALL_DONE", round(time.time() - t0), "s", flush=True)
