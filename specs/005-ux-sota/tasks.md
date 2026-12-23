# Zadania 005: UX do poziomu SOTA

## Faza 1: Wejście i mapa
- [x] T001 [US1] Pole „Adres, ulica albo okolica” we wszystkich miastach w src/karta/EkranSzukaj.tsx
- [x] T002 [US2] Klik w mapę tylko wybiera adres w src/karta/EkranSzukaj.tsx
- [x] T003 [US2] Pasek „Dodano / Usunięto” z „Cofnij” w src/karta/Powiadomienie.tsx
- [x] T004 [US1] Lista warstw mapy z wyszukiwarką i kategoriami w src/karta/WyborWarstwyMapy.tsx
- [x] T005 [US1] Telefon: wynik na górze arkusza, legenda i atrybucja bez nakładania w src/karta/szukaj.css i src/mapa/mapa.css

## Faza 2: Język i kolor wyniku
- [x] T006 [US3] zdanieCzynnika i słownik warstw w src/karta/okolica/zdaniaWarstw.ts
- [x] T007 [US3] Jedna funkcja koloru wyniku w src/wynik/kolorWyniku.ts
- [x] T008 [US3] Zdania i kolor na karcie i w Porównaniu
- [x] T009 [US3] Zdania i kolor w mini-karcie i rankingu

## Faza 3: Karta adresu i Porównanie
- [x] T010 [US4] Kolejność karty i przyklejony pasek w src/karta/okolica/EkranOkolica.tsx
- [x] T011 [US4] Rozbicie: tylko liczone, według wpływu, źródło pod rozwinięciem
- [x] T012 [US4] Porównanie: werdykt i różnice na górze w src/karta/porownanie/EkranPorownanie.tsx

## Faza 4: Panel preferencji
- [x] T013 [US5] wagiZKategorii z testami w src/wynik/wagiZKategorii.ts
- [x] T014 [US5] Pięć suwaków i „Dostosuj szczegółowo” w src/karta/panel/PanelFiltrow.tsx
- [x] T015 [US5] Cechy z „Opisz siebie” jako usuwalne chipy

## Faza 5: Szlif i spójność
- [x] T016 [US6] CLS < 0,1 w Katalogu, Metodzie i na karcie
- [x] T017 [US6] Nagłówek, partnerzy w stopce, „Przejdź do treści”
- [x] T018 [US6] Biznes: klik w mapę jako główna droga
- [x] T019 [US6] Rozmiary pisma, promienie i style inline na tokeny

## Po odbiorze na produkcji
- [x] T020 [US1] Przy równym dopasowaniu większa miejscowość pierwsza, wieś podpisana nazwą w src/karta/wyszukiwarka/indeks.ts
- [x] T021 [US1] Legenda i skala nad rozwiniętym podpisem mapy na telefonie w src/mapa/mapa.css
