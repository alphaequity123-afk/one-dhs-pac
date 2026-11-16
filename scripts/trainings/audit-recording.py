"""Audit completed selected-voice turns on CPU; retain word timing and every mismatch for review.

This does not publish audio or replace the locked voice engine's final verification.
"""
import argparse
import difflib
import hashlib
import json
import os
import re
import unicodedata
from pathlib import Path

os.environ.setdefault('HF_HUB_OFFLINE', '1')
os.environ.setdefault('TRANSFORMERS_OFFLINE', '1')

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def tokens(text):
    normalized = unicodedata.normalize('NFKD', text.lower().replace('’', "'"))
    normalized = ''.join(c for c in normalized if not unicodedata.combining(c))
    return re.findall(r"[a-z0-9]+(?:'[a-z0-9]+)?", normalized)

def distance(a, b):
    previous = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        current = [i]
        for j, y in enumerate(b, 1):
            current.append(min(current[-1] + 1, previous[j] + 1, previous[j-1] + (x != y)))
        previous = current
    return previous[-1]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dialogue', type=Path, required=True)
    parser.add_argument('--work', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--model', choices=['base.en', 'small.en', 'medium'], default='base.en')
    args = parser.parse_args()
    dialogue = json.loads(args.dialogue.read_text(encoding='utf-8'))
    checkpoint = json.loads((args.work / 'render_checkpoint.json').read_text(encoding='utf-8'))
    assert checkpoint['profileId'] == 'one-dsd-selected-preview-podcast-voices-v1'
    expected = {t['index']: t for t in dialogue['turns']}
    args.output.mkdir(parents=True, exist_ok=True)
    model = None
    reports = []
    for turn in checkpoint['turns']:
        index = turn['index']
        text = expected[index]['text']
        assert text == turn['transcriptText']
        assert expected[index]['host'] == turn['host']
        raw = Path(turn['raw'])
        receipt = json.loads(raw.with_suffix('.receipt.json').read_text(encoding='utf-8'))
        assert receipt['fingerprint'] == checkpoint['fingerprint']
        assert receipt['turn'] == expected[index]
        assert receipt['rawSha256'] == sha(raw)
        assert turn['approvedIdentityCosineSimilarity'] >= .93
        target = args.output / f'{index:04d}.json'
        binding = {'audioSha256': sha(raw), 'textSha256': hashlib.sha256(text.encode()).hexdigest(),
                   'voiceFingerprint': checkpoint['fingerprint'], 'asrModel': args.model, 'version': 2}
        if target.exists():
            report = json.loads(target.read_text(encoding='utf-8'))
            if report.get('binding') == binding:
                reports.append(report)
                continue
            raise RuntimeError(f'Existing audit differs for turn {index}; preserve it before a new audit.')
        if model is None:
            from faster_whisper import WhisperModel
            model = WhisperModel(args.model, device='cpu', compute_type='int8', cpu_threads=2, local_files_only=True)
        segments, _ = model.transcribe(str(raw), language='en', beam_size=5,
                                      word_timestamps=True, vad_filter=False, condition_on_previous_text=False)
        segments = list(segments)
        heard = ' '.join(s.text.strip() for s in segments)
        a, b = tokens(text), tokens(heard)
        mismatches = [{'operation': op, 'expected': ' '.join(a[i:j]), 'heard': ' '.join(b[k:l]),
                       'expectedRange': [i,j], 'heardRange': [k,l]}
                      for op,i,j,k,l in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes() if op != 'equal']
        rate = distance(a,b) / max(1,len(a))
        report = {'turn': index, 'host': turn['host'], 'binding': binding,
                  'status': 'exact_transcription_match' if not mismatches else 'requires_mismatch_review',
                  'wordErrorRate': rate, 'withinThreePercent': rate <= .03,
                  'expected': text, 'heard': heard, 'mismatches': mismatches,
                  'durationSeconds': turn['durationSeconds'],
                  'segments': [{'start':s.start,'end':s.end,'text':s.text.strip()} for s in segments],
                  'words': [{'start':w.start,'end':w.end,'word':w.word,'probability':w.probability}
                            for s in segments for w in (s.words or [])]}
        target.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        reports.append(report)
        print(json.dumps({'turn':index,'wer':round(rate,4),'mismatches':mismatches}),flush=True)
    summary = {'totalTurns':len(expected),'auditedTurns':len(reports),
               'complete':len(reports)==len(expected),
               'requiresMismatchReview':[r['turn'] for r in reports if r['mismatches']],
               'publicationApproved':False}
    (args.output/'summary.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(summary),flush=True)

if __name__ == '__main__':
    main()
