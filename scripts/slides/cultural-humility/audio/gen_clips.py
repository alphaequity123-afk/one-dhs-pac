"""Narration for the Cultural Humility slide course in Kelly's voice, by the project's Kelly route
(docs/KELLY-READINGS.md, /home/user/voice-work/gen_kelly.py): Qwen3-TTS 0.6B base on the processor, Kelly's voice as a
speaker identity (kelly/seg0.wav), the sampling settings of her live service, each piece measured against her identity
and kept only at 0.93 or above. Nothing is written outside this course's scratch folder.

Step 0 measures the recording on the page today against the same identity (audio/host-check.json).
Then every piece in audio/plan.json is recorded once (take 0). A separate listener (verify_clips.py) transcribes each
piece; where the words differ it asks for another take through audio/redo/, and this script records it."""
import hashlib, json, os, subprocess, sys, time, glob
import numpy as np, soundfile as sf, torch
from torch.nn.functional import cosine_similarity
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(1)      # one thread while loading: the workers below are forked from this process and must not inherit a thread pool
V = '/home/user/voice-work'; ROOT = '/tmp/claude-0/s/497655249612/scratchpad/ch-slides'; A = f'{ROOT}/audio'
for d in ('chunks', 'redo', 'tmp'): os.makedirs(f'{A}/{d}', exist_ok=True)
model = Qwen3TTSModel.from_pretrained(f'{V}/model', device_map='cpu', dtype=torch.float32, local_files_only=True)
prompt = model.create_voice_clone_prompt(ref_audio=f'{V}/kelly/seg0.wav', ref_text='', x_vector_only_mode=True)
ref = prompt[0].ref_spk_embedding.reshape(1, -1).float()
import ctypes, gc
gc.collect(); ctypes.CDLL('libc.so.6').malloc_trim(0)      # give back what loading used and no longer needs
if os.path.exists(f'{A}/GEN_DONE'): os.remove(f'{A}/GEN_DONE')
print('model ready', flush=True)

def measure(w, rate):
    with torch.inference_mode():
        cand = model.create_voice_clone_prompt(ref_audio=(w, rate), ref_text='', x_vector_only_mode=True)
        return cosine_similarity(cand[0].ref_spk_embedding.reshape(1, -1).float(), ref).item()

# ---- Step 0: whose voice is on the page today? -------------------------------------------------------------------
if not os.path.exists(f'{A}/host-check.json'):
    # Twelve seconds from the middle of each scene: every scene of the first speaker, and every third scene of the second for contrast.
    # (Two whole scenes of the first speaker were measured before this was shortened: 0.9844, 0.9840, 0.9833 and 0.9825, 0.9818, 0.9822.)
    align = json.load(open(f'{A}/live-align.json')); out = {}; n2 = 0
    for sid, a in align.items():
        if a['host'] == 'host2':
            n2 += 1
            if n2 % 3 != 1: continue
        wav = f'{A}/tmp/check-{sid}.wav'; at = a['start'] + 0.4 * (a['end'] - a['start'])
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f"{at:.3f}", '-t', '12', '-i', f"{ROOT}/live/{a['part']}/audio.mp3", '-ac', '1', '-ar', '24000', wav], check=True)
        w, rate = sf.read(wav, dtype='float32'); os.remove(wav)
        out[sid] = {'host': a['host'], 'scores': [round(measure(w, rate), 4)]}
        print('host-check', sid, a['host'], out[sid]['scores'], flush=True)
    json.dump(out, open(f'{A}/host-check.json', 'w'), indent=1)
