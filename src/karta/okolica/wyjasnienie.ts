// Czysta logika karty okolicy: mocne i słabe strony oraz zdania z surowych wartości.
// Importy tylko typowe, żeby testy szły na gołym `node --test` (patrz src/wynik/silnik.ts).
import type { Rozdzielczosc } from '../../kontrakty/index.ts'
import type { RozbicieKategorii, RozbicieWarstwy, WynikAdresu } from '../../wynik/silnik.ts'

import {
  etykietaDlaMieszkanca,
  liczbaPL,
  nazwaDlaMieszkanca,
  odleglosc,
  ZDANIA_WARSTW,
} from './zdaniaWarstw.ts'

export { liczbaPL }

const JEDNOSTKI_TAK_NIE: ReadonlySet<string> = new Set(['status', '0/1', 'tak/nie'])

/** Liczba z jednostką po polsku: „240 m”, „1,2 km”, „2%”. */
function zJednostka(v: number, meta: Pick<RozbicieWarstwy['meta'], 'id' | 'jednostka'>): string {
  // `powodz_10proc` ma w metrach głębokość wody, nie odległość: 0,25 m nie może stać się „0 m”.
  if (meta.jednostka === 'm' && meta.id !== 'powodz_10proc') return odleglosc(v)
  if (meta.jednostka === '%') return `${liczbaPL(v)}%`
  return `${liczbaPL(v)} ${meta.jednostka}`.trim()
}

/** „240 m – Rondo Mogilskie"; sama liczba z jednostką, gdy warstwa nie ma etykiety. */
export function opisWartosci(w: Pick<RozbicieWarstwy, 'wartosc' | 'etykieta' | 'meta'>): string {
  if (w.wartosc === null || Number.isNaN(w.wartosc)) return 'brak danych'
  const etykieta = w.etykieta ? etykietaDlaMieszkanca(w.etykieta) : null
  if (JEDNOSTKI_TAK_NIE.has(w.meta.jednostka)) {
    // Etykieta statusu (np. MPZP) mówi całość; przy 0/1 dopowiada do „Tak” albo „Nie”.
    if (etykieta && w.meta.jednostka === 'status') return etykieta
    const slowo =
      w.wartosc === 1 ? 'Tak' : w.wartosc === 0 ? 'Nie' : `Status: ${liczbaPL(w.wartosc)}`
    return etykieta ? `${slowo} – ${etykieta}` : slowo
  }
  const baza = zJednostka(w.wartosc, w.meta)
  return etykieta ? `${baza} – ${etykieta}` : baza
}

/**
 * Krótki fakt o warstwie pod adresem („Sklep spożywczy 240 m stąd”). Czyta się sam, bez znajomości
 * kierunku skali. Brak danych nigdy nie daje zdania o okolicy.
 */
export function zdanieCzynnika(w: RozbicieWarstwy): string {
  const nazwa = nazwaDlaMieszkanca(w.meta.nazwa)
  if (w.wartosc === null || Number.isNaN(w.wartosc)) return `Brak danych: ${nazwa}`
  return (
    ZDANIA_WARSTW[w.id]?.(w.wartosc, w.etykieta) ??
    `${nazwa}: ${opisWartosci({ ...w, etykieta: null })}`
  )
}

const NAZWY_ROZDZIELCZOSCI: Record<Rozdzielczosc, string> = {
  adres: 'adres',
  budynek: 'budynek',
  heks: 'heks',
  siatka: 'siatka',
  rejon: 'rejon',
  gmina: 'gmina',
  powiat: 'powiat',
}

/** „adres", „heks 1 km", „siatka 100 m": czego naprawdę dotyczy liczba. */
export function opisRozdzielczosci(
  meta: Pick<RozbicieWarstwy['meta'], 'rozdzielczosc' | 'rozmiar'>,
) {
  const nazwa = NAZWY_ROZDZIELCZOSCI[meta.rozdzielczosc]
  // Dla gminy rozmiar powtarzałby nazwę („gmina gmina").
  return meta.rozmiar && meta.rozmiar !== nazwa ? `${nazwa} ${meta.rozmiar}` : nazwa
}

/** Zdanie z surowej wartości i normy z metadanych – bez żadnych faktów spoza danych. */
export function zdanieWarstwy(w: RozbicieWarstwy): string {
  const wartosc = opisWartosci(w)
  const norma = w.meta.norma
  if (w.wartosc !== null && norma && w.kierunek) {
    const prog = zJednostka(norma.wartosc, w.meta)
    const zle =
      w.kierunek === 'mniej-lepiej' ? w.wartosc > norma.wartosc : w.wartosc < norma.wartosc
    const kierunek = w.kierunek === 'mniej-lepiej' ? 'powyżej' : 'poniżej'
    const polozenie = zle ? `${kierunek} progu ${prog}` : `w granicach progu ${prog}`
    return `${wartosc}, ${polozenie} (${norma.opis}).`
  }
  if (w.ocena === null) return `${wartosc}.`
  return `${wartosc}. Ocena ${Math.round(w.ocena)} na 100 w skali tej warstwy.`
}

