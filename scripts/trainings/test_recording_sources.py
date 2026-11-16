import copy
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from recording_sources import selected_rows, sha


class TakeSelectionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        raw, balanced = root / 'raw.wav', root / 'balanced.wav'
        raw.write_bytes(b'fixture-raw-audio'); balanced.write_bytes(b'fixture-balanced-audio')
        self.turn = {'index': 11, 'host': 'host2', 'text': 'She has asked about seeking advice.'}
        self.plan = {'turns': [self.turn]}
        self.row = {'index': 1011, 'host': 'host2', 'transcriptText': self.turn['text'],
                    'raw': str(raw), 'balanced': str(balanced)}
        self.audit = {'expected': self.turn['text'], 'host': 'host2',
                      'binding': {'audioSha256': sha(raw),
                                  'textSha256': hashlib.sha256(self.turn['text'].encode()).hexdigest(),
                                  'voiceFingerprint': 'verified-retake-source'}}
        self.audit_path = root / '1011.json'
        self.audit_path.write_text(json.dumps(self.audit), encoding='utf8')
        self.sources = {'retake': {'spec': {'audit': str(root)}, 'fingerprint': 'verified-retake-source',
                                   'checkpoint': {'turns': [self.row]}}}
        self.selection = [{'index': 11, 'source': 'retake', 'takeIndex': 1011}]

    def test_preserves_separate_source_identity_and_index(self):
        result = selected_rows(self.plan, self.selection, self.sources)[0]
        self.assertEqual(result['index'], 11)
        self.assertEqual(result['sourceIndex'], 1011)
        self.assertEqual(result['sourceFingerprint'], 'verified-retake-source')
        self.assertEqual(self.row['index'], 1011)

    def test_rejects_changed_words_or_substituted_speaker(self):
        for field, value in [('transcriptText', 'She is asked about seeking advice.'), ('host', 'host1')]:
            with self.subTest(field=field):
                sources = copy.deepcopy(self.sources)
                sources['retake']['checkpoint']['turns'][0][field] = value
                with self.assertRaises(AssertionError):
                    selected_rows(self.plan, self.selection, sources)

    def test_rejects_missing_or_duplicate_canonical_turn(self):
        for selection in [[], self.selection + self.selection]:
            with self.assertRaises(AssertionError):
                selected_rows(self.plan, selection, self.sources)

    def test_rejects_audit_from_different_audio_or_render(self):
        for field in ['audioSha256', 'textSha256', 'voiceFingerprint']:
            with self.subTest(field=field):
                audit = copy.deepcopy(self.audit)
                audit['binding'][field] = 'different'
                self.audit_path.write_text(json.dumps(audit), encoding='utf8')
                with self.assertRaises(AssertionError):
                    selected_rows(self.plan, self.selection, self.sources)


if __name__ == '__main__':
    unittest.main()