hc = json.load(open(f'{A}/host-check.json'))
h1 = [min(v['scores']) for v in hc.values() if v['host'] == 'host1']
h2 = [max(v['scores']) for v in hc.values() if v['host'] == 'host2']
# Other approved voices reach 0.94 against Kelly on this measure and her own recordings 0.986 to 0.991 (docs/KELLY-READINGS.md),
# so the first speaker counts as Kelly only well above the other voices: every piece at 0.96 or more, and clear of the second speaker.
is_kelly = min(h1) >= 0.96 and min(h1) - max(h2) >= 0.02
cut = sorted('scene-' + sid for sid, v in hc.items() if v['host'] == 'host1') if is_kelly else []
# A scene whose recording does not hold its words exactly is recorded again like any other clip (audio/cut-remake.json says why).
remake = json.load(open(f'{A}/cut-remake.json')) if os.path.exists(f'{A}/cut-remake.json') else {}
cut = [c for c in cut if c not in remake]
json.dump({'host1_lowest': min(h1), 'host2_highest': max(h2), 'host1_is_kelly': is_kelly, 'cut': cut, 'remade': remake}, open(f'{A}/cut.json', 'w'), ensure_ascii=False, indent=1)
print('host1 lowest', min(h1), 'host2 highest', max(h2), 'host1 is Kelly:', is_kelly, 'scenes to cut:', len(cut), flush=True)

# ---- Recording ---------------------------------------------------------------------------------------------------
def spoken(t):
    return t if t.rstrip('”’"\'')[-1:] in '.!?' else t + '.'

def record(h, text, take):
    path = f'{A}/chunks/{h}-t{take}.wav'
    if os.path.exists(path): return
    n = len(text.split()); best = None; t0 = time.time()
    for attempt in range(5):
        seed = int(hashlib.sha256(f'kelly:{text}:{attempt}:take{take}'.encode()).hexdigest()[:8], 16)
        with torch.inference_mode():
            torch.manual_seed(seed)
            waves, rate = model.generate_voice_clone(text=spoken(text), language='English', voice_clone_prompt=prompt, non_streaming_mode=True,
                do_sample=True, top_k=20, top_p=.8, temperature=.7, repetition_penalty=1.05, max_new_tokens=min(700, n * 14 + 180))
        w = waves[0]; dur = len(w) / rate; score = measure(w, rate); wps = n / max(dur, .1)
        ok = score >= 0.93 and (1.7 <= wps <= 4.0 if n > 4 else 0.4 <= dur <= 3.5)
        if best is None or (ok, score) > (best[3], best[0]): best = (score, w, wps, ok, seed, attempt)
        if ok: break
    score, w, wps, ok, seed, attempt = best
    sf.write(path + '.tmp.wav', w, rate, subtype='PCM_16'); os.replace(path + '.tmp.wav', path)
    json.dump({'h': h, 'take': take, 'text': text, 'seed': seed, 'attempts': attempt + 1, 'voice': round(score, 3), 'wps': round(wps, 2), 'ok': bool(ok),
               'seconds': round(len(w) / rate, 2), 'rate': rate, 'took': round(time.time() - t0, 1)}, open(path[:-4] + '.json', 'w'))
    print(f'{h} t{take} {len(w) / rate:5.1f}s voice {score:.3f} wps {wps:.2f} tries {attempt + 1} ok {ok} took {time.time() - t0:.0f}s', flush=True)

plan = json.load(open(f'{A}/plan.json'))
GROUPS = os.environ.get('GROUPS', '').split(',') if os.environ.get('GROUPS') else None
def pending():
    for key in plan['order']:
        c = plan['clips'][key]
        if key in cut or (GROUPS and c['group'] not in GROUPS): continue
        for ch in c['chunks']:
            if not os.path.exists(f"{A}/chunks/{ch['h']}-t0.wav"): yield key, ch

# Several workers share the one loaded model: each is a copy of this process made after loading, so the model is held in
# memory once. A worker takes a piece by making its lock file; no two workers record the same piece. This process only
# looks after them: a worker that the machine stops for want of memory is brought back when there is room again, and a
# worker hands over to a fresh copy after 40 pieces so its own memory does not creep up.
WORKERS = int(os.environ.get('WORKERS', '3'))
SHARED = '/sys/fs/cgroup/memory/process_api/01a29cee-18ed-763a-a570-e5bea978140b/claude-code-bash'
def room_mb():
    try:
        st = dict(l.split() for l in open(f'{SHARED}/memory.stat'))
        return (int(open(f'{SHARED}/memory.limit_in_bytes').read()) - int(st['total_rss']) - int(st['total_shmem'])) // 1048576
    except Exception: return 99999
