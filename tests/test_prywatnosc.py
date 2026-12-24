#!/usr/bin/env python3
"""Prywatność celów Pages (pages-live, pages, pages-cf11) zbudowanych do dist/.

Uruchom po `python3 build.py --target all`:  python3 tests/test_prywatnosc.py
  BASELINE_INDEX=plik  baza porównania adresów (domyślnie index.html z origin/main, a bez niego z HEAD)
  KONTA_DIR=katalog    gdyby istniał dane/konta/ (domyślnie ./dane/konta): jego teksty nie mogą trafić do Pages
Adresy wewnętrzne liczą się tylko jeśli ich NIE ma w bazie (obecny index.html); tokeny i dane kont nigdy.
Test nie zawiera prawdziwych sekretów: próbki w testach detektora składane są z fragmentów w pamięci.
"""
import json, os, re, subprocess, sys, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CELE_PAGES = ["pages-live", "pages", "pages-cf11"]

ADRESY = {
    "ts.net": re.compile(r"[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.ts\.net\b"),
    "192.168": re.compile(r"(?<![\d.])192\.168\.\d{1,3}\.\d{1,3}"),
    "100.x": re.compile(r"(?<![\d.])100\.\d{1,3}\.\d{1,3}\.\d{1,3}(?![\d])"),
    "10.x": re.compile(r"(?<![\d.])10\.\d{1,3}\.\d{1,3}\.\d{1,3}(?![\d])"),
    "172.16-31": re.compile(r"(?<![\d.])172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}(?![\d])"),
}
TOKENY = {
    "github": re.compile(r"gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}"),
    "aws": re.compile(r"AKIA[0-9A-Z]{16}"),
    "klucz-prywatny": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY"),
    "slack": re.compile(r"xox[abprs]-[A-Za-z0-9-]{10,}"),
    "sk-": re.compile(r"(?<![A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}"),
    "jwt": re.compile(r"eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}"),
    "bearer": re.compile(r"Bearer\s+[A-Za-z0-9._~+/-]{24,}"),
    "cloudflare": re.compile(r"CLOUDFLARE_API_TOKEN\s*[=:]\s*[A-Za-z0-9_-]{20,}"),
    "przypisanie": re.compile(r"""(?i)\b(?:api[_-]?key|secret|token|passw(?:or)?d|haslo)\b["']?\s*[:=]\s*["'][A-Za-z0-9_\-+/=]{20,}["']"""),
}
SCIEZKA_KONT = re.compile(r"dane/konta")


def adresy(tekst):
    return {(n, m.group(0)) for n, r in ADRESY.items() for m in r.finditer(tekst)}


def tokeny(tekst):
    return {(n, m.group(0)[:12] + "…") for n, r in TOKENY.items() for m in r.finditer(tekst)}


def wartosci_kont(katalog):
    """Teksty (>=12 znaków) z JSON-ów w dane/konta/; pusty zbiór, gdy katalogu nie ma."""
    out = set()
    if not katalog.is_dir():
        return out

    def zbierz(x):
        if isinstance(x, str):
            if len(x) >= 12:
                out.add(x)
        elif isinstance(x, dict):
            for v in x.values():
                zbierz(v)
        elif isinstance(x, list):
            for v in x:
                zbierz(v)
    for p in katalog.rglob("*.json"):
        try:
            zbierz(json.loads(p.read_text(encoding="utf-8")))
        except (OSError, ValueError):
            pass
    return out


def naruszenia(tekst, baza, konta=frozenset()):
    """Lista opisów naruszeń dla zbudowanej strony `tekst` względem bazy `baza`."""
    w = [f"nowy adres wewnętrzny [{n}] {a}" for n, a in sorted(adresy(tekst) - adresy(baza))]
    w += [f"token [{n}] {t}" for n, t in sorted(tokeny(tekst))]
    if SCIEZKA_KONT.search(tekst):
        w.append("odwołanie do ścieżki dane/konta")
    w += [f"wartość z dane/konta: {v[:4]}…" for v in sorted(konta) if v in tekst]
    return w


def baza_index():
    p = os.environ.get("BASELINE_INDEX")
    if p:
        return Path(p).read_text(encoding="utf-8")
    for ref in ("origin/main", "HEAD"):
        r = subprocess.run(["git", "show", f"{ref}:index.html"], cwd=ROOT, capture_output=True)
        if r.returncode == 0:
            return r.stdout.decode("utf-8")
    raise SystemExit("brak bazy index.html (git show origin/main|HEAD)")


class CelePages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.baza = baza_index()
        cls.konta = wartosci_kont(Path(os.environ.get("KONTA_DIR", ROOT / "dane" / "konta")))

    def test_cele_istnieja(self):
        for c in CELE_PAGES:
            self.assertTrue((ROOT / "dist" / c / "index.html").is_file(), f"brak dist/{c}/index.html (uruchom build.py --target all)")

    def test_brak_wyciekow(self):
        for c in CELE_PAGES:
            t = (ROOT / "dist" / c / "index.html").read_text(encoding="utf-8")
            with self.subTest(cel=c):
                self.assertEqual(naruszenia(t, self.baza, self.konta), [])

    def test_dane_nie_sa_sledzone(self):
        r = subprocess.run(["git", "ls-files", "dane"], cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(r.stdout.strip(), "", "dane/ nie może być w repozytorium")


class Detektor(unittest.TestCase):
    """Kontrolowane błędy: detektor musi je wykrywać (inaczej test prywatności byłby pusty)."""
    BAZA = "<p>host 100.0.0.1 i example.ts.net</p>"

    def test_adresy_nowe_wykryte_stare_nie(self):
        self.assertEqual(naruszenia(self.BAZA, self.BAZA), [])
        for dod in ("x.tail000000.ts.net", "192.168." + "1.20", "100." + "64.1.2", "10." + "0.0.5", "172." + "16.0.9"):
            with self.subTest(dod=dod):
                self.assertTrue(naruszenia(self.BAZA + dod, self.BAZA), dod)

    def test_tokeny(self):
        for p in ("ghp_" + "A" * 30, "github_pat_" + "B" * 30, "AKIA" + "C" * 16, "-----BEGIN " + "RSA PRIVATE KEY",
                  "xoxb-" + "1" * 12, "sk-" + "d" * 24, "Bearer " + "e" * 30,
                  'token: "' + "f" * 24 + '"', "eyJ" + "a" * 10 + ".eyJ" + "b" * 10 + "." + "c" * 10):
            with self.subTest(p=p[:8]):
                self.assertTrue(naruszenia("x " + p, self.BAZA), p[:8])

    def test_konta(self):
        self.assertTrue(naruszenia("fetch('dane/konta/x.json')", self.BAZA))
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "a.json").write_text(json.dumps({"u": {"k": "wartosc-testowa-123456"}}))
            k = wartosci_kont(Path(d))
            self.assertEqual(k, {"wartosc-testowa-123456"})
            self.assertTrue(naruszenia("a wartosc-testowa-123456 b", self.BAZA, k))
            self.assertEqual(naruszenia("nic", self.BAZA, k), [])

    def test_czysty_tekst(self):
        self.assertEqual(naruszenia("<p>wersja 1.100.2 i 3.10.4.5</p>", ""), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
