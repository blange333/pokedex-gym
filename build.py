#!/usr/bin/env python3
"""Składa index.html z src/ (tylko biblioteka standardowa Pythona).

Użycie: build.py [--target CEL|live|all] [--check] [--porownaj PLIK] [--flaga NAZWA=0|1]
  Cele i ich flagi są w src/manifest.json. Cele *-live odtwarzają bajt w bajt strony wdrożone teraz.
  --check      pages-live musi być identyczny z index.html w korzeniu repo
  --porownaj   zbudowany cel musi być identyczny z podanym plikiem
Dyrektywy w src/ (cała linia): /* @if FLAGA */ /* @if !FLAGA */ /* @else */ /* @endif */ /* @include ścieżka */
"""
import argparse, hashlib, json, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
DYR = re.compile(r"^/\* @(if|else|endif|include)(?: ([^ ]+))? \*/$")


def die(msg, rc=1):
    print("BŁĄD:", msg, file=sys.stderr)
    sys.exit(rc)


def czytaj(rel):
    p = (SRC / rel).resolve()
    if not p.is_relative_to(SRC) or not p.is_file():
        die(f"brak pliku src/{rel}")
    with open(p, encoding="utf-8", newline="") as f:
        return f.read()


def warunek(w, flagi, skad):
    n = w.lstrip("!")
    if n not in flagi:
        die(f"{skad}: nieznana flaga {n}")
    return flagi[n] != w.startswith("!")


def przetworz(rel, flagi, stos=()):
    """Zwraca treść pliku po zastosowaniu dyrektyw."""
    if rel in stos:
        die(f"zapętlony @include: {rel}")
    out, ify = [], []   # ify: [aktywny rodzic, warunek, było @else, linia]
    akt = True
    for i, l in enumerate(czytaj(rel).split("\n"), 1):
        m = DYR.match(l.rstrip("\r"))
        if not m:
            if akt:
                out.append(l)
            continue
        k, arg, gdzie = m[1], m[2], f"src/{rel}:{i}"
        if (k in ("if", "include")) != bool(arg):
            die(f"{gdzie}: zła dyrektywa")
        if k == "if":
            w = warunek(arg, flagi, gdzie)
            ify.append([akt, w, False, i])
            akt = akt and w
        elif k == "include":
            if akt:
                t = przetworz(arg, flagi, stos + (rel,))
                if not t.endswith("\n"):
                    die(f"{gdzie}: src/{arg} nie kończy się nową linią")
                out.append(t[:-1])
        else:
            if not ify:
                die(f"{gdzie}: @{k} bez @if")
            if k == "else":
                if ify[-1][2]:
                    die(f"{gdzie}: drugi @else")
                ify[-1][2] = True
                akt = ify[-1][0] and not ify[-1][1]
            else:
                akt = ify.pop()[0]
    if ify:
        die(f"src/{rel}:{ify[-1][3]}: niezamknięty @if")
    return "\n".join(out)


def build(cel, man, nadpisz):
    flagi = {**man["targets"][cel], **nadpisz}
    if flagi.get("fix_fossil2"):  # #16: pełna obsługa skamielin działa na bazie fix_fossil (#5, #6)
        flagi["fix_fossil"] = True
    html = przetworz(man["template"], flagi)
    czesci = {}
    for slot, wpisy in man["slots"].items():
        t = []
        for e in wpisy:
            e = {"path": e} if isinstance(e, str) else e
            if all(warunek(w, flagi, "manifest") for w in e.get("flags", [])):
                t.append(przetworz(e["path"], flagi))
        czesci[slot] = "".join(t)
    uzyte = re.findall(r"^\{\{([A-Z]+[A-Z0-9_]*)\}\}", html, re.M)
    if sorted(uzyte) != sorted(czesci):
        die(f"sloty szablonu i manifestu różnią się: {sorted(set(uzyte) ^ set(czesci))}")
    # jedno przejście: treść modułów nie jest ponownie przeszukiwana
    html = re.sub(r"^\{\{([A-Z]+[A-Z0-9_]*)\}\}", lambda m: czesci[m[1]], html, flags=re.M)
    out = DIST / cel / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(html.encode("utf-8"))
    return out


def node():
    p = shutil.which("node")
    if p:
        return p
    k = sorted((Path.home() / ".nvm/versions/node").glob("v*/bin/node"))
    return str(k[-1]) if k else die("brak node (potrzebny do node --check)")


def sprawdz_js(out):
    bl = re.findall(r"<script(?:\s[^>]*)?>(.*?)</script>", out.read_text(encoding="utf-8"), re.S)
    with tempfile.TemporaryDirectory() as d:
        for i, b in enumerate(bl, 1):
            f = Path(d) / f"blok{i}.js"
            f.write_text(b, encoding="utf-8")
            r = subprocess.run([node(), "--check", str(f)], capture_output=True, text=True)
            if r.returncode:
                die(f"{out.parent.name}: node --check, blok {i}:\n{r.stderr[:600]}")
    return len(bl)


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def main():
    man = json.loads(czytaj("manifest.json"))
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--target", choices=[*man["targets"], "live", "all"], default="live")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--porownaj")
    ap.add_argument("--flaga", action="append", default=[])
    a = ap.parse_args()
    nad = {}
    for f in a.flaga:
        n, _, v = f.partition("=")
        if n not in next(iter(man["targets"].values())) or v not in ("0", "1"):
            die(f"zła --flaga {f}")
        nad[n] = v == "1"
    if (a.check or a.porownaj) and nad:
        die("--check i --porownaj nie łączą się z --flaga")
    cele = list(man["targets"]) if a.target == "all" else [c for c in man["targets"] if c.endswith("-live")] if a.target == "live" else [a.target]
    if a.check and "pages-live" not in cele:
        cele.append("pages-live")
    if a.porownaj and len(cele) != 1:
        die("--porownaj wymaga jednego celu")
    for c in cele:
        out = build(c, man, nad)
        print(f"{c}: {sha(out)[:16]}, skrypty OK: {sprawdz_js(out)}")
    for plik, wz in ([(DIST / "pages-live/index.html", ROOT / "index.html")] if a.check else []) + ([(DIST / cele[0] / "index.html", a.porownaj)] if a.porownaj else []):
        if sha(plik) != sha(wz):
            die(f"{plik.parent.name} != {wz}")
        print(f"identyczne: {plik.parent.name} == {wz}")


if __name__ == "__main__":
    main()
