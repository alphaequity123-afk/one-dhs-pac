"""Master an explicitly selected set of verified takes with separate composite provenance.

Never rewrites original render bindings or represents the assembly as a fresh engine render.
Creates a local review candidate; word review and publication remain separate.
"""
import argparse
import importlib
import json
import shutil
import subprocess
import sys
from pathlib import Path
from recording_sources import digest, read, selected_rows, sha, validate_source


def write(path, value):
    Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--selection', required=True, type=Path)
    p.add_argument('--profile', required=True, type=Path)
    p.add_argument('--engine', required=True, type=Path)
    p.add_argument('--output', required=True, type=Path)
    args = p.parse_args()
    spec, profile = read(args.selection), read(args.profile)
    assert profile['profileId'] == 'one-dsd-selected-preview-podcast-voices-v1' and profile['locked']
    plan = read(spec['dialogue'])
    sources = {key: validate_source(value, profile) for key, value in spec['sources'].items()}
    assert sources
    for source in sources.values():
        for name, expected in source['binding']['inputs']['engine'].items():
            assert sha(args.engine / name) == expected, 'Selected mastering engine differs from source renderer'
    rows = selected_rows(plan, spec['selection'], sources)
    assert not args.output.exists(), 'Preserve the existing candidate; use a new output directory'
    args.output.mkdir(parents=True)
    work = args.output / 'assembly-work'
    balanced = work / 'balanced_turns'
    balanced.mkdir(parents=True)
    for row in rows:
        target = balanced / f"{row['index']:04d}_{row['host']}.wav"
        shutil.copyfile(row['balanced'], target)
        assert sha(target) == row['balancedSha256']
    inputs = {'schema': 'selected-voice-composite-v1', 'profile': profile, 'dialogue': plan,
              'sources': {key: {'spec': value['spec'], 'files': value['files'], 'fingerprint': value['fingerprint']}
                          for key, value in sources.items()},
              'selection': spec['selection'],
              'turns': rows, 'assemblerSha256': sha(__file__)}
    fingerprint = digest(inputs)
    provenance = args.output / 'assembly-provenance.json'
    write(provenance, {'fingerprint': fingerprint, 'inputs': inputs,
                       'publicationApproved': False, 'kind': 'selected-voice-composite-v1'})
    checkpoint = work / 'assembly-checkpoint.json'
    report = {'status': 'assembled_from_verified_renders', 'profileId': profile['profileId'],
              'fingerprint': fingerprint, 'completedTurns': len(rows), 'totalTurns': len(rows), 'turns': rows}
    write(checkpoint, report)
    # Import only after checking the exact engine files recorded by each source render.
    sys.path.insert(0, str(args.engine.resolve()))
    pipeline = importlib.import_module('pipeline')
    paths = pipeline.RuntimePaths(work, work / 'unused_raw', balanced, work / 'mastering', checkpoint, args.output)
    manifest = pipeline.master(profile, plan, report, paths, spec.get('outputBase', 'reviewed_assembly'))
    manifest.update({'provenanceKind': 'selected-voice-composite-v1',
                     'assemblyProvenance': str(provenance.resolve()),
                     'assemblyProvenanceSha256': sha(provenance),
                     'fingerprintKind': 'assembly_inputs_not_engine_render',
                     'publicationStatus': 'local_candidate_pending_word_and_delivery_review'})
    manifest_path = args.output / (pipeline.safe_slug(spec.get('outputBase', 'reviewed_assembly')) + '_manifest.json')
    write(manifest_path, manifest)
    verifier = importlib.import_module('verify')
    wav_probe, mp3_probe = verifier.probe(Path(manifest['wav'])), verifier.probe(Path(manifest['mp3']))
    w, m = wav_probe['streams'][0], mp3_probe['streams'][0]
    assert (w['codec_name'], w['sample_rate'], w['channels'], w['bits_per_sample']) == ('pcm_s24le', '48000', 2, 24)
    assert (m['codec_name'], m['sample_rate'], m['channels'], m['bit_rate']) == ('mp3', '48000', 2, '192000')
    for file in ('wav', 'mp3'):
        subprocess.run(['ffmpeg', '-hide_banner', '-v', 'error', '-nostdin', '-i', manifest[file], '-f', 'null', '-'], check=True)
    loudness = verifier.integrated_loudness(Path(manifest['wav']))
    assert -18 <= loudness['integratedLufs'] <= -14 and loudness['truePeakDbtp'] <= -1
    verification = {'status': 'passed', 'scope': 'Composite source, identity, format, complete decode and loudness only',
                    'provenanceKind': manifest['provenanceKind'], 'profileId': profile['profileId'],
                    'fingerprint': fingerprint, 'wavSha256': manifest['wavSha256'], 'mp3Sha256': manifest['mp3Sha256'],
                    'passesSourceAndIdentityVerification': True, 'passesFormat': True, 'passesLoudness': True,
                    'wavProbe': wav_probe, 'mp3Probe': mp3_probe, 'loudness': loudness,
                    'publicationApproved': False, 'wordReviewStatus': 'pending'}
    write(args.output / 'assembly-verification.json', verification)
    print(json.dumps({'manifest': str(manifest_path), 'turns': len(rows),
                      'retakes': sum(r['sourceIndex'] != r['index'] for r in rows), 'publicationApproved': False}))


if __name__ == '__main__':
    main()