export interface Wplyw {
  warstwa: RozbicieWarstwy
  /** Punkty wyniku ponad (+) albo pod (–) tym, co dałaby warstwa oceniona jak cały wynik. */
  punkty: number
}

/**
 * Wpływ warstwy względem średniej: waga × (ocena warstwy − wynik łączny).
 * Warstwa oceniona dokładnie na poziomie wyniku nie zmienia go ani w górę, ani w dół,
 * więc jej wpływ to 0. Suma wpływów wszystkich warstw wynosi 0, bo suma wkładów = wynik.
 * Samo „wkład" nie nadaje się do rankingu: duża waga dawałaby duży wkład także słabej warstwie.
 */
export function wplywy(warstwy: readonly RozbicieWarstwy[], wynik: number | null): Wplyw[] {
  if (wynik === null) return []
  const out: Wplyw[] = []
  for (const w of warstwy) {
    if (w.ocena === null || w.waga <= 0) continue
    out.push({ warstwa: w, punkty: w.waga * (w.ocena - wynik) })
  }
  return out
}

/** Poniżej tego progu (w punktach wyniku) różnica to szum, nie mocna ani słaba strona. */
const PROG_ISTOTNOSCI = 0.5

export function mocneISlabe(
  warstwy: readonly RozbicieWarstwy[],
  wynik: number | null,
  ile = 3,
): { mocne: Wplyw[]; slabe: Wplyw[] } {
  const wszystkie = wplywy(warstwy, wynik)
  const mocne = wszystkie
    .filter((p) => p.punkty >= PROG_ISTOTNOSCI)
    .sort((a, b) => b.punkty - a.punkty)
    .slice(0, ile)
  const slabe = wszystkie
    .filter((p) => p.punkty <= -PROG_ISTOTNOSCI)
    .sort((a, b) => a.punkty - b.punkty)
    .slice(0, ile)
  return { mocne, slabe }
}

/** „+14" albo „−7" (prawdziwy minus, jak w makiecie). */
export function znakowanePunkty(p: number): string {
  const r = Math.round(p)
  if (r === 0) return '0'
  return r > 0 ? `+${r}` : `−${Math.abs(r)}`
}

/** „Dane dla 5 z 7 warstw": ile liczonych warstw ma dane pod tym adresem. */
export function liczbyWarstw(warstwy: readonly RozbicieWarstwy[]): {
  zDanymi: number
  razem: number
} {
  const liczone = warstwy.filter((w) => w.liczona)
  return { zDanymi: liczone.filter((w) => w.ocena !== null).length, razem: liczone.length }
}

/** Powód braku oceny warstwy; żaden z powodów nie jest zerem. null = warstwa ma ocenę. */
export function powodPominiecia(
  w: Pick<RozbicieWarstwy, 'ocena' | 'wartosc' | 'kierunek' | 'niedostepny'>,
): string | null {
  if (w.ocena !== null) return null
  if (w.niedostepny) return 'plik warstwy się nie wczytał'
  if (w.wartosc === null) return 'brak danych'
  if (w.kierunek === null) return 'bez kierunku, nie liczona'
  return 'nie liczona'
}

export interface WarstwaSkladu {
  warstwa: RozbicieWarstwy
  /** Udział wagi w wyniku, 0–100 (podstawa = suma wag warstw z danymi). */
  udzial: number
  ocena: number
  /** Punkty wyniku wniesione przez warstwę. */
  wklad: number
}

export interface KategoriaSkladu {
  kategoria: RozbicieKategorii['kategoria']
  udzial: number
  ocena: number
  wklad: number
  warstwy: WarstwaSkladu[]
}

export interface PominietaWarstwa {
  warstwa: RozbicieWarstwy
  powod: string
}

export interface SkladWyniku {
  wynik: number | null
  kategorie: KategoriaSkladu[]
  pominiete: PominietaWarstwa[]
  /** Punkty do 100, których wynik nie ma; 0, gdy wyniku nie ma. */
  brakDo100: number
  /** Kompletność danych, 0–100. */
  kompletnosc: number
}

/**
 * Rachunek wyniku od góry do dołu na podstawie gotowego rozbicia z silnika, bez liczenia od nowa.
 * Udziały liczone względem SUMY wag warstw z danymi (nie największej), więc domykają się do 100.
 * Warstwa bez danych trafia do `pominiete`, nigdy do składu jako zero.
 */
