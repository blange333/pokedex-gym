#!/usr/bin/env python3
"""Szybkie bezprzeglądarkowe testy regresyjne UI polish i ikon SVG."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS_POLISH = ROOT / "src" / "css" / "42-ui-polish-anim.css"
CSS_KONTA = ROOT / "src" / "css" / "41-konta-2b.css"
JS_ICONS = ROOT / "src" / "js" / "00b-ui-icons.js"
JS_GYM_UI = ROOT / "src" / "js" / "15-gym-v2-ui.js"
JS_DIR = ROOT / "src" / "js"


def strip_css_comments_and_strings(text: str) -> str:
    """Usuwa komentarze /* ... */ i stringi '...' / \"...\" (zachowując znaki spoza nich)."""
    pattern = re.compile(r"/\*.*?\*/|\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*'", re.S)
    return pattern.sub("", text)


def extract_css_vars(text: str) -> dict[str, str]:
    clean = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    return {m.group(1): m.group(2).strip() for m in re.finditer(r"(--[a-zA-Z0-9_-]+)\s*:\s*([^;}\n]+)", clean)}


def iter_css_blocks(text: str):
    """Prosty parser zwracający (selektor, ciało) dla płaskich i zagnieżdżonych bloków CSS."""
    clean = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    stack = []
    pos = 0
    for m in re.finditer(r"\{|\}", clean):
        if m.group(0) == "{":
            selector = clean[pos:m.start()].strip()
            stack.append((selector, m.end()))
            pos = m.end()
        else:
            if stack:
                selector, start = stack.pop()
                body = clean[start:m.start()]
                yield selector, body
            pos = m.end()


def resolve_z_index(value: str, css_vars: dict[str, str]) -> int:
    value = value.strip()
    m = re.fullmatch(r"var\(\s*(--[a-zA-Z0-9_-]+)\s*\)", value)
    if m:
        self_val = css_vars.get(m.group(1))
        if self_val is None:
            raise AssertionError(f"Brak definicji zmiennej CSS: {m.group(1)}")
        value = self_val.strip()
    return int(value)


def parse_ui_svg_keys(icons_js: str) -> set[str]:
    m = re.search(r"const\s+UI_SVG\s*=\s*\{(.*?)\};", icons_js, flags=re.S)
    if not m:
        raise AssertionError("Nie znaleziono obiektu UI_SVG w 00b-ui-icons.js")
    body = m.group(1)
    return set(re.findall(r"(?m)^\s*([A-Za-z_][A-Za-z0-9_]*)\s*:", body))


def parse_ui_icon_calls(js_text: str) -> list[str]:
    keys = []
    for m in re.finditer(r"\buiIcon\s*\(([^)]*)\)", js_text):
        args = m.group(1).strip()
        if not args or re.match(r"^name\b", args):
            continue
        # Obsługa prostych literałów oraz wyrażeń warunkowych typu cond ? "volOn" : "volOff"
        keys.extend(re.findall(r"[\"']([A-Za-z_][A-Za-z0-9_]*)[\"']", args))
    return keys


