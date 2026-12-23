# Plan 005: UX do poziomu SOTA

React Compiler memoizuje odczyty: stan z mutowalnych map tylko przez wartość `useSyncExternalStore`
(#251). Bez ręcznego `useMemo`/`useCallback`. Bez nowych zależności.

| Faza | Pliki (wyłączność wykonawcy) |
|---|---|
| 1 | `src/karta/EkranSzukaj.tsx`, `MiniKarta.tsx`, `szukaj.css`, `Ranking.tsx`, `src/karta/wyszukiwarka/*`, `src/mapa/MapaKrakowa.tsx`, `src/mapa/mapa.css`, nowe `src/karta/Powiadomienie.*`, `src/karta/WyborWarstwyMapy.*` |
| 2 | `src/karta/okolica/*`, `src/karta/porownanie/*`, nowe `src/karta/okolica/zdaniaWarstw.ts`, `src/wynik/kolorWyniku.ts` |
| 3 | po 2: `EkranOkolica.tsx`, `JakLiczymy.tsx`, `EkranPorownanie.tsx` i ich style |
| 4 | po 1: `src/karta/panel/*`, `src/wynik/wagiZKategorii.ts`, `src/ai/*` |
| 5 | na końcu: `Naglowek.tsx`, `KatalogAdresow.tsx`, `src/strony/Metoda.tsx`, `src/karta/biznes/*`, `src/styles.css` |

Kontrakt faz 1 i 2: `zdanieCzynnika(w: RozbicieWarstwy): string` w `okolica/wyjasnienie.ts` oraz
`kolorWyniku(wynik: number | null): { tlo: string; tekst: string }` w `src/wynik/kolorWyniku.ts`.
Do mini-karty i rankingu wpina je faza 1 po oddaniu fazy 2.