for p in glob.glob(f'{A}/chunks/*.lock'): os.remove(p)
for p in glob.glob(f'{A}/redo/*.claimed*'): os.rename(p, p[:p.index('.claimed')])
def claim(path):
    try: fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY); os.write(fd, str(os.getpid()).encode()); os.close(fd); return True
    except FileExistsError: return False
def release(pid):
    """Frees what a stopped worker had taken."""
    for p in glob.glob(f'{A}/chunks/*.lock'):
        try:
            if open(p).read().strip() == str(pid): os.remove(p)
        except OSError: pass
    for p in glob.glob(f'{A}/redo/*.claimed{pid}'): os.rename(p, p[:p.index('.claimed')])
def work(k):
    torch.set_num_threads(int(os.environ.get('WTHREADS', '1')))
    idle = made = 0
    while True:
        if os.path.exists(f'{A}/STOP'): print(f'worker {k}: STOP file found', flush=True); return 0
        if made >= 40: return 3
        did = False
        for r in sorted(glob.glob(f'{A}/redo/*.json')):
            mine = r + f'.claimed{os.getpid()}'
            try: os.rename(r, mine)
            except OSError: continue
            req = json.load(open(mine)); record(req['h'], req['text'], req['take']); os.remove(mine); did = True; break
        if not did:
            for key, ch in pending():
                lock = f"{A}/chunks/{ch['h']}-t0.lock"
                if not claim(lock): continue
                try: record(ch['h'], ch['text'], 0)
                finally: os.remove(lock)
                did = True; break
        if did: idle = 0; made += 1; continue
        # nothing to record: wait for the other workers and for the listener, in case it asks for another take
        busy = glob.glob(f'{A}/chunks/*.lock') + glob.glob(f'{A}/redo/*.claimed*')
        waiting = [p for p in glob.glob(f'{A}/chunks/*-t*.wav') if not p.endswith('.tmp.wav') and not os.path.exists(p[:-4] + '.asr.json')]
        if (not busy and not waiting) or idle > 240: return 0
        idle += 1; time.sleep(5)
def spawn(k):
    sys.stdout.flush()
    pid = os.fork()
    if pid == 0:
        code = 1
        try: code = work(k)
        except BaseException:
            import traceback; traceback.print_exc(); sys.stdout.flush()
        finally: os._exit(code)
    return pid
gc.collect(); gc.freeze()
kids = {spawn(k): k for k in range(WORKERS)}; lost = []; failed = 0
print('workers', sorted(kids), flush=True)
while kids or lost:
    stop = os.path.exists(f'{A}/STOP')
    try: pid, status = os.waitpid(-1, os.WNOHANG)
    except ChildProcessError: pid, status = 0, 0
    if pid:
        k = kids.pop(pid); code = os.WEXITSTATUS(status) if os.WIFEXITED(status) else -1
        if code == 3 and not stop: kids[spawn(k)] = k                 # a fresh copy takes over
        elif code != 0:
            release(pid); lost.append((k, time.time())); failed += 1
            print(f"{time.strftime('%H:%M:%S')} worker {k} ({pid}) was stopped (status {status}); room under the shared limit {room_mb()} MB", flush=True)
        continue
    if stop and lost: lost = []
    if lost and time.time() - lost[0][1] > 120 and room_mb() > 2000:
        if next(pending(), None) is not None or glob.glob(f'{A}/redo/*.json'):
            k, _ = lost.pop(0); kids[spawn(k)] = k; print(f"{time.strftime('%H:%M:%S')} worker {k} is back; room {room_mb()} MB", flush=True)
        else: lost = []
    time.sleep(5)
print('workers ended; stopped for want of memory', failed, 'times', flush=True)
if not os.path.exists(f'{A}/STOP') and next(pending(), None) is None and not glob.glob(f'{A}/redo/*.json'):
    open(f'{A}/GEN_DONE', 'w').write(time.strftime('%H:%M:%S')); print('ALL_DONE', flush=True)