class TestUiPolish(unittest.TestCase):
    def test_strona_publiczna_bez_nazwy_serwera(self):
        html = (Path(__file__).resolve().parents[1] / "index.html").read_text(encoding="utf-8")
        self.assertNotIn("langesrv", html)

    def test_styl_kafelka_nie_psuje_listy(self):
        """Goły selektor .tile w tym pliku nadpisywał siatkę wierszy listy (.trow) i układał je w pion."""
        css = strip_css_comments_and_strings(CSS_POLISH.read_text(encoding="utf-8"))
        zle = [b for b in re.findall(r"(?m)^\.tile\s*\{([^}]*)\}", css) if "display" in b or "flex-direction" in b]
        self.assertEqual(zle, [])

    def test_naglowki_maja_przyciski_wygladu(self):
        """Dzień/noc i ustawienia muszą być w nagłówku każdej zakładki; Retro jest w oknie ustawień."""
        html = (Path(__file__).resolve().parents[1] / "src/template.html").read_text(encoding="utf-8")
        for sekcja in ("gym", "lab", "flow"):
            with self.subTest(sekcja=sekcja):
                m = re.search(rf'<section id="{sekcja}".*?</header>', html, re.S)
                self.assertIsNotNone(m)
                self.assertIn("data-gymtheme", m[0])
                self.assertIn("data-ust", m[0])
        self.assertIn('id="ustBtn"', html)
        self.assertIn("data-ustretro", (Path(__file__).resolve().parents[1] / "src/js/17b-ustawienia.js").read_text(encoding="utf-8"))

    def test_css_braces_balanced(self):
        for path in (CSS_POLISH, CSS_KONTA):
            with self.subTest(file=path.name):
                raw = path.read_text(encoding="utf-8")
                clean = strip_css_comments_and_strings(raw)
                depth = 0
                for idx, ch in enumerate(clean):
                    if ch == "{":
                        depth += 1
                    elif ch == "}":
                        depth -= 1
                        self.assertGreaterEqual(depth, 0, f"Nadmiarowa '}}' w {path.name} na pozycji {idx}")
                self.assertEqual(depth, 0, f"Niezbalansowane klamry '{{}}' w {path.name} (saldo={depth})")

    def test_p0_gb_hpb_no_position_relative(self):
        """Twardy strażnik regresji P0: żaden blok .gb-hpb NIE może mieć position: relative."""
        css = CSS_POLISH.read_text(encoding="utf-8")
        found_gb_hpb = False
        for selector, body in iter_css_blocks(css):
            parts = [p.strip() for p in selector.split(",")]
            if any(re.search(r"\.gb-hpb\s*$", p) for p in parts):
                found_gb_hpb = True
                self.assertIsNone(
                    re.search(r"\bposition\s*:\s*relative\b", body, flags=re.I),
                    f"Regresja P0: blok '{selector}' zawiera position: relative",
                )
        self.assertTrue(found_gb_hpb, "Nie znaleziono bloku .gb-hpb w 42-ui-polish-anim.css")

    def test_z_index_layers_order(self):
        css = CSS_POLISH.read_text(encoding="utf-8")
        gym_js = JS_GYM_UI.read_text(encoding="utf-8")
        css_vars = extract_css_vars(css)

        strip_z = None
        ov_z = None
        for selector, body in iter_css_blocks(css):
            parts = [p.strip() for p in selector.split(",")]
            zm = re.search(r"\bz-index\s*:\s*([^;}\n]+)", body)
            if not zm:
                continue
            val = resolve_z_index(zm.group(1), css_vars)
            if ".gb-strip" in parts:
                strip_z = val
            if ".gb-ov" in parts:
                ov_z = val

        curtain_m = re.search(r'classList\.add\("gb-curtain"\).*?zIndex\s*=\s*["\'](\d+)["\']', gym_js, flags=re.S)
        self.assertIsNotNone(strip_z, "Nie znaleziono z-index dla .gb-strip")
        self.assertIsNotNone(ov_z, "Nie znaleziono z-index dla .gb-ov")
        self.assertIsNotNone(curtain_m, "Nie znaleziono zIndex dla .gb-curtain w 15-gym-v2-ui.js")
        curtain_z = int(curtain_m.group(1))

        self.assertEqual(strip_z, 35)
        self.assertEqual(ov_z, 60)
        self.assertEqual(curtain_z, 65)
        self.assertLess(strip_z, ov_z)
        self.assertLess(ov_z, curtain_z)

    def test_all_ui_icon_keys_exist(self):
        valid_keys = parse_ui_svg_keys(JS_ICONS.read_text(encoding="utf-8"))
        self.assertGreater(len(valid_keys), 0, "UI_SVG jest pusty")

        missing = []
        used_count = 0
        for js_file in sorted(JS_DIR.glob("*.js")):
            if js_file == JS_ICONS:
                continue
            for key in parse_ui_icon_calls(js_file.read_text(encoding="utf-8")):
                used_count += 1
                if key not in valid_keys:
                    missing.append((js_file.name, key))

        self.assertGreater(used_count, 0, "Nie znaleziono żadnych wywołań uiIcon(...) w src/js/*.js")
        self.assertEqual(missing, [], f"Nieznane klucze uiIcon(): {missing}")

    def test_brak_przycisku_edytor_w_naglowku(self):
        """Nagłówek nie ma duplikującego przycisku Edytor (#dkfBtn); zostaje #deckToggle."""
        html = (ROOT / "src" / "template.html").read_text(encoding="utf-8")
        self.assertNotIn('id="dkfBtn"', html)
        self.assertIn('id="deckToggle"', html)

    def test_edytor_desktop_srodkowy_panel(self):
        """W trybie desktopowym edytora panel talii (.deck) jest w środkowej kolumnie, a katalog (.results) w prawej."""
        css = re.sub(
            r"/\*.*?\*/",
            "",
            (ROOT / "src" / "css" / "30-talie-full.css").read_text(encoding="utf-8"),
            flags=re.S,
        )
        top_level_blocks = []
        depth = 0
        pos = 0
        selector = ""
        start = 0
        for m in re.finditer(r"\{|\}", css):
            if m.group(0) == "{":
                if depth == 0:
                    selector = css[pos:m.start()].strip()
                    start = m.end()
                depth += 1
                pos = m.end()
            else:
                depth -= 1
                if depth == 0:
                    top_level_blocks.append((selector, css[start:m.start()]))
                    pos = m.end()

        def bodies_for(target: str) -> list[str]:
            return [
                body
                for sel, body in top_level_blocks
                if any(part.strip() == target for part in sel.split(","))
            ]

        deck_bodies = bodies_for("body.dkfull .deck")
        results_bodies = bodies_for("body.dkfull .results")
        self.assertTrue(deck_bodies, "Nie znaleziono desktopowej reguły body.dkfull .deck w 30-talie-full.css")
        self.assertTrue(results_bodies, "Nie znaleziono desktopowej reguły body.dkfull .results w 30-talie-full.css")
        self.assertTrue(
            any(re.search(r"\bgrid-column\s*:\s*2\b", b) for b in deck_bodies),
            f"Oczekiwano grid-column: 2 dla body.dkfull .deck, znaleziono: {deck_bodies}",
        )
        self.assertTrue(
            any(re.search(r"\bgrid-column\s*:\s*3\b", b) for b in results_bodies),
            f"Oczekiwano grid-column: 3 dla body.dkfull .results, znaleziono: {results_bodies}",
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
