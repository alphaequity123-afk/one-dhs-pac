"""Listens to every recorded piece (speech to text, Whisper small.en, then medium.en as a second listener when the first
hears different words) and compares it with its script word for word. A piece whose words differ is asked for again
(audio/redo/), up to MAX_TAKE takes. The pick for each piece is written to audio/chunks/<piece>.pick.json."""
import glob, json, os, sys, time
import wave
import numpy as np
from faster_whisper import WhisperModel
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import words as W
ROOT = '/tmp/claude-0/s/497655249612/scratchpad/ch-slides'; A = f'{ROOT}/audio'
MODELS = '/tmp/claude-0/s/497655249612/scratchpad/asr-models'
MAX_TAKE = 3
small = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=2, download_root=MODELS)
medium = None
def available_mb():
    for line in open('/proc/meminfo'):
        if line.startswith('MemAvailable'): return int(line.split()[1]) // 1024
# The first listener writes "here's" for a clearly spoken "here is" (the word lasts 0.7 seconds in one piece). So a piece
# that differs is heard a second time by the same listener after a few plain sentences in full forms, none of them from
# the course, which tells it to write what it hears without shortening. It still writes other words as it hears them.
FULL_FORMS = 'It is not here. You are right. They do not know. We will see. That is all. I am sure. He has not.'
def hear(model, path, prompt=None):
    with wave.open(path) as f:
        rate = f.getframerate(); assert f.getsampwidth() == 2 and f.getnchannels() == 1
        w = np.frombuffer(f.readframes(f.getnframes()), dtype='<i2').astype('float32') / 32768
    if rate != 16000:
        n = int(len(w) * 16000 / rate); w = np.interp(np.linspace(0, len(w) - 1, n), np.arange(len(w)), w).astype('float32')
    segs, _ = model.transcribe(w, language='en', beam_size=5, word_timestamps=True, condition_on_previous_text=False, vad_filter=False, initial_prompt=prompt)
    text, ws = '', []
    for s in segs:
        text += s.text
        ws += [[x.word.strip(), round(x.start, 2), round(x.end, 2)] for x in (s.words or [])]
    return text.strip(), ws
def check(script, heard):
    d = W.diffs(script, heard)
    if not d and 'ADA' in script and 'ADA' not in heard and 'A.D.A' not in heard: d = [{'script': 'ADA', 'heard': 'not spelled out'}]
    return d
print('listener ready', flush=True)
while True:
    todo = sorted(p for p in glob.glob(f'{A}/chunks/*-t[0-9].wav') if not os.path.exists(p[:-4] + '.asr.json') and os.path.exists(p[:-4] + '.json'))
    if not todo:
        if os.path.exists(f'{A}/GEN_DONE') and not glob.glob(f'{A}/redo/*.json'): break
        time.sleep(4); continue
    for path in todo:
        meta = json.load(open(path[:-4] + '.json')); h, take, script = meta['h'], meta['take'], meta['text']
        heard, ws = hear(small, path); d = check(script, heard); who = 'small.en'; heard2 = None
        if d:
            heard_full, ws_full = hear(small, path, FULL_FORMS); d_full = check(script, heard_full)
            if not d_full: d, ws, who, heard2 = [], ws_full, 'small.en, second hearing', heard_full
        if d:
            if medium is None and not os.environ.get('NO_MEDIUM') and available_mb() > 2500:
                medium = WhisperModel('medium.en', device='cpu', compute_type='int8', cpu_threads=2, download_root=MODELS)
            if medium is not None:
                heard2, ws2 = hear(medium, path); d2 = check(script, heard2)
                if not d2: d, ws, who = [], ws2, 'medium.en'
                elif len(d2) < len(d): d, ws, who = d2, ws2, 'medium.en'
        json.dump({'h': h, 'take': take, 'match': not d, 'listener': who, 'heard': heard, 'heard_medium': heard2, 'diffs': d, 'words': ws}, open(path[:-4] + '.asr.json', 'w'), ensure_ascii=False)
        pick = f'{A}/chunks/{h}.pick.json'
        if os.path.exists(pick) and json.load(open(pick)).get('match'):
            pass                                  # an earlier take already holds the words
        elif not d:
            json.dump({'h': h, 'take': take, 'match': True, 'takes': take + 1}, open(pick, 'w'))
        elif take + 1 < MAX_TAKE:
            json.dump({'h': h, 'text': script, 'take': take + 1}, open(f'{A}/redo/{h}.json', 'w'), ensure_ascii=False)
        else:
            takes = [json.load(open(p)) for p in sorted(glob.glob(f'{A}/chunks/{h}-t[0-9].asr.json'))]
            best = min(takes, key=lambda t: (sum(len((x['script'] + ' ' + x['heard']).split()) for x in t['diffs']), t['take']))
            json.dump({'h': h, 'take': best['take'], 'match': not best['diffs'], 'takes': len(takes), 'diffs': best['diffs']}, open(pick, 'w'), ensure_ascii=False)
        print(f"{h} t{take} {'match' if not d else 'DIFFERS ' + json.dumps(d, ensure_ascii=False)} ({who})", flush=True)
print('ALL_DONE', flush=True)
