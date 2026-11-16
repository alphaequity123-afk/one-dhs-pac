"""Validate selected-voice source renders without changing their engine receipts."""
import hashlib
import json
import math
from pathlib import Path


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':'),
                                    ensure_ascii=False, allow_nan=False).encode()).hexdigest()


def validate_source(spec, profile):
    """Check an entire completed render, not only a selected clip or a success label."""
    assert profile['profileId'] == 'one-dsd-selected-preview-podcast-voices-v1' and profile['locked']
    assert profile['assets']['host1Selected']['sha256'] == 'd8a411fc674f8facbcdedd445a7a5bf219b7c61eefe83875c106bf00eb69a905'
    assert profile['assets']['host2Selected']['sha256'] == '2a51f2b3a97a8d9a102dc4c577a30172cd4590fecd43c099cac6255212a420fc'
    plan = read(spec['dialogue'])
    master = read(spec['manifest'])
    verification = read(spec['verification'])
    checkpoint_path = Path(master['renderCheckpoint'])
    checkpoint = read(checkpoint_path)
    binding = read(checkpoint_path.parent / 'input-binding.json')
    fingerprint = digest(binding['inputs'])
    assert fingerprint == binding['fingerprint'] == master['fingerprint'] == checkpoint['fingerprint']
    assert binding['inputs']['profile'] == profile and binding['inputs']['dialogue'] == plan
    assert master['profileId'] == checkpoint['profileId'] == profile['profileId']
    assert master['profileVersion'] == profile['version'] and master['profileLocked']
    assert verification['status'] == 'passed'
    assert verification['profileId'] == profile['profileId'] and verification['fingerprint'] == fingerprint
    assert verification['passesSourceAndIdentityVerification'] and verification['passesFormat']
    assert verification['passesLoudness'] and verification['passesIntelligibility']
    for name in ('wav', 'mp3'):
        assert sha(master[name]) == master[name + 'Sha256'] == verification[name + 'Sha256']
    assert checkpoint['status'] == 'rendered'
    assert checkpoint['completedTurns'] == len(plan['turns']) == len(checkpoint['turns'])
    assert len({turn['index'] for turn in plan['turns']}) == len(plan['turns'])
    for turn, row in zip(plan['turns'], checkpoint['turns']):
        assert (turn['index'], turn['host'], turn['text']) == (row['index'], row['host'], row['transcriptText'])
        receipt = read(Path(row['raw']).with_suffix('.receipt.json'))
        assert receipt['fingerprint'] == fingerprint and receipt['turn'] == turn
        assert receipt['rawSha256'] == sha(row['raw']) and receipt['balancedSha256'] == sha(row['balanced'])
        score = row['approvedIdentityCosineSimilarity']
        assert math.isfinite(score) and score >= max(.93, profile['generation']['minimumApprovedIdentityCosine'])
    return {'spec': spec, 'plan': plan, 'master': master, 'checkpoint': checkpoint, 'binding': binding,
            'fingerprint': fingerprint,
            'files': {key: {'path': str(Path(spec[key]).resolve()), 'sha256': sha(spec[key])}
                      for key in ('dialogue', 'manifest', 'verification')}}


def selected_rows(plan, selection, sources):
    """Require exact text and speaker for every selected take and all canonical turns."""
    assert len(selection) == len(plan['turns'])
    assert len({s['index'] for s in selection}) == len(selection)
    by_index = {s['index']: s for s in selection}
    rows = []
    for turn in plan['turns']:
        take = by_index[turn['index']]
        source = sources[take['source']]
        matches = [r for r in source['checkpoint']['turns'] if r['index'] == take['takeIndex']]
        assert len(matches) == 1
        row = matches[0]
        assert row['transcriptText'] == turn['text'], 'A retake cannot silently change the script'
        assert row['host'] == turn['host'], 'A retake cannot substitute the other speaker'
        audit_path = Path(source['spec']['audit']) / f"{take['takeIndex']:04d}.json"
        audit = read(audit_path)
        assert audit['expected'] == turn['text'] and audit['host'] == turn['host']
        assert audit['binding']['audioSha256'] == sha(row['raw'])
        assert audit['binding']['textSha256'] == hashlib.sha256(turn['text'].encode()).hexdigest()
        assert audit['binding']['voiceFingerprint'] == source['fingerprint']
        rows.append({**row, 'index': turn['index'], 'sourceIndex': take['takeIndex'],
                     'sourceId': take['source'], 'sourceFingerprint': source['fingerprint'],
                     'auditPath': str(audit_path.resolve()), 'auditSha256': sha(audit_path),
                     'rawSha256': sha(row['raw']), 'balancedSha256': sha(row['balanced'])})
    return rows


def validate_composite(master, profile, plan):
    assert master['provenanceKind'] == 'selected-voice-composite-v1'
    assert sha(master['assemblyProvenance']) == master['assemblyProvenanceSha256']
    provenance = read(master['assemblyProvenance'])
    inputs = provenance['inputs']
    assert inputs['schema'] == provenance['kind'] == master['provenanceKind']
    assert digest(inputs) == provenance['fingerprint'] == master['fingerprint']
    assert inputs['profile'] == profile and inputs['dialogue'] == plan
    sources = {}
    for key, source in inputs['sources'].items():
        for item in source['files'].values():
            assert sha(item['path']) == item['sha256']
        sources[key] = validate_source(source['spec'], profile)
        assert sources[key]['fingerprint'] == source['fingerprint']
    rows = selected_rows(plan, inputs['selection'], sources)
    assert rows == inputs['turns']
    checkpoint = read(master['renderCheckpoint'])
    assert checkpoint['status'] == 'assembled_from_verified_renders'
    assert checkpoint['fingerprint'] == master['fingerprint']
    assert checkpoint['turns'] == rows and checkpoint['completedTurns'] == len(plan['turns'])
    for name in ('wav', 'mp3'):
        assert sha(master[name]) == master[name + 'Sha256']
    return checkpoint


def validate_master(spec, profile):
    """Accept an original render or a verified assembly with the same canonical plan."""
    master = read(spec['manifest'])
    if master.get('provenanceKind') != 'selected-voice-composite-v1':
        return validate_source(spec, profile)
    plan, verification = read(spec['dialogue']), read(spec['verification'])
    checkpoint = validate_composite(master, profile, plan)
    assert master['profileId'] == verification['profileId'] == profile['profileId']
    assert master['profileVersion'] == profile['version'] and master['profileLocked']
    assert verification['status'] == 'passed'
    assert verification['provenanceKind'] == master['provenanceKind']
    assert verification['fingerprint'] == master['fingerprint']
    assert verification['passesSourceAndIdentityVerification'] and verification['passesFormat']
    # Source renders passed their engine checks; composite word review remains separate.
    assert verification['passesLoudness']
    for name in ('wav', 'mp3'):
        assert verification[name + 'Sha256'] == master[name + 'Sha256']
    assert -18 <= verification['loudness']['integratedLufs'] <= -14
    assert verification['loudness']['truePeakDbtp'] <= -1
    assert master['identitySimilarityMinimum'] >= .93
    assert [t['index'] for t in master['turnTimings']] == [t['index'] for t in plan['turns']]
    return {'spec': spec, 'plan': plan, 'master': master, 'checkpoint': checkpoint,
            'fingerprint': master['fingerprint']}
