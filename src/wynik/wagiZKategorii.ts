// Pięć suwaków „co jest dla Ciebie ważne” → wagi warstw i z powrotem. Poziom przesuwa wagi profilu
// w obrębie kategorii; „Normalnie” to dokładnie profil, a warstwa z wagą 0 w profilu zostaje wyłączona
// (jak w `wagiZeZrozumienia`). Link niesie tylko wagi, więc poziomy (i profil bazowy) odczytujemy z nich.
import type { KategoriaId } from '../kontrakty/index.ts'
import { WAGA_MAX, type Wagi, wagaUzytkownika } from './silnik.ts'

export const KATEGORIE_SUWAKOW = [
  'codziennosc',
  'transport',
  'spokoj',
  'spolecznosc',
  'bezpieczenstwo',
] as const satisfies readonly KategoriaId[]
export type KategoriaSuwaka = (typeof KATEGORIE_SUWAKOW)[number]

export const NAZWY_POZIOMOW = [
  'Pomijam',
  'Mniej',
  'Normalnie',
  'Bardziej',
  'Najważniejsze',
] as const
export type Poziom = 0 | 1 | 2 | 3 | 4
export const POZIOM_NORMALNY: Poziom = 2

/** Od najbliższych „Normalnie”: przy nasyceniu skali kilka poziomów daje te same wagi. */
const KOLEJNOSC_ODCZYTU: readonly Poziom[] = [2, 3, 1, 4, 0]

interface Warstwa {
  id: string
  kategoria: KategoriaId
}

export function wagaNaPoziomie(bazowa: number, poziom: Poziom): number {
  if (bazowa <= 0 || poziom === 0) return 0
  if (poziom === 1) return Math.max(bazowa - 1, 1)
  if (poziom === 2) return bazowa
  return poziom === 3 ? Math.min(bazowa + 1, WAGA_MAX) : WAGA_MAX
}

/** Wagi warstw z kategorii wymienionych w `poziomy`; pozostałych kategorii wynik nie dotyka. */
export function wagiZKategorii(
  bazowe: Wagi,
  warstwy: readonly Warstwa[],
  poziomy: Partial<Record<KategoriaSuwaka, Poziom>>,
): Record<string, number> {
  const wagi: Record<string, number> = {}
  for (const { id, kategoria } of warstwy) {
    const poziom = poziomy[kategoria as KategoriaSuwaka]
    if (poziom !== undefined) wagi[id] = wagaNaPoziomie(wagaUzytkownika(bazowe, id), poziom)
  }
  return wagi
}

/**
 * Poziom kategorii odczytany z bieżących wag. `wybrany` (ostatni ruch suwaka) wygrywa, póki daje te
 * same wagi. `null` = profil nic w tej kategorii nie liczy, więc suwak nie ma czym ruszać.
 */
export function poziomKategorii(
  wagi: Wagi,
  bazowe: Wagi,
  warstwy: readonly Warstwa[],
  kategoria: KategoriaSuwaka,
  wybrany?: Poziom,
): Poziom | 'wlasne' | null {
  const swoje = warstwy.filter((w) => w.kategoria === kategoria)
  const pasuje = (p: Poziom) =>
    swoje.every(
      ({ id }) => wagaUzytkownika(wagi, id) === wagaNaPoziomie(wagaUzytkownika(bazowe, id), p),
    )
  if (swoje.every(({ id }) => wagaUzytkownika(bazowe, id) === 0))
    return pasuje(POZIOM_NORMALNY) ? null : 'wlasne'
  if (wybrany !== undefined && pasuje(wybrany)) return wybrany
  return KOLEJNOSC_ODCZYTU.find(pasuje) ?? 'wlasne'
}

/**
 * Profil, z którego powstały wagi (po przeładowaniu linku `p` już go nie ma): ten, który tłumaczy je
 * poziomami suwaków z najmniejszą liczbą zmian. Przy remisie i gdy nic nie pasuje – `preferowany`.
 */
export function rozpoznajProfil<T extends string>(
  wagi: Wagi,
  kandydaci: readonly { id: T; wagi: Wagi }[],
  warstwy: readonly Warstwa[],
  preferowany: T,
): T {
  let najlepszy = preferowany
  let najmniej = Number.POSITIVE_INFINITY
  let preferowanyPasuje = false
  for (const k of kandydaci) {
    // Pusty profil („Od zera”) pasowałby bez zmian do samych zer, więc liczy się tylko jako wybrany.
    if (k.id !== preferowany && !Object.values(k.wagi).some((w) => w > 0)) continue
    const poziomy = KATEGORIE_SUWAKOW.map((kat) => poziomKategorii(wagi, k.wagi, warstwy, kat))
    if (poziomy.includes('wlasne')) continue
    const zmiany = poziomy.filter((p) => p !== null && p !== POZIOM_NORMALNY).length
    if (k.id === preferowany) preferowanyPasuje = true
    if (zmiany < najmniej || (zmiany === najmniej && k.id === preferowany)) {
      najlepszy = k.id
      najmniej = zmiany
    }
  }
  return preferowanyPasuje && najmniej > 0 ? preferowany : najlepszy
}

/**
 * Czy od zapisu `dawne` nic się w wagach nie zmieniło. Po wartościach, nie po referencji: doczytanie danych
 * przelicza profil i daje nowy obiekt z tymi samymi wagami (ewentualnie z wagami nowych warstw).
 */
export function teSameWagi(dawne: Wagi, biezace: Wagi): boolean {
  return Object.entries(dawne).every(([id, waga]) => biezace[id] === waga)
}
