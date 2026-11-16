"""Prepare separately bound selected-voice takes; preserve all original audio and scripts."""
from pathlib import Path
import hashlib
import json

root = Path('output/training-production/cultural-humility')
source = root / 'reviewed-core-dialogue.json'
plan = json.loads(source.read_text(encoding='utf8'))
reasons = {
    5: 'Repeated recognition of that as the; retain source text and obtain a separately auditable take.',
    11: 'Three recognition models report is asked in place of has asked, changing who made the request.',
    17: 'Repeated recognition of staff asks in place of staff ask.',
    26: 'Small and medium recognition report Policy 136 in place of Policy 1436; a policy identifier must be clear.',
}
turns, takes = [], []
for original in plan['turns']:
    if original['index'] not in reasons:
        continue
    # A distinct take index is accepted by the locked engine and uses its unchanged seed rule.
    # No selected profile, pronunciation, source wording or original cache is modified.
    index = 1000 + original['index']
    turns.append({**original, 'index': index})
    takes.append({'index': index, 'originalIndex': original['index'], 'reason': reasons[original['index']],
                  'sourceTextSha256': hashlib.sha256(original['text'].encode()).hexdigest()})
target = root / 'retakes-v1-dialogue.json'
assert not target.exists(), 'Preserve an existing bound retake plan.'
target.write_text(json.dumps({'title': 'Cultural Humility — wording verification takes', 'totalTurns': len(turns),
    'sourcePlanSha256': hashlib.sha256(source.read_bytes()).hexdigest(), 'turns': turns, 'takes': takes,
    'publicationApproved': False, 'assemblyStatus': 'Not selected for the course; verify each take before any assembly.'}, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
print(json.dumps({'target': str(target), 'takes': len(turns), 'originalAudioPreserved': True}))
