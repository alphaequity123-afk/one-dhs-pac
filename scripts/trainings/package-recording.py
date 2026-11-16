"""Package reviewed training slides with a verified selected-voice master for release review.

This creates local candidates only. It never uploads, marks media ready, or approves ASR mismatches.
"""
import argparse
import hashlib
import json
import shutil
import subprocess
from pathlib import Path
from recording_captions import align_words, caption_cues, vtt


def sha(path):
    with Path(path).open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


def read(path): return json.loads(Path(path).read_text(encoding='utf-8-sig'))
def write(path,data): Path(path).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def run(args): subprocess.run([str(a) for a in args],check=True)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('course',choices=['cultural-humility','psychological-safety'])
    p.add_argument('--manifest',type=Path,required=True)
    p.add_argument('--verification',type=Path,required=True)
    p.add_argument('--profile',type=Path,required=True)
    p.add_argument('--audit',type=Path,required=True)
    p.add_argument('--ffmpeg',default='ffmpeg')
    p.add_argument('--encode',action='store_true')
    args=p.parse_args()
    root=Path('output/training-production')/args.course
    plan=read(root/'reviewed-core-dialogue.json');master=read(args.manifest)
    verification=read(args.verification);profile=read(args.profile)
    training=read(Path('data/trainings/built')/(args.course+'.json'))
    checkpoint=read(master['renderCheckpoint'])
    assert master['profileId']==profile['profileId']=='one-dsd-selected-preview-podcast-voices-v1'
    assert master['profileLocked'] and profile['locked']
    assert profile['assets']['host1Selected']['sha256']=='d8a411fc674f8facbcdedd445a7a5bf219b7c61eefe83875c106bf00eb69a905'
    assert profile['assets']['host2Selected']['sha256']=='2a51f2b3a97a8d9a102dc4c577a30172cd4590fecd43c099cac6255212a420fc'
    assert verification['status']=='passed' and verification['profileId']==profile['profileId']
    assert verification['wavSha256']==master['wavSha256']
    assert verification['mp3Sha256']==master['mp3Sha256']
    assert verification['fingerprint']==master['fingerprint']==checkpoint['fingerprint']
    assert verification['passesSourceAndIdentityVerification'] and verification['passesFormat']
    assert checkpoint['status']=='rendered' and checkpoint['completedTurns']==plan['totalTurns']
    source_binding=read(Path(master['renderCheckpoint']).parent/'input-binding.json')
    fingerprint=hashlib.sha256(json.dumps(source_binding['inputs'],sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode('utf8')).hexdigest()
    assert fingerprint==source_binding['fingerprint']==master['fingerprint']
    assert source_binding['inputs']['profile']==profile and source_binding['inputs']['dialogue']==plan
    assert -18<=verification['loudness']['integratedLufs']<=-14
    assert verification['loudness']['truePeakDbtp']<=-1
    assert master['identitySimilarityMinimum']>=.93
    wav=Path(master['wav']);assert sha(wav)==master['wavSha256']
    assert sha(master['mp3'])==master['mp3Sha256']
    assert len(master['turnTimings'])==len(plan['turns'])==len(checkpoint['turns'])==plan['totalTurns']
    current={s['id']:s for segment in training['segments'] for s in segment['scenes']}
    current[training['closing']['id']]=training['closing']
    for scene,turn in zip(plan['sceneMap'],plan['turns']):
        assert current[scene['id']]['narration']==turn['text'],'Narration changed after recording freeze'
        assert current[scene['id']]['figure']==scene['figure'],'Cast changed after recording freeze'
        assert current[scene['id']]['on_screen']==scene['on_screen'],'Slide points changed after recording freeze'
    offset=profile['timing']['introMusicLeadMs']/1000
    # The locked mastering chain has a 5 ms look-ahead limiter, without latency compensation.
    offset+=.005
    timings={t['index']:(t['dialogueStartSeconds']+offset,t['dialogueEndSeconds']+offset) for t in master['turnTimings']}
    split_segment=training['segments'][3]['id']
    split_index=next(s['index'] for s in plan['sceneMap'] if s['segment']==split_segment)
    split=timings[split_index][0]
    bounds=[(0.,split),(split,float(master['finalDurationSeconds']))]
    destination=root/'release-candidate';destination.mkdir(exist_ok=True)
    binding={'planSha256':sha(root/'reviewed-core-dialogue.json'),'masterSha256':sha(wav),'profileSha256':sha(args.profile)}
    if (destination/'binding.json').exists():assert read(destination/'binding.json')==binding,'Preserve the previous candidate before replacing a bound source'
    write(destination/'binding.json',binding)
    all_flags=[];parts=[]
    layout={r['scene']:r for r in read(root/'slide-layout-report.json')}
    for part_number,(start,end) in enumerate(bounds,1):
        folder=destination/f'v{part_number}';folder.mkdir(exist_ok=True)
        scenes=[s for s in plan['sceneMap'] if (s['index']<split_index)==(part_number==1)]
        cues=[];chapters=[];frames=[];transcript=[f"{plan['title']} — Part {part_number}",''];last_segment=None
        for position,scene in enumerate(scenes):
            index=scene['index'];turn=plan['turns'][index-1];t0,t1=timings[index]
            raw=checkpoint['turns'][index-1]
            audit=read(args.audit/f'{index:04d}.json')
            assert audit['expected']==turn['text'] and audit['binding']['textSha256']==scene['textSha256']
            assert audit['binding']['audioSha256']==sha(raw['raw'])
            assert audit['binding']['voiceFingerprint']==checkpoint['fingerprint']
            words,flags=align_words(turn['text'],audit['words'],raw['durationSeconds'])
            if flags:all_flags.append({'turn':index,'binding':audit['binding'],'mismatches':flags})
            for cue in caption_cues(turn['text'],words):
                cues.append({**cue,'start':cue['start']+t0-start,'end':cue['end']+t0-start})
            if scene['segment']!=last_segment:
                chapters.append({'title':scene['segmentTitle'],'start':round(max(0,t0-start),3)})
                transcript.extend([scene['segmentTitle'],''])
                last_segment=scene['segment']
            transcript.extend([turn['text'],''])
            full=root/'slides'/f'{index:04d}.png'
            assert sha(full)==layout[scene['id']]['frameSha256']
            # Progressive reveals follow the recorded scene interval. Caption cues follow observed words.
            count=max(1,len(scene['on_screen']))
            scene_start=start if position==0 else t0
            scene_end=timings[scenes[position+1]['index']][0] if position+1<len(scenes) else end
            for point in range(count):
                frame=root/'slides'/f'{index:04d}-points-{point+1}.png' if scene['on_screen'] else full
                assert frame.exists()
                a=scene_start if point==0 else t0+(t1-t0)*point/count
                b=scene_end if point+1==count else t0+(t1-t0)*(point+1)/count
                assert b>a
                frames.append({'path':str(frame.resolve()),'duration':round(b-a,6),'sha256':sha(frame)})
        assert cues[-1]['end']<=end-start+.1
        (folder/'captions.vtt').write_text(vtt(cues),encoding='utf8')
        (folder/'transcript.txt').write_text('\n'.join(transcript),encoding='utf8')
        write(folder/'chapters.json',chapters);write(folder/'frames.json',frames)
        shutil.copyfile(root/'slides'/f"{scenes[0]['index']:04d}.png",folder/'poster.png')
        concat=['ffconcat version 1.0']
        for f in frames:
            quoted=f['path'].replace('\\','/').replace("'","'\\''")
            concat.extend([f"file '{quoted}'",'option framerate 24',f"duration {f['duration']:.6f}"])
        concat.append(concat[-3])
        (folder/'frames.ffconcat').write_text('\n'.join(concat)+'\n',encoding='utf8')
        if args.encode:
            base=[args.ffmpeg,'-hide_banner','-loglevel','error','-nostdin','-y']
            trim=f'atrim=start={start:.6f}:end={end:.6f},asetpts=PTS-STARTPTS'
            run(base+['-i',wav,'-af',trim,'-ar','48000','-ac','2','-c:a','libmp3lame','-b:a','192k',folder/'audio.mp3'])
            run(base+['-f','concat','-safe','0','-i',folder/'frames.ffconcat','-i',wav,
                '-filter_complex',f'[1:a]{trim}[audio]','-map','0:v','-map','[audio]',
                '-t',f'{end-start:.6f}','-r','24','-fps_mode','cfr','-c:v','libx264','-preset','veryfast',
                '-tune','stillimage','-crf','20','-pix_fmt','yuv420p','-threads','2','-c:a','aac','-b:a','192k',
                '-movflags','+faststart',folder/'video.mp4'])
        parts.append({'part':part_number,'masterStart':start,'masterEnd':end,'scenes':len(scenes),'captionCues':len(cues),
                      'files':[{'name':name,'sha256':sha(folder/name)} for name in ['captions.vtt','transcript.txt','chapters.json','poster.png']+(['video.mp4','audio.mp3'] if args.encode else [])]})
    write(destination/'review.json',{'binding':binding,'parts':parts,'wordDifferences':all_flags,'encoded':args.encode,
        'publicationApproved':False,'remainingReview':['Resolve every word difference against the audio and source.','Inspect decoded video, audio, captions, chapter seeking and both part boundaries.','Verify upload bytes and live delivery before marking media ready.']})
    print(json.dumps({'parts':parts,'turnsRequiringWordReview':len(all_flags),'publicationApproved':False}))

if __name__=='__main__':main()
