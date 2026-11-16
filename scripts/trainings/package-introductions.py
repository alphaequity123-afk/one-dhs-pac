"""Prepare 22 local role-recording candidates; never publish or mark a role recording ready."""
import argparse
import json
import shutil
import subprocess
from pathlib import Path
from recording_captions import align_words, caption_cues, vtt
from recording_sources import read, sha, validate_master


def write(path, data):
    Path(path).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


def run(args):
    subprocess.run([str(a) for a in args], check=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--manifest', type=Path, required=True)
    p.add_argument('--verification', type=Path, required=True)
    p.add_argument('--profile', type=Path, required=True)
    p.add_argument('--audit', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    p.add_argument('--ffmpeg', default='ffmpeg')
    p.add_argument('--encode', action='store_true')
    args = p.parse_args()
    root = Path('output/training-production/role-introductions')
    plan_path = root / 'reviewed-dialogue.json'
    profile = read(args.profile)
    source = validate_master({'dialogue': plan_path, 'manifest': args.manifest, 'verification': args.verification}, profile)
    plan, master = source['plan'], source['master']
    turns = {row['index']: row for row in source['checkpoint']['turns']}
    times = {row['index']: row for row in master['turnTimings']}
    layout = {row['index']: row for row in read(root / 'slide-layout-report.json')}
    assert len(plan['introductions']) == len(turns) == 22
    bindings = {'planSha256': sha(plan_path), 'masterSha256': master['wavSha256'], 'profileSha256': sha(args.profile)}
    args.output.mkdir(parents=True, exist_ok=True)
    if (args.output / 'binding.json').exists():
        assert read(args.output / 'binding.json') == bindings, 'Preserve the earlier bound candidate'
    write(args.output / 'binding.json', bindings)
    offset = profile['timing']['introMusicLeadMs'] / 1000 + .005
    candidates = []
    for intro in plan['introductions']:
        index = intro['index']; row = turns[index]
        training = read(Path('data/trainings/built') / (intro['course'] + '.json'))
        sim = next(s for s in training['simulations'] if s['version'] == intro['version'])
        assert sim['intro'] == row['transcriptText'] and sim['intro_by'] == intro['figure']
        assert sha(Path('public/images/learning-guides') / (intro['figure'] + '.png')) == intro['portraitSha256']
        frame = root / 'slides' / f'{index}.png'
        assert sha(frame) == layout[index]['frameSha256']
        assert layout[index]['textSha256'] == intro['textSha256'] and layout[index]['figure'] == intro['figure']
        audit_path = Path(row['auditPath']) if 'auditPath' in row else args.audit / f'{index:04d}.json'
        if 'auditSha256' in row:
            assert sha(audit_path) == row['auditSha256']
        audit = read(audit_path)
        assert audit['expected'] == sim['intro'] and audit['binding']['textSha256'] == intro['textSha256']
        assert audit['binding']['audioSha256'] == sha(row['raw'])
        assert audit['binding']['voiceFingerprint'] == row.get('sourceFingerprint', source['fingerprint'])
        t0 = times[index]['dialogueStartSeconds'] + offset
        t1 = times[index]['dialogueEndSeconds'] + offset
        # The selected profile has a 280 ms handoff: 120 ms per side cannot include the adjacent voice.
        assert profile['timing']['handoffMs'] >= 240
        start, end = max(0, t0 - .12), t1 + .12
        words, flags = align_words(sim['intro'], audit['words'], row['durationSeconds'])
        cues = [{**cue, 'start': cue['start'] + t0 - start, 'end': cue['end'] + t0 - start}
                for cue in caption_cues(sim['intro'], words)]
        assert cues and cues[-1]['end'] <= end - start
        key = f"{intro['course']}-intro-{intro['version']}"
        folder = args.output / key / 'v1'; folder.mkdir(parents=True, exist_ok=True)
        (folder / 'captions.vtt').write_text(vtt(cues), encoding='utf8')
        (folder / 'transcript.txt').write_text(sim['intro'] + '\n', encoding='utf8')
        write(folder / 'chapters.json', [{'title': 'About this version', 'start': 0}])
        shutil.copyfile(frame, folder / 'poster.png')
        if args.encode:
            base = [args.ffmpeg, '-hide_banner', '-loglevel', 'error', '-nostdin', '-y']
            trim = f'atrim=start={start:.6f}:end={end:.6f},asetpts=PTS-STARTPTS'
            run(base + ['-i', master['wav'], '-af', trim, '-ar', '48000', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '192k', folder / 'audio.mp3'])
            run(base + ['-loop', '1', '-framerate', '24', '-i', frame, '-i', master['wav'],
                        '-filter_complex', f'[1:a]{trim}[audio]', '-map', '0:v', '-map', '[audio]',
                        '-t', f'{end-start:.6f}', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage',
                        '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '2', '-c:a', 'aac', '-b:a', '192k',
                        '-movflags', '+faststart', folder / 'video.mp4'])
            probe = str(Path(args.ffmpeg).with_name('ffprobe' + Path(args.ffmpeg).suffix))
            result = subprocess.run([probe, '-v', 'error', '-show_streams', '-of', 'json', str(folder / 'video.mp4')], check=True, capture_output=True, text=True)
            streams = json.loads(result.stdout)['streams']
            video = next(s for s in streams if s['codec_type'] == 'video')
            audio = next(s for s in streams if s['codec_type'] == 'audio')
            assert (video['width'], video['height'], video['r_frame_rate']) == (3840, 2160, '24/1')
            assert audio['sample_rate'] == '48000' and audio['channels'] == 2
            assert all(abs(float(s['duration']) - (end-start)) <= .08 for s in (video, audio))
            run([args.ffmpeg, '-hide_banner', '-v', 'error', '-nostdin', '-i', folder / 'video.mp4', '-f', 'null', '-'])
        names = ['captions.vtt', 'transcript.txt', 'poster.png', 'chapters.json'] + (['audio.mp3', 'video.mp4'] if args.encode else [])
        candidate = {**intro, 'key': key, 'script': sim['intro'], 'sourceFingerprint': source['fingerprint'],
                     'auditPath': str(audit_path), 'auditSha256': sha(audit_path),
                     'masterStart': start, 'masterEnd': end, 'wordDifferences': flags,
                     'files': [{'name': name, 'sha256': sha(folder / name), 'bytes': (folder / name).stat().st_size} for name in names],
                     'encoded': args.encode, 'publicationApproved': False}
        write(folder / 'review.json', candidate); candidates.append(candidate)
        print(json.dumps({'role': key, 'encoded': args.encode, 'wordDifferences': len(flags)}), flush=True)
    write(args.output / 'review.json', {'binding': bindings, 'candidates': candidates, 'publicationApproved': False})


if __name__ == '__main__':
    main()
