/* src/js/00c-i18n-kolekcja.js — English strings for "My cards" on the public site (flag kolekcja_lokalna). Active only when S.lang === "en". */
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof window.I18N_ADD !== "function") return;
  const EXACT = {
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
    [/^Masz (\d+) (?:kartę|karty|kart) \((\d+) (?:różna|różne|różnych)\)\.$/, "You have $1 card(s) ($2 different)."],
    [/^Brakuje (\d+) (?:karty|kart) — pokaż listę$/, "Missing $1 card(s) — show list"],
    [/^Zapis: w tej przeglądarce, wysyłam na konto \((\d+)\)\.$/, "Saved: in this browser, sending to the account ($1)."],
    [/^Moje karty: (\d+)$/, "My cards: $1"],
    [/^Talia „(.*)”: tych kopii nie masz albo są zajęte w innych taliach „z moich kart”\.$/, "Deck “$1”: you don’t have these copies, or they are used in other “from my cards” decks."]
  ];
  window.I18N_ADD(EXACT, PATTERNS);
})();
