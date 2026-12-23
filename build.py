#!/usr/bin/env python3
"""Sklada index.html z src/ (tylko stdlib). Uzycie: build.py [--target pages|homelab|all] [--check]"""
import argparse, hashlib, json, re, shutil, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"; DIST = ROOT / "dist"
NODE_FALLBACK = Path.home() / ".nvm/versions/node/v22.23.5/bin/node"

def die(msg, rc=1):
    print("BŁĄD:", msg, file=sys.stderr); sys.exit(rc)

def build(target):
    man = json.loads((SRC / "manifest.json").read_text(encoding="utf-8"))
    if target == "homelab":
        die("target homelab: krok 1.3 niezrobiony", 2)
    flags = man["targets"][target]
    def on(fl):
        return all(flags.get(f.lstrip("!"), False) != f.startswith("!") for f in fl)
    html = (SRC / man["template"]).read_bytes()
    for slot, entries in man["slots"].items():
        parts = []
        for e in entries:
            path, fl = (e, []) if isinstance(e, str) else (e["path"], e.get("flags", []))
            if on(fl): parts.append((SRC / path).read_bytes())
        tok = ("{{%s}}" % slot).encode()
        if html.count(tok) != 1: die("slot %s: %d wystąpień" % (slot, html.count(tok)))
        html = html.replace(tok, b"".join(parts))
    if re.search(rb"\{\{(CSS_\d+|JS\d)\}\}", html): die("niewypełniony slot")
    out = DIST / target / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True); out.write_bytes(html)
    return out

def node_check(out):
    node = shutil.which("node") or (str(NODE_FALLBACK) if NODE_FALLBACK.exists() else None)
    if not node: die("brak node (node --check)")
    text = out.read_text(encoding="utf-8")
    blocks = re.findall(r"<script(?:\s[^>]*)?>(.*?)</script>", text, re.S)
    tmp = DIST / "_check"; tmp.mkdir(parents=True, exist_ok=True)
    for i, b in enumerate(blocks, 1):
        f = tmp / ("blok%d.js" % i); f.write_text(b, encoding="utf-8")
        r = subprocess.run([node, "--check", str(f)], capture_output=True, text=True)
        if r.returncode: die("node --check blok %d:\n%s" % (i, r.stderr[:600]))
    shutil.rmtree(tmp)
    print("node --check: %d bloków script OK" % len(blocks))

def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--target", choices=["pages", "homelab", "all"], default="pages")
    ap.add_argument("--check", action="store_true", help="porównaj dist/pages/index.html z index.html w korzeniu repo")
    a = ap.parse_args()
    targets = ["pages", "homelab"] if a.target == "all" else [a.target]
    for t in targets:
        out = build(t); print("zbudowano", out.relative_to(ROOT), sha(out)[:16])
        node_check(out)
    if a.check:
        p = DIST / "pages" / "index.html"
        if not p.exists(): build("pages")
        s1, s2 = sha(p), sha(ROOT / "index.html")
        if s1 != s2: die("--check: dist/pages/index.html != index.html (%s vs %s)" % (s1[:12], s2[:12]), 1)
        print("--check OK", s1)
main()
