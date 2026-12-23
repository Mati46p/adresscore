# Spec 005: UX do poziomu SOTA

## Problem
Audyt produkcji 2026-12-23 (1440×900 i 390×844): nie da się wpisać adresu, klik w mapę po cichu zmienia
porównanie, ryzyka czytają się odwrotnie („Mocne: +3 Zagrożenie powodzią”), karta ma 43 ekrany, werdykt
Porównania leży na 18 061 px, panel wag pokazuje 123 warstwy naraz. Błąd kart z linków (P0) naprawiony
osobno (#251).

## Decyzje właściciela (2026-12-23)
1. Jedno pole: adres, ulica albo okolica (zastępuje decyzję z 2026-10-03, commit 80c7aad).
2. Klik w mapę tylko pokazuje wynik; do porównania dodaje przycisk, z „Cofnij”.
3. Panel: najpierw profil i 5 suwaków kategorii; warstwy pod „Dostosuj szczegółowo”.
4. Dopracowanie obecnego stylu, bez redesignu.

## Historie
- **US1 (P1)** Wpisuję adres na mapie i od razu widzę jego wynik.
- **US2 (P1)** Klikam mapę dowolnie wiele razy, a moje porównanie się nie zmienia.
- **US3 (P1)** Czytam mocne i słabe strony jako fakty, bez tłumaczenia sobie skali.
- **US4 (P1)** Karta i Porównanie odpowiadają na pierwszym ekranie, dowody są niżej.
- **US5 (P1)** Ustawiam, co jest dla mnie ważne, pięcioma suwakami.
- **US6 (P2)** Strona nie skacze przy ładowaniu, a nawigacja nie miesza kroków z linkami partnerów.

## Wymagania
- FR-001 Brak danych zostaje szary i nigdy nie daje zdania pozytywnego ani zera.
- FR-002 Algorytm wyniku i format linku bez zmian.
- FR-003 `data-cel` i `data-sekcja` zachowane (analityka); nowe elementy dostają nowe klucze.
- FR-004 Kontrast tekstu ≥ 4,5:1, cele dotykowe ≥ 44 px, ruch wyłączony przy `prefers-reduced-motion`.
- FR-005 Źródło każdej liczby osiągalne jednym rozwinięciem.

## Miary
| Miara | Dziś | Cel |
|---|---|---|
| Wpisany adres → wynik | niemożliwe | jeden wybór |
| Długość karty, desktop | 43 ekrany | ≤ 6 |
| Werdykt Porównania | 18 061 px | pierwszy ekran |
| CLS Katalog / Metoda | 0,52 / 0,48 | < 0,1 |
