import unittest
from recording_captions import align_words, caption_cues, vtt

class RecordingCaptionsTests(unittest.TestCase):
    def test_real_pause_is_preserved(self):
        text='Ask first. Then listen.'
        observed=[dict(word=w,start=s,end=e) for w,s,e in [('Ask',.3,.6),('first.',.7,1),('Then',4,4.3),('listen.',4.4,4.9)]]
        aligned,flags=align_words(text,observed,5)
        cues=caption_cues(text,aligned)
        self.assertEqual(flags,[])
        self.assertEqual([(c['start'],c['end']) for c in cues],[(.3,1),(4,4.9)])
        self.assertIn('00:00:04.000 --> 00:00:04.900',vtt(cues))
    def test_omission_cannot_silently_pass(self):
        aligned,flags=align_words('Do not disclose.',[dict(word='Do',start=0,end=.2),dict(word='disclose.',start=.5,end=1)],1)
        self.assertEqual(flags[0]['expected'],'not')
        self.assertTrue(all(w['end']>=w['start'] for w in aligned))
    def test_source_names_and_hyphens_survive(self):
        text='Murray-García described self-examination.'
        observed=[dict(word=w,start=i,end=i+.8) for i,w in enumerate(['Murray','Garcia','described','self','examination'])]
        aligned,flags=align_words(text,observed,5)
        cues=caption_cues(text,aligned)
        self.assertEqual(flags,[])
        self.assertEqual(' '.join(c['text'].replace('\n',' ') for c in cues),text)
    def test_bad_timestamps_are_rejected(self):
        with self.assertRaises(ValueError):align_words('A word',[dict(word='A',start=3,end=2)],4)
        with self.assertRaises(ValueError):align_words('A word',[dict(word='A',start=0,end=9)],4)

if __name__=='__main__': unittest.main()
