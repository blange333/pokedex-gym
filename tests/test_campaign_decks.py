import json
import unittest
from collections import Counter
from pathlib import Path


DATA_DIR = Path(__file__).resolve().parent.parent / "data"
VALID_AI = ["latwy", "sredni", "normalny", "trudny"]
AI_RANK = {lvl: idx for idx, lvl in enumerate(VALID_AI)}
EXPECTED_DECK_IDS = {
    "ct-fire-1", "ct-fire-2", "ct-fire-3",
    "ct-elec-1", "ct-elec-2", "ct-elec-3",
    "ct-dark-1", "ct-dark-2", "ct-dark-3",
    "ct-dragon-1", "ct-dragon-2", "ct-dragon-3",
    "ct-water-1", "ct-water-2", "ct-water-3",
    "ct-grass-1", "ct-grass-2", "ct-grass-3",
    "ct-psychic-1", "ct-psychic-2", "ct-psychic-3",
    "ct-fighting-1", "ct-fighting-2", "ct-fighting-3",
    "ct-league-1", "ct-league-2", "ct-league-3",
    "ct-johto-1", "ct-johto-2", "ct-johto-3",
}


def load_card_index():
    cards_data = json.loads((DATA_DIR / "cards.json").read_text(encoding="utf-8"))
    sets_code_to_id = {v["c"]: k for k, v in cards_data["sets"].items()}
    by_print = {}
    by_name = {}
    for card in cards_data["cards"]:
        by_name.setdefault(card["n"], []).append(card)
        for p in card.get("prints", []):
            num_norm = p["n"].lstrip("0") or "0"
            by_print[(p["s"], p["n"])] = card
            by_print[(p["s"], num_norm)] = card
    return sets_code_to_id, by_print, by_name


def resolve_card(entry, sets_code_to_id, by_print, by_name):
    qty, name, set_code, num = entry
    sid = sets_code_to_id.get(set_code, set_code.lower())
    num_norm = str(num).lstrip("0") or "0"
    card = by_print.get((sid, num_norm))
    if card and card["n"] == name:
        return card
    if f"Basic {name}" in by_name:
        return by_name[f"Basic {name}"][0]
    if set_code == "MEE" and name.endswith(" Energy") and f"Basic {name}" in by_name:
        return by_name[f"Basic {name}"][0]
    return None


def is_ace_spec(card):
    return any(p.get("r") == "ACE SPEC Rare" for p in card.get("prints", []))


def compute_stats(deck_list, sets_code_to_id, by_print, by_name):
    total = basics = ex_count = supporters = items = tools = stadiums = energy = ace_specs = 0
    by_card_name = Counter()
    unresolved = []
    present_names = set()
    evolutions = []

    for entry in deck_list:
        qty, name, set_code, num = entry
        if not isinstance(qty, int) or qty <= 0:
            unresolved.append((entry, "invalid_qty"))
            continue
        card = resolve_card(entry, sets_code_to_id, by_print, by_name)
        if card is None:
            unresolved.append((entry, "not_found_in_cards_json"))
            continue
        total += qty
        canonical = card["n"]
        present_names.add(canonical)
        if not card.get("basicE"):
            by_card_name[canonical] += qty
        if is_ace_spec(card):
            ace_specs += qty
        cat = card.get("c")
        sub = card.get("sub")
        if cat == "P":
            if sub == "Basic":
                basics += qty
            elif sub in ("Stage1", "Stage2"):
                evolutions.append((canonical, sub, card.get("ev")))
            if card.get("ex"):
                ex_count += qty
        elif cat == "T":
            if sub == "Supporter":
                supporters += qty
            elif sub == "Item":
                items += qty
            elif sub == "Tool":
                tools += qty
            elif sub == "Stadium":
                stadiums += qty
        elif cat == "E":
            energy += qty

    over_four = {nm: cnt for nm, cnt in by_card_name.items() if cnt > 4}
    has_rare_candy = "Rare Candy" in present_names
    broken_evos = []
    for nm, sub, ev_from in evolutions:
        if ev_from and ev_from not in present_names:
            if not (sub == "Stage2" and has_rare_candy):
                broken_evos.append((nm, sub, ev_from))

    return {
        "total": total,
        "basics": basics,
        "ex": ex_count,
        "sup": supporters,
        "item": items,
        "consistency": supporters + items,
        "tool": tools,
        "stadium": stadiums,
        "energy": energy,
        "ace": ace_specs,
        "unresolved": unresolved,
        "over_four": over_four,
        "broken_evos": broken_evos,
    }


class TestCampaignDecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sets_code_to_id, cls.by_print, cls.by_name = load_card_index()
        cls.campaign = json.loads((DATA_DIR / "campaign.json").read_text(encoding="utf-8"))
        cls.talie = json.loads((DATA_DIR / "campaign-talie.json").read_text(encoding="utf-8"))
        cls.deck_map = {d["id"]: d for d in cls.talie["decks"]}

    def _groups(self, johto=True):
        groups = [(g["id"], g["steps"]) for g in self.campaign["gyms"]]
        groups.append(("league", self.campaign["league"]["steps"]))
        if johto:
            groups.append(("johto", self.campaign["johto"]["steps"]))
        return groups

    def test_all_expected_deck_ids_present_and_linked(self):
        self.assertEqual(set(self.deck_map.keys()), EXPECTED_DECK_IDS)
        linked = set()
        for _, steps in self._groups():
            for step in steps:
                self.assertIn(step["deck"], self.deck_map, f"Missing deck for {step['id']}")
                linked.add(step["deck"])
        self.assertEqual(linked, EXPECTED_DECK_IDS)

    def test_all_decks_legal_in_pro_and_junior(self):
        for deck_id, deck in self.deck_map.items():
            for mode in ("list", "listJunior"):
                with self.subTest(deck=deck_id, mode=mode):
                    self.assertIn(mode, deck)
                    st = compute_stats(deck[mode], self.sets_code_to_id, self.by_print, self.by_name)
                    self.assertEqual(st["unresolved"], [], f"{deck_id}/{mode} unresolved: {st['unresolved']}")
                    self.assertEqual(st["total"], 60, f"{deck_id}/{mode} has {st['total']} cards")
                    self.assertEqual(st["over_four"], {}, f"{deck_id}/{mode} >4 copies: {st['over_four']}")
                    self.assertLessEqual(st["ace"], 1, f"{deck_id}/{mode} has {st['ace']} ACE SPEC")
                    self.assertGreaterEqual(st["basics"], 6, f"{deck_id}/{mode} has only {st['basics']} Basics")
                    if deck["sala"] != "johto":  # talie turniejowe grają ewolucje kładzione zdolnością (np. Talonflame ex)
                        self.assertEqual(st["broken_evos"], [], f"{deck_id}/{mode} broken evolutions: {st['broken_evos']}")

    def test_no_inversions_and_monotonic_consistency(self):
        for mode in ("list", "listJunior"):
            all_stats = {}
            for group_id, steps in self._groups(johto=False):  # Johto: talie turniejowe, bez zasad stopniowania
                group_stats = []
                for step in steps:
                    deck = self.deck_map[step["deck"]]
                    st = compute_stats(deck[mode], self.sets_code_to_id, self.by_print, self.by_name)
                    group_stats.append((step["id"], st))
                    all_stats[step["id"]] = st

                # Consistency (Supporter + Item) must not drop within any gym/league
                for (id_prev, st_prev), (id_curr, st_curr) in zip(group_stats, group_stats[1:]):
                    with self.subTest(mode=mode, group=group_id, pair=(id_prev, id_curr)):
                        self.assertGreaterEqual(
                            st_curr["consistency"],
                            st_prev["consistency"],
                            f"{id_curr} consistency {st_curr['consistency']} < {id_prev} {st_prev['consistency']}",
                        )

                # Leader (step 3) must not be weaker than step 1 or step 2 in ex or consistency
                leader_id, leader_st = group_stats[-1]
                for step_id, st in group_stats[:-1]:
                    with self.subTest(mode=mode, leader=leader_id, vs=step_id):
                        self.assertGreaterEqual(
                            leader_st["ex"],
                            st["ex"],
                            f"{leader_id} ex={leader_st['ex']} < {step_id} ex={st['ex']}",
                        )
                        self.assertGreaterEqual(
                            leader_st["consistency"],
                            st["consistency"],
                            f"{leader_id} consistency={leader_st['consistency']} < {step_id} {st['consistency']}",
                        )

            # Ash (league-3) should be the strongest deck overall
            ash = all_stats["league-3"]
            for step_id, st in all_stats.items():
                self.assertGreaterEqual(ash["ex"], st["ex"], f"Ash ex < {step_id}")
                self.assertGreaterEqual(ash["consistency"], st["consistency"], f"Ash consistency < {step_id}")

    def test_johto_uses_tournament_decks(self):
        source = json.loads((DATA_DIR / "talie-36-limitless.json").read_text(encoding="utf-8"))["decks"]
        lists = [d["list"] for d in source]
        steps = self.campaign["johto"]["steps"]
        self.assertEqual([s["lvlPro"] for s in steps], ["trudny"] * 3)
        for step in steps:
            self.assertIn(self.deck_map[step["deck"]]["list"], lists, f"{step['id']}: lista spoza talii turniejowych")
            self.assertTrue((DATA_DIR.parent / "img/trainers" / f"{step['id']}.webp").exists())

    def test_ai_difficulty_curve(self):
        used_levels = set()
        for group_id, steps in self._groups():
            junior_ranks = []
            pro_ranks = []
            for step in steps:
                lj = step["lvlJunior"]
                lp = step["lvlPro"]
                self.assertIn(lj, AI_RANK, f"Bad lvlJunior on {step['id']}: {lj}")
                self.assertIn(lp, AI_RANK, f"Bad lvlPro on {step['id']}: {lp}")
                self.assertLessEqual(AI_RANK[lj], AI_RANK[lp], f"{step['id']}: Junior > Pro")
                used_levels.add(lj)
                used_levels.add(lp)
                junior_ranks.append(AI_RANK[lj])
                pro_ranks.append(AI_RANK[lp])
            self.assertEqual(junior_ranks, sorted(junior_ranks), f"{group_id} Junior AI not monotonic")
            self.assertEqual(pro_ranks, sorted(pro_ranks), f"{group_id} Pro AI not monotonic")
        self.assertIn("sredni", used_levels, "Expected 'sredni' (Trener) AI level to be used")


if __name__ == "__main__":
    unittest.main()
