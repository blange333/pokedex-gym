#!/usr/bin/env python3
"""Pilnuje .github/workflows/*.yml: minimalne uprawnienia, brak sekretów i pull_request_target.
Bez zależności (regexy po tekście), więc działa bez PyYAML."""
import re, sys, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def problemy(tekst):
    b = []
    bez_komentarzy = "\n".join(l.split(" #")[0] if not l.lstrip().startswith("#") else "" for l in tekst.split("\n"))
    if re.search(r"\bpull_request_target\b", bez_komentarzy):
        b.append("pull_request_target")
    if re.search(r"\$\{\{\s*secrets\.", bez_komentarzy) or re.search(r"^\s*secrets\s*:", bez_komentarzy, re.M):
        b.append("użycie secrets")
    m = re.search(r"^permissions:\s*\n((?:[ \t]+\S.*\n?)+)", tekst, re.M)
    if not m:
        b.append("brak permissions na poziomie workflow")
    else:
        linie = [l.strip() for l in m.group(1).strip().split("\n") if l.strip() and not l.strip().startswith("#")]
        if linie != ["contents: read"]:
            b.append(f"permissions inne niż samo contents: read: {linie}")
    if re.search(r"^\s+permissions:\s*\n(?:\s+\w[\w-]*:\s*write)", bez_komentarzy, re.M) or re.search(r":\s*write\b", bez_komentarzy):
        b.append("uprawnienie write")
    if re.search(r"^\s*permissions:\s*(write-all|read-all)", bez_komentarzy, re.M):
        b.append("permissions: *-all")
    return b


class Workflow(unittest.TestCase):
    def test_pliki(self):
        pliki = sorted((ROOT / ".github/workflows").glob("*.y*ml"))
        self.assertTrue(pliki)
        for p in pliki:
            with self.subTest(plik=p.name):
                self.assertEqual(problemy(p.read_text(encoding="utf-8")), [])

    def test_pr_checks_buduje_i_testuje(self):
        t = (ROOT / ".github/workflows/pr-checks.yml").read_text(encoding="utf-8")
        for fraza in ("build.py --target all", "build.py --check", "tests/test_prywatnosc.py", "tests/smoke-load.js", "tests/cover-cf11.js"):
            self.assertIn(fraza, t)

    def test_detektor(self):
        ok = "on:\n  pull_request:\n    branches: [main]\npermissions:\n  contents: read\njobs: {}\n"
        self.assertEqual(problemy(ok), [])
        for zle, co in [
            (ok.replace("pull_request:", "pull_request_target:"), "pull_request_target"),
            (ok + "      - run: echo ${{ secrets.X }}\n", "secrets"),
            (ok.replace("contents: read", "contents: write"), "write"),
            (ok.replace("contents: read", "contents: read\n  pull-requests: read"), "inne"),
            (ok.replace("permissions:\n  contents: read\n", ""), "brak permissions"),
            (ok + "    permissions:\n      issues: write\n", "write job"),
        ]:
            with self.subTest(co=co):
                self.assertTrue(problemy(zle), co)


if __name__ == "__main__":
    unittest.main(verbosity=2)
