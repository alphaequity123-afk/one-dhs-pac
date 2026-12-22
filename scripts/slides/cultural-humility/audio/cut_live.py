"""Cuts the scenes Kelly already reads out of the recording on the page today, by the times of its captions, and listens
to each cut (speech to text) to confirm it holds the scene's words and nothing else. Run with the listener's Python."""
import json, os, subprocess, sys, wave
import numpy as np
from faster_whisper import WhisperModel
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import words as W
ROOT = '/tmp/claude-0/s/497655249612/scratchpad/ch-slides'; A = f'{ROOT}/audio'
MODELS = '/tmp/claude-0/s/497655249612/scratchpad/asr-models'
cut = json.load(open(f'{A}/cut.json'))['cut']; align = json.load(open(f'{A}/live-align.json')); plan = json.load(open(f'{A}/plan.json'))
os.makedirs(f'{A}/cut', exist_ok=True)
small = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=2, download_root=MODELS); medium = None
def hear(model, path):
    with wave.open(path) as f:
        rate = f.getframerate(); w = np.frombuffer(f.readframes(f.getnframes()), dtype='<i2').astype('float32') / 32768
    n = int(len(w) * 16000 / rate); w = np.interp(np.linspace(0, len(w) - 1, n), np.arange(len(w)), w).astype('float32')
    segs, _ = model.transcribe(w, language='en', beam_size=5, word_timestamps=True, condition_on_previous_text=False)
    return ' '.join(s.text.strip() for s in segs)
for key in cut:
    sid = key[len('scene-'):]; a = align[sid]; out = f'{A}/cut/{key}.wav'
    if os.path.exists(out[:-4] + '.json'): continue
    lead = min(0.15, a['gap_before'] / 2); tail = min(0.30, a['gap_after'] / 2) if a['gap_after'] is not None else 0.30
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f"{a['start'] - lead:.3f}", '-to', f"{a['end'] + tail:.3f}", '-i', f"{ROOT}/live/{a['part']}/audio.mp3",
                    '-ac', '1', '-ar', '24000', '-c:a', 'pcm_s16le', out], check=True)
    script = plan['clips'][key]['script']
    heard = hear(small, out); d = W.diffs(script, heard); who = 'small.en'
    if d:
        if medium is None: medium = WhisperModel('medium.en', device='cpu', compute_type='int8', cpu_threads=2, download_root=MODELS)
        heard2 = hear(medium, out); d2 = W.diffs(script, heard2)
        if len(d2) < len(d): d, heard, who = d2, heard2, 'medium.en'
    cues = [{'start': round(c['start'] + lead, 3), 'end': round(c['end'] + lead, 3), 'text': c['text']} for c in a['captions']]
    json.dump({'key': key, 'part': a['part'], 'from': round(a['start'] - lead, 3), 'to': round(a['end'] + tail, 3), 'match': not d, 'diffs': d, 'listener': who, 'heard': heard, 'cues': cues},
              open(out[:-4] + '.json', 'w'), indent=1, ensure_ascii=False)
    print(key, 'match' if not d else 'DIFFERS ' + json.dumps(d, ensure_ascii=False), flush=True)
print('ALL_DONE')