export function skladWyniku(wynik: WynikAdresu): SkladWyniku {
  const warstwy = wynik.warstwy.filter((w) => w.kategoria !== 'kontekst')
  const pominiete = warstwy
    .filter((w) => w.wagaUzytkownika > 0 && w.ocena === null)
    .map((w) => ({ warstwa: w, powod: powodPominiecia(w) ?? 'nie liczona' }))
  const kompletnosc = Math.round(wynik.pewnosc * 100)
  if (wynik.wynik === null) {
    return { wynik: null, kategorie: [], pominiete, brakDo100: 0, kompletnosc }
  }

  const liczone = (k: RozbicieKategorii) =>
    k.warstwy.filter((w) => w.ocena !== null && w.wklad !== null && w.waga > 0)
  const suma = wynik.kategorie.reduce((s, k) => s + liczone(k).reduce((a, w) => a + w.waga, 0), 0)
  const kategorie: KategoriaSkladu[] = []
  if (suma > 0) {
    for (const k of wynik.kategorie) {
      if (k.kategoria === 'kontekst') continue
      const w = liczone(k)
      if (w.length === 0) continue
      const wagaKat = w.reduce((a, x) => a + x.waga, 0)
      kategorie.push({
        kategoria: k.kategoria,
        udzial: (wagaKat / suma) * 100,
        ocena: k.ocena ?? 0,
        wklad: w.reduce((a, x) => a + (x.wklad ?? 0), 0),
        warstwy: w
          .map((x) => ({
            warstwa: x,
            udzial: (x.waga / suma) * 100,
            ocena: x.ocena ?? 0,
            wklad: x.wklad ?? 0,
          }))
          .sort((a, b) => b.wklad - a.wklad),
      })
    }
  }
  kategorie.sort((a, b) => b.wklad - a.wklad)
  return {
    wynik: wynik.wynik,
    kategorie,
    pominiete,
    brakDo100: Math.max(0, 100 - wynik.wynik),
    kompletnosc,
  }
}

export interface OcenaKategorii {
  nazwa: string
  /** null = w wybranych warstwach kategorii nie ma danych pod tym adresem. */
  ocena: number | null
}

/** Różnica ocen (po zaokrągleniu), od której wskazujemy najmocniejszą i najsłabszą kategorię. */
const PROG_ZROZNICOWANIA = 5

/**
 * Jedno zdanie pod wynikiem, wyłącznie z ocen kategorii. Kategoria bez danych nigdy nie jest
 * „najsłabsza” – jest nazwana jako brak.
 */
export function zdaniePodsumowania(kategorie: readonly OcenaKategorii[]): string {
  const znane = kategorie.filter((k): k is { nazwa: string; ocena: number } => k.ocena !== null)
  const braki = kategorie.filter((k) => k.ocena === null).map((k) => k.nazwa.toLowerCase())
  const dopisek = braki.length > 0 ? ` Brak danych: ${braki.join(', ')}.` : ''
  const posortowane = [...znane].sort((a, b) => b.ocena - a.ocena)
  const [gora] = posortowane
  const dol = posortowane.at(-1)
  if (!gora || !dol) return 'Za mało danych, żeby podsumować ten adres.'
  const g = Math.round(gora.ocena)
  const d = Math.round(dol.ocena)
  if (posortowane.length === 1) {
    return `Ocenić możemy tylko kategorię ${gora.nazwa.toLowerCase()} (${g} na 100).${dopisek}`
  }
  if (g - d < PROG_ZROZNICOWANIA) {
    const zakres = g === d ? `po ${g} na 100` : `od ${d} do ${g} na 100`
    return `Ocenione kategorie wypadają podobnie: ${zakres}.${dopisek}`
  }
  return `Najwyżej wypada ${gora.nazwa.toLowerCase()} (${g} na 100), najniżej ${dol.nazwa.toLowerCase()} (${d} na 100).${dopisek}`
}

/**
 * Rozbicie karty: warstwy liczone od największego |wpływu|; osobno wybrane warstwy, które do wyniku nie
 * weszły (brak danych), i pozostałe, których użytkownik nie liczy. Kontekst ma własną sekcję.
 */
export function rozbicieWedlugWplywu(
  warstwy: readonly RozbicieWarstwy[],
  wynik: number | null,
): { liczone: Wplyw[]; bezDanych: RozbicieWarstwy[]; pozostale: RozbicieWarstwy[] } {
  const liczone = wplywy(warstwy, wynik)
    .filter((p) => p.warstwa.kategoria !== 'kontekst')
    .sort((a, b) => Math.abs(b.punkty) - Math.abs(a.punkty))
  const uzyte = new Set(liczone.map((p) => p.warstwa.id))
  const reszta = warstwy.filter((w) => w.kategoria !== 'kontekst' && !uzyte.has(w.id))
  return {
    liczone,
    bezDanych: reszta.filter((w) => w.wagaUzytkownika > 0 && w.ocena === null),
    pozostale: reszta.filter((w) => !(w.wagaUzytkownika > 0 && w.ocena === null)),
  }
}

/** „+3,1”, „−0,4”, „0”: wpływ w punktach z jednym miejscem po przecinku. */
export function wplywTekst(punkty: number): string {
  const r = Math.round(punkty * 10) / 10
  if (r === 0) return '0'
  return `${r > 0 ? '+' : '−'}${liczbaPL(Math.abs(r))}`
}
