// Zdania o faktach z warstw (#254): jedna wartość ze źródła → krótkie zdanie po polsku.
// Zdanie nie może twierdzić więcej niż dana: „brak w OSM” to nie „nie ma”, „0 w ewidencji” to nie
// „brak sieci”. Znaczenie, jednostka i kierunek każdej warstwy: meta w public/dane i emitery w etl/.
// Czyste funkcje bez importów (testy na gołym `node --test`); braki danych obsługuje wołający.

const FORMAT = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 })
const FORMAT_KM = new Intl.NumberFormat('pl-PL', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

export function liczbaPL(v: number): string {
  return FORMAT.format(v)
}

/** Odległość: pełne metry, od 1000 m kilometry z jednym miejscem („1,0 km”). */
export function odleglosc(m: number): string {
  const r = Math.round(m)
  return r < 1000 ? `${r} m` : `${FORMAT_KM.format(r / 1000)} km`
}

/** Forma rzeczownika po liczbie: [1, 2–4, 5+]. Ułamek bierze `ulamek` (dopełniacz: „2,5 kursu”). */
export function odmiana(
  n: number,
  [jeden, kilka, wiele]: readonly [string, string, string],
  ulamek: string = kilka,
): string {
  if (!Number.isInteger(n)) return ulamek
  if (n === 1) return jeden
  const j = Math.abs(n) % 10
  const d = Math.abs(n) % 100
  return j >= 2 && j <= 4 && (d < 12 || d > 14) ? kilka : wiele
}

/** Nazwa warstwy bez skrótów i nazw produktów; pełna zostaje w szczegółach źródła. */
export function nazwaDlaMieszkanca(nazwa: string): string {
  return nazwa.replace(/ \((?:LDWN\/Lden|ESA WorldCover|InSAR)\)/g, '')
}

/** Etykieta warstwy bez skrótów wskaźników hałasu. */
export function etykietaDlaMieszkanca(etykieta: string): string {
  return etykieta.replace(/ (?:LDWN|Lden)(?![\p{L}])/gu, '')
}

/** null = wartość spoza tego, co zdanie umie opisać; wołający daje wtedy zapis „Nazwa: wartość”. */
type Zdanie = (v: number, etykieta: string | null) => string | null

/** „Sklep spożywczy 240 m stąd” – bez czasownika, więc bez rodzaju gramatycznego. */
const stad =
  (co: string): Zdanie =>
  (v) =>
    `${co} ${odleglosc(v)} stąd`

const zeroJeden =
  (tak: string, nie: string): Zdanie =>
  (v) =>
    v === 1 ? tak : v === 0 ? nie : null

/** Liczba obiektów z odmianą; przy zerze osobne zdanie o tym, czego źródło nie ma. */
const liczbaSztuk =
  (formy: readonly [string, string, string], reszta: string, zero: string): Zdanie =>
  (v) =>
    v === 0 ? zero : `${liczbaPL(v)} ${odmiana(v, formy)} ${reszta}`

const procent =
  (przed: string, po = ''): Zdanie =>
  (v) =>
    `${przed} ${liczbaPL(v)}%${po}`

const stezenie =
  (co: string, jednostka: string): Zdanie =>
  (v) =>
    `${co}: ${liczbaPL(v)} ${jednostka} średnio w roku`

const halas: Zdanie = (v, etykieta) => {
  const pasmo = etykieta?.match(/^(poniżej |powyżej |≥)?(\d+(?:,\d+)?(?:–\d+(?:,\d+)?)?) dB/)
  if (!pasmo) return `Hałas ok. ${Math.round(v)} dB`
  const rodzaj = etykieta?.match(
    /; hałas (drogowy i kolejowy|drogowy|kolejowy|szynowy|przemysłowy)/,
  )
  const kto = rodzaj ? `Hałas ${rodzaj[1]}` : 'Hałas'
  const [, przed, liczby] = pasmo
  if (przed === '≥') return `${kto} ${liczby} dB lub więcej`
  return `${kto} ${przed ?? ''}${liczby} dB`
}

export const ZDANIA_WARSTW: Readonly<Record<string, Zdanie>> = {
  // Codzienność i usługi (odległości w linii prostej).
  akademik_odleglosc: stad('Akademik'),
  apteka_odleglosc: stad('Apteka'),
  cas_odleglosc: stad('Centrum Aktywności Seniora'),
  gastronomia_odleglosc: stad('Gastronomia'),
  kultura_odleglosc: stad('Miejsce kultury'),
  paczkomat_odleglosc: stad('Paczkomat InPost'),
  pitnik_odleglosc: stad('Pitnik'),
  plac_zabaw_odleglosc: stad('Plac zabaw'),
  przedszkole_odleglosc: stad('Przedszkole'),
  przychodnia_odleglosc: stad('Przychodnia lub gabinet'),
  przychodnia_bez_barier_odleglosc: stad('Przychodnia z udogodnieniem'),
  silownia_plenerowa_odleglosc: stad('Siłownia plenerowa'),
  sklep_odleglosc: stad('Sklep spożywczy'),
  sport_odleglosc: stad('Obiekt sportowy'),
  szkola_podst_odleglosc: stad('Szkoła podstawowa'),
  weterynarz_odleglosc: stad('Weterynarz'),
  wybieg_psy_odleglosc: stad('Wybieg dla psów'),
  zlobek_odleglosc: stad('Żłobek lub punkt opieki'),
  biblioteka_1200m: zeroJeden('Biblioteka do 1,2 km', 'Brak biblioteki w OSM do 1,2 km'),
  gastronomia_1200m: zeroJeden('Gastronomia do 1,2 km', 'Brak gastronomii w OSM do 1,2 km'),
  poczta_1200m: zeroJeden(
    'Poczta lub paczkomat do 1,2 km',
    'Brak poczty i paczkomatu w OSM do 1,2 km',
  ),
  lawki_300m: liczbaSztuk(['ławka', 'ławki', 'ławek'], 'do 300 m', 'Brak ławek w OSM do 300 m'),
  obnizone_krawezniki_300m: liczbaSztuk(
    ['obniżony krawężnik', 'obniżone krawężniki', 'obniżonych krawężników'],
    'do 300 m',
    'Brak obniżonych krawężników w OSM do 300 m',
  ),
  stacje_bazowe_300m: liczbaSztuk(
    ['stacja bazowa', 'stacje bazowe', 'stacji bazowych'],
    'do 300 m',
    'Brak stacji bazowych w danych miasta do 300 m',
  ),
  nfz_kolejki_dni: (v) =>
    `Czekanie do specjalisty w pobliżu: ${liczbaPL(v)} ${odmiana(v, ['dzień', 'dni', 'dni'], 'dnia')}`,
  szkola_podst_wynik_e8: procent('Wynik E8 pobliskiej szkoły:'),
  uzbrojenie_prad_50m: zeroJeden(
    'Sieć prądu do 50 m w ewidencji',
    'Ewidencja nie pokazuje prądu do 50 m',
  ),
  uzbrojenie_woda_50m: zeroJeden(
    'Wodociąg do 50 m w ewidencji',
    'Ewidencja nie pokazuje wodociągu do 50 m',
  ),
  uzbrojenie_kanalizacja_50m: zeroJeden(
    'Kanalizacja do 50 m w ewidencji',
    'Ewidencja nie pokazuje kanalizacji do 50 m',
  ),
  uzbrojenie_gaz_50m: zeroJeden(
    'Sieć gazowa do 50 m w ewidencji',
    'Ewidencja nie pokazuje gazu do 50 m',
  ),

  // Transport.
  przystanek_odleglosc: stad('Przystanek'),
  kolej_odleglosc: stad('Stacja Kolei Małopolskich'),
  droga_rowerowa_odleglosc: stad('Główna trasa rowerowa'),
  rower_infrastruktura_odleglosc: stad('Droga lub pas rowerowy'),
  ladowarka_ev_odleglosc: stad('Ładowarka EV'),
  kursy_szczyt_h: (v) =>
    v === 0
      ? 'Brak kursów rano z najbliższego przystanku'
      : `${liczbaPL(v)} ${odmiana(v, ['kurs', 'kursy', 'kursów'], 'kursu')} na godzinę rano`,
  kolej_punktualnosc: procent('Punktualne pociągi w pobliżu:'),
  rynek_czas_min: (v) => `Do Rynku Głównego ok. ${Math.max(1, Math.round(v))} min`,
  lotnisko_czas_min: (v) => `Na lotnisko Balice ok. ${Math.max(1, Math.round(v))} min`,
  dojazd_utwardzony: zeroJeden('Najbliższa droga utwardzona', 'Najbliższa droga gruntowa'),
  drogi_gruntowe_300m: procent('Drogi gruntowe w 300 m:'),
  stojaki_300m: liczbaSztuk(
    ['stojak rowerowy', 'stojaki rowerowe', 'stojaków rowerowych'],
    'do 300 m',
    'Brak stojaków ZTP do 300 m',
  ),
  rower_ruch_dobowy: (v) =>
    `Pobliski licznik: ${liczbaPL(v)} ${odmiana(v, ['rower', 'rowery', 'rowerów'], 'roweru')} na dobę`,
  sct_w_strefie: zeroJeden('W Strefie Czystego Transportu', 'Poza Strefą Czystego Transportu'),
  spp_podstrefa: zeroJeden('W strefie płatnego parkowania', 'Poza strefą płatnego parkowania'),

  // Spokój i środowisko.
  halas_ldwn: halas,
  pm25_srednia: stezenie('PM2,5', 'µg/m³'),
  pm10_srednia: stezenie('PM10', 'µg/m³'),
  no2_srednia: stezenie('NO2', 'µg/m³'),
  bap_srednia: stezenie('Benzo(a)piren', 'ng/m³'),
  zielen_worldcover_100m: procent('Drzewa i trawa w 100 m:'),
  zielen_udzial: procent('Roślinność wokół adresu:'),
  drzewa_100m: liczbaSztuk(
    ['drzewo miejskie', 'drzewa miejskie', 'drzew miejskich'],
    'do 100 m',
    'Brak drzew w ewidencji miejskiej do 100 m',
  ),
  przyroda_chroniona_odleglosc: (v) =>
    v === 0 ? 'Adres na obszarze chronionej przyrody' : `Chroniona przyroda ${odleglosc(v)} stąd`,
  kapielisko_odleglosc: stad('Kąpielisko'),
  slonce_grudzien_h: (v) =>
    v === 0 ? 'Bez słońca przy fasadzie 21 grudnia' : `Słońce 21 grudnia: ${liczbaPL(v)} h`,
  przewietrzanie_klasa: (v) => `Przewietrzanie: klasa ${liczbaPL(v)} z 4`,
  paleniska_200m: liczbaSztuk(
    ['palenisko', 'paleniska', 'palenisk'],
    'w ewidencji do 200 m',
    'Brak palenisk w ewidencji do 200 m',
  ),
  imprezy_stale_wpisy_500m_2026: liczbaSztuk(
    ['impreza stała', 'imprezy stałe', 'imprez stałych'],
    'w wykazie do 500 m',
    'Brak imprez z wykazu 2026 do 500 m',
  ),

  // Bezpieczeństwo i ryzyka.
  // Wartość to środek klasy głębokości z mapy zagrożenia; 0 = poza obszarem zalewu raz na 10 lat.
  powodz_10proc: (v) => {
    if (v === 0) return 'Poza strefą powodzi raz na 10 lat'
    const glebokosc = { 0.25: 'do 0,5 m', 1.25: '0,5–2 m', 3: '2–4 m', 4.5: 'ponad 4 m' }[v]
    return glebokosc ? `Strefa powodzi raz na 10 lat: woda ${glebokosc}` : null
  },
  teren_osuwiskowy: zeroJeden(
    'Na osuwisku lub terenie zagrożonym',
    'Poza terenami osuwiskowymi z bazy SOPO',
  ),
  osuwisko_odleglosc: (v) =>
    v === 0 ? 'Adres leży na osuwisku' : `Osuwisko z bazy SOPO ${odleglosc(v)} stąd`,
  osiadanie_mm_rok: (v) => {
    if (v === 0) return 'Ruch terenu poniżej 0,5 mm na rok'
    const mm = `${liczbaPL(Math.abs(v))} mm na rok`
    return v < 0 ? `Teren osiada ${mm}` : `Teren wznosi się ${mm}`
  },
  emitent_odleglosc: stad('Zakład z rejestru zanieczyszczeń'),
  seveso_odleglosc: stad('Zakład Seveso'),
  azbest_budynki_100m: liczbaSztuk(
    ['budynek z azbestem', 'budynki z azbestem', 'budynków z azbestem'],
    'do 100 m',
    'Brak wpisów o azbeście do 100 m',
  ),
  policja_odleglosc: stad('Policja'),
  straz_pozarna_odleglosc: stad('Straż pożarna'),
  sor_odleglosc: stad('SOR'),
  defibrylator_odleglosc: stad('Defibrylator'),
  punkt_schronienia_pieszo_min: (v) => `Punkt schronienia ${Math.max(1, Math.round(v))} min pieszo`,
  oswietlenie_100m: liczbaSztuk(
    ['latarnia', 'latarnie', 'latarni'],
    'w OSM do 100 m',
    'Brak latarni w OSM do 100 m',
  ),
  przestepstwa_1000_powiat_2025: (v) => `Przestępstwa w powiecie: ${liczbaPL(v)} na 1000 osób`,
  wykrywalnosc_powiat_2025: procent('Wykrywalność w powiecie:'),
  // Punkty ciężkości zdarzeń w okolicy (ok. 0,74 km²), nie liczba wypadków.
  wypadki_heks: (v) =>
    v === 0
      ? 'Brak zgłoszonych wypadków i kolizji w okolicy'
      : `Wypadki w okolicy: ${liczbaPL(v)} pkt ciężkości rocznie`,
  wypadki_piesi_rowerzysci_heks: (v) =>
    v === 0
      ? 'Brak zgłoszonych wypadków pieszych i rowerzystów'
      : `Wypadki pieszych i rowerów: ${liczbaPL(v)} pkt rocznie`,

  // Społeczność i plany.
  mpzp_status: zeroJeden('Obowiązuje plan miejscowy', 'Brak planu miejscowego w tym punkcie'),
  inwestycje_500m: liczbaSztuk(
    ['pozwolenie na budowę', 'pozwolenia na budowę', 'pozwoleń na budowę'],
    'do 500 m',
    'Brak pozwoleń na budowę w danych do 500 m',
  ),
  gmina_dlug_pc: (v) => `Dług gminy: ${liczbaPL(Math.round(v))} zł na mieszkańca`,
  gmina_inwestycje_pc: (v) => `Inwestycje gminy: ${liczbaPL(Math.round(v))} zł na mieszkańca`,
  gmina_mpzp_pokrycie_pct: procent('Plany miejscowe:', ' powierzchni gminy'),
  zabytki_300m: liczbaSztuk(
    ['zabytek', 'zabytki', 'zabytków'],
    'w wykazach do 300 m',
    'Brak zabytków w wykazach do 300 m',
  ),
  zabytki_rejestr_500m: liczbaSztuk(
    ['wpis', 'wpisy', 'wpisów'],
    'rejestru zabytków do 500 m',
    'Brak wpisów rejestru zabytków do 500 m',
  ),
}
