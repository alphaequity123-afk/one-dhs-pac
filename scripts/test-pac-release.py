"""Run with python3 scripts/test-pac-release.py. No network or cloud access."""
import importlib.util
import os
import unittest
from pathlib import Path
from unittest.mock import Mock, patch


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        with patch.dict(os.environ, UNIT="dsd", GITHUB_SHA="abc"):
            spec = importlib.util.spec_from_file_location("pac", Path(__file__).with_name("pac-release.py"))
            self.m = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(self.m)
        m = self.m
        m.env = dict(GITHUB_RUN_ID="1", GITHUB_RUN_ATTEMPT="1", IMAGE="example", PROJECT="gen-lang-client-0102498259")
        m.current = Mock()
        self.active = "old"
        self.routes = []
        def cloud(action, *args):
            if action == "update-traffic" and args[0].startswith("--to-revisions="):
                self.active = args[0].split("=")[1]
                self.routes.append(self.active)
            return {"url": "https://actual-service.run.app", "latestReadyRevisionName": "new", "traffic": [
                {"percent": 100, "revisionName": self.active},
                {"tag": "check-1-1", "url": "https://preview", "revisionName": "new"}]}
        m.cloud = Mock(side_effect=cloud)
        self.real_verify = m.verify
        m.verify = Mock()

    def test_success(self):
        self.m.promote()
        self.assertEqual(self.routes, ["new"])
        self.assertEqual([c.args[0] for c in self.m.verify.call_args_list],
                         ["https://preview", "https://actual-service.run.app", self.m.public])

    def test_wrong_project(self):
        self.m.env["PROJECT"] = "other"
        with self.assertRaisesRegex(RuntimeError, "Unexpected DSD project"):
            self.m.promote()
        self.m.cloud.assert_not_called()

    def test_old_footer(self):
        self.m.read = Mock(side_effect=["abc", 'One DSD Property of Gary Banks <a href="/dsd-equity-practice.html">'])
        with self.assertRaisesRegex(RuntimeError, "footer"):
            self.real_verify(self.m.public)

    def test_failed_preview(self):
        self.m.verify.side_effect = RuntimeError
        with self.assertRaises(RuntimeError):
            self.m.promote()
        self.assertEqual(self.routes, [])

    def test_public_failure(self):
        self.m.verify.side_effect = [None, None, RuntimeError]
        with self.assertRaises(RuntimeError):
            self.m.promote()
        self.assertEqual(self.routes, ["new", "old"])

    def test_superseded(self):
        self.m.current.side_effect = [None, RuntimeError]
        with self.assertRaises(RuntimeError):
            self.m.promote()
        self.assertEqual(self.routes, [])

    def test_split(self):
        with self.assertRaises(RuntimeError):
            self.m.serving({"traffic": [{"percent": 40}, {"percent": 60}]})

    def test_railway_failure(self):
        self.m.github = Mock(return_value={"statuses": [
            {"context": "one-dhs-pac - dsd-web", "state": "failure"}]})
        with self.assertRaises(RuntimeError):
            self.m.railway()
        self.m.verify.assert_not_called()

    def test_missing_lesson_and_wrong_app(self):
        for page in ["One DHS", "One DSD", 'One DSD Gary Banks, Equity and Inclusion Operations Consultant <a href="/dsd-equity-practice.html?v=abc">']:
            self.m.read = Mock(side_effect=["abc", page, "We could not find that page"])
            with self.assertRaises(RuntimeError):
                self.real_verify(self.m.public)

    def test_lesson(self):
        self.m.read = Mock(side_effect=["abc", 'One DSD Gary Banks, Equity and Inclusion Operations Consultant <a href="/dsd-equity-practice.html?v=abc">',
                                        "Equity in practice | What the DHS Equity Policy asks of us"])
        self.real_verify(self.m.public)


if __name__ == "__main__":
    unittest.main()
