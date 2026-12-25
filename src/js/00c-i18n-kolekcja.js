/* src/js/00c-i18n-kolekcja.js — English strings for "My cards" on the public site (flag kolekcja_lokalna). Active only when S.lang === "en". */
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof window.I18N_ADD !== "function") return;
  const EXACT = {
    "Zapis: tylko w tej przeglądarce (serwer jeszcze nie zapisuje kolekcji).": "Saved: in this browser only (the server does not store collections yet).",
    "Zapis: w tej przeglądarce, łączę z kontem…": "Saved: in this browser, connecting to the account…",
    "Jedna karta w wierszu:": "One card per line:",
    "albo": "or",
    "(liczba, nazwa, opcjonalnie dodatek i numer).": "(count, name, optional set and number).",
    "Lista kart do importu": "List of cards to import",
    "Porównaj Moje karty z taliami turniejowymi": "Compare My cards with tournament decks",
    "Dodasz tylko karty, które masz i które nie są w innej talii „z moich kart”.": "You can add only cards you own that are not in another “from my cards” deck.",
    "Nie masz wolnej kopii tej karty — leży w innej talii „z moich kart”.": "You have no free copy of this card — it is in another “from my cards” deck.",
    "Otwórz Moje karty": "Open My cards",
    "Ustawienia kart": "Card settings",
    "z kodem gracza": "with player code",
    "tylko ta przeglądarka": "this browser only",
    "Kopiuj listę": "Copy list",
    "Brakujące karty": "Missing cards",
    "Masz wszystkie karty do tej talii.": "You have all the cards for this deck.",
    "Nie dodałeś jeszcze żadnych kart.": "You haven't added any cards yet.",
    "Zapis: na koncie (kod gracza) i w tej przeglądarce.": "Saved: on the account (player code) and in this browser.",
    "Zapis: tylko w tej przeglądarce. Z kodem gracza karty będą na każdym urządzeniu.": "Saved: in this browser only. With a player code your cards will be on every device.",
    "Kod gracza nie działa, karty zostają w tej przeglądarce.": "The player code does not work; your cards stay in this browser.",
    "Nie udało się wysłać na konto, spróbuję ponownie.": "Could not send to the account; I will try again.",
    "Skopiowano listę braków.": "Missing-cards list copied.",
    "Nie udało się skopiować listy.": "Could not copy the list.",
    "Nie udało się zapisać kart.": "Could not save the cards.",
    "Więcej: import, eksport, ustawienia": "More: import, export, settings"
  };
  const PATTERNS = [
    [/^(\d+) (?:karta|karty|kart) · (\d+) (?:różna|różne|różnych)$/, "$1 card(s) · $2 different"],
    [/^Import: (\d+) kart\.$/, "Import: $1 card(s)."],
    [/^Import: (\d+) kart\. Nierozpoznane \((\d+)\): (.*)\. Kilka wersji tej nazwy — wybrano pierwszą: (.*)\.$/, "Import: $1 card(s). Not recognized ($2): $3. Several versions of this name — the first was chosen: $4."],
    [/^Import: (\d+) kart\. Nierozpoznane \((\d+)\): (.*)\.$/, "Import: $1 card(s). Not recognized ($2): $3."],
    [/^Import: (\d+) kart\. Kilka wersji tej nazwy — wybrano pierwszą: (.*)\.$/, "Import: $1 card(s). Several versions of this name — the first was chosen: $2."],
    [/^potrzeba (\d+), masz (\d+) → dostępne (\d+)$/, "need $1, you have $2 → available $3"],
    [/^potrzeba (\d+), masz (\d+), zajęte w: (.*) → dostępne (\d+)$/, "need $1, you have $2, used in: $3 → available $4"],
    [/^Masz (\d+) (?:kartę|karty|kart) \((\d+) (?:różna|różne|różnych)\)\.$/, "You have $1 card(s) ($2 different)."],
    [/^Brakuje (\d+) (?:karty|kart) — pokaż listę$/, "Missing $1 card(s) — show list"],
    [/^Zapis: w tej przeglądarce, wysyłam na konto \((\d+)\)\.$/, "Saved: in this browser, sending to the account ($1)."],
    [/^Moje karty: (\d+)$/, "My cards: $1"],
    [/^Talia „(.*)”: tych kopii nie masz albo są zajęte w innych taliach „z moich kart”\.$/, "Deck “$1”: you don’t have these copies, or they are used in other “from my cards” decks."]
  ];
  window.I18N_ADD(EXACT, PATTERNS);
})();
