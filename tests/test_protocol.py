"""
Checks the exact USB reports the command-line tool sends, using a fake pad.
Run with `python -m unittest discover -s tests`.
"""

import contextlib
import io
import os
import sys
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import program_macropad as pm  # noqa: E402

COMMIT = bytes([0x03, 0xFD, 0xFE, 0xFF])


class FakePad:
    """Records writes and never answers reads."""

    def __init__(self):
        self.sent = []

    def write(self, data):
        self.sent.append(bytes(data))

    def read(self, *_args, **_kwargs):
        return []

    def close(self):
        pass


def run_cli(*args):
    pad = FakePad()
    with mock.patch.object(pm, "open_device", return_value=pad), \
            mock.patch.object(pm.time, "sleep"), \
            mock.patch.object(sys, "argv", ["program_macropad.py", *args]), \
            contextlib.redirect_stdout(io.StringIO()), \
            contextlib.redirect_stderr(io.StringIO()):
        pm.main()
    return pad.sent


class SentReportsTest(unittest.TestCase):
    def check_writes(self, sent):
        self.assertTrue(sent)
        self.assertEqual([r.hex() for r in sent if r[1] == 0xEF], [],
                         "0xEF appears to be the firmware-update command")
        writes = [r for r in sent if r[1] != 0xFA]  # 0xFA only reads
        self.assertEqual(len(writes) % 2, 0)
        for i, report in enumerate(writes):
            self.assertEqual(report.startswith(COMMIT), i % 2 == 1, f"report {i}")

    def test_programming_from_config(self):
        self.check_writes(run_cli("--config", os.path.join(ROOT, "macropad.json")))

    def test_setting_leds(self):
        self.check_writes(run_cli("--led", "blue", "wave"))


if __name__ == "__main__":
    unittest.main()
