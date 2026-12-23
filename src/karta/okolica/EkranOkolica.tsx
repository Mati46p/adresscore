import { Fragment, lazy, Suspense, useEffect, useState } from 'react'
import { PoleZapytajOAdres } from '@/ai/PoleZapytajOAdres'
import { liczba, opisAdresu } from '@/karta/adres'
import { KATEGORIE, type KategoriaId, type PlikOkolic } from '@/kontrakty'
import { Sekcja3D } from '@/miasto3d/Sekcja3D'
import { udostepnienie } from '@/pomiar/pomiar.ts'
import { useDane } from '@/wynik/dane'
import { useAdresKompakt } from '@/wynik/kafle'
import { useKafelWybranego } from '@/wynik/kartaKompakt'
import { kolorWyniku } from '@/wynik/kolorWyniku'
import { trybLekki } from '@/wynik/lekki'
import {
  type MiejsceAdresu,
  miejsceAdresu,
  URL_PRAW_OSM,
  zdaniePotocznych,
  zrodlaOkolic,
} from '@/wynik/miejsceAdresu'
import { TRYBY } from '@/wynik/persony'
import type { RozbicieWarstwy, WynikAdresu } from '@/wynik/silnik'
import {
  dodajDoPorownania,
  dodajMiejsceBiznesu,
  hrefDla,
  linkCzekaNaSlownik,
  przejdz,
  useStan,
  ustawTryb,
} from '@/wynik/stan'
import { useKompaktEkranu, useOkoliceKompaktu } from '@/wynik/startKompakt'
import { useWynikAdresu } from '@/wynik/useWyniki'
import { czyWarstwaWyborow } from '@/wynik/wybory'
import { Etykieta } from './Etykieta'
import { JakLiczymy } from './JakLiczymy'
import type { LiteraEtykiety } from './kolory'
import { LepszySasiad } from './LepszySasiad'
import { SzczegolyMpzp } from './SzczegolyMpzp'
import { SzczegolySzkoly } from './SzczegolySzkoly'
import {
  liczbaPL,
  liczbyWarstw,
  mocneISlabe,
  opisRozdzielczosci,
  opisWartosci,
  powodPominiecia,
  type Wplyw,
  zdanieCzynnika,
  zdanieWarstwy,
  znakowanePunkty,
} from './wyjasnienie'
import { nazwaDlaMieszkanca } from './zdaniaWarstw'
import './okolica.css'

const KATEGORIE_WYNIKU = (Object.keys(KATEGORIE) as KategoriaId[]).filter(
  (k) => k !== 'kontekst' && k !== 'przyszlosc',
)
const CoByToZmienilo = lazy(async () => ({
  default: (await import('../CoByToZmienilo')).CoByToZmienilo,
}))

/** Slot #12 – karta okolicy wg docs/makieta/Okolica.dc.html (bez sekcji „Mieszkania"). */
export function EkranOkolica() {
  const dane = useDane()
  const stan = useStan((s) => s)
  const pelne = dane.stan === 'gotowe'
  // Bez pełnych danych karta stoi na kompakcie (#247, B7b): meta i słownik id podpina `useKompaktEkranu`,
  // adres, rozbicie wyniku i sąsiedzi przychodzą z kafli na żądanie, okolice z pliku bocznego. Pełne dane
  // otwiera tylko stary kompakt bez rozszerzeń albo kafel, którego nie da się znaleźć.
  const hk = useKompaktEkranu(pelne)
  const okoliceKompakt = useOkoliceKompaktu(hk, !pelne)
  const okolice = pelne ? dane.okolice : okoliceKompakt
  useKafelWybranego(stan.wybrany)
  const adresKompakt = useAdresKompakt(pelne ? null : stan.wybrany)
  const wynik = useWynikAdresu(stan.wybrany)
  const adres = pelne ? (stan.wybrany !== null ? dane.adresy[stan.wybrany] : null) : adresKompakt
  const wersja = pelne
    ? dane.plikAdresow.wersja
    : hk.stan === 'gotowe'
      ? hk.indeks.wersjaAdresow
      : null
  const linkMapa = hrefDla(stan, { ekran: 'szukaj' })
  const [jakOtwarte, setJakOtwarte] = useState(false)

  // Czekamy, dopóki dane nie rozstrzygną, czy adres istnieje: kompakt jeszcze się ładuje, link czeka na
  // słownik id albo kafel adresu jest w drodze. Pusta karta „Nie ma takiego adresu” tylko po rozstrzygnięciu.
  const czekam =
    dane.stan === 'ladowanie' &&
    (hk.stan !== 'gotowe' || (stan.wybrany === null ? linkCzekaNaSlownik() : adres === null))
  if (czekam) {
    return (
      <main className="tresc okol">
        <Wczytywanie />
      </main>
    )
  }
  if (stan.wybrany === null || !adres || !wynik || wersja === null) {
    return (
      <main className="tresc okol">
        <section className="karta okol-pusta">
          <h1 className="okol-h1" tabIndex={-1}>
            Nie ma takiego adresu
          </h1>
          <p>Wybierz adres na mapie albo w wyszukiwarce, żeby zobaczyć jego kartę.</p>
          <a href={linkMapa} className="przycisk-glowny">
            Wróć do mapy
          </a>
        </section>
      </main>
    )
  }

  const warstwyWyniku = wynik.warstwy.filter((w) => w.kategoria !== 'kontekst')
  const wybranaLista =
    wynik.warstwy.find((w) => czyWarstwaWyborow(w.id) && w.wagaUzytkownika > 0)?.id ??
    wynik.warstwy.find((w) => czyWarstwaWyborow(w.id) && stan.kierunki[w.id])?.id ??
    'sejm2023_lista_1'
  const kontekst = wynik.warstwy.filter(
    (w) => w.kategoria === 'kontekst' && (!czyWarstwaWyborow(w.id) || w.id === wybranaLista),
  )
  const { mocne, slabe } = mocneISlabe(wynik.warstwy, wynik.wynik)
  const atrapa = wynik.warstwy.some((w) => w.meta.atrapa)
  // Okolica z okolice.json (jednostka SIM albo miejscowość); bez niej dzielnica Krakowa albo gmina.
  const miejsce = miejsceAdresu(adres, stan.wybrany, okolice)

  return (
    <main className="tresc okol">
      <a href={linkMapa} className="okol-wroc" onClick={wrocDoMapy}>
        Wróć do mapy
      </a>

      <Naglowek
        wynik={wynik}
        nazwa={opisAdresu(adres)}
        miejsce={miejsce}
        atrapa={atrapa}
        onJakLiczymy={() => {
          setJakOtwarte(true)
          requestAnimationFrame(() =>
            document.getElementById('jak-liczymy')?.scrollIntoView({ behavior: 'smooth' }),
          )
        }}
      />

      <JakLiczymy wynik={wynik} otwarte={jakOtwarte} onZmiana={setJakOtwarte} />

      <section
        className="karta okol-wybor-trybu"
        aria-labelledby="h-wybor-trybu"
        data-sekcja="wybor-trybu"
      >
        <h2 id="h-wybor-trybu" className="okol-h2">
          Pod jakim kątem oceniasz ten adres?
        </h2>
        <div className="okol-wybor-trybu__opcje">
          {TRYBY.map((t) => (
            // Cel pomiaru to stały id trybu z kodu (kupuje, wynajmuje, biznes): każdy tryb jest
            // osobnym celem, bo to różne decyzje, a nie warianty jednej czynności.
            <button
              key={t.id}
              type="button"
              data-cel={`tryb-${t.id}`}
              aria-pressed={stan.tryb === t.id}
              onClick={() => {
                ustawTryb(t.id)
                if (t.id === 'biznes') {
                  dodajMiejsceBiznesu({ lon: adres.lon, lat: adres.lat })
                  przejdz('biznes')
                }
              }}
            >
              <strong>{t.nazwa}</strong>
              <span>{t.opis}</span>
            </button>
          ))}
        </div>
      </section>

      <PoleZapytajOAdres indeks={stan.wybrany} />

      <section aria-labelledby="h-kategorie" className="karta" data-sekcja="kategorie">
        <h2 id="h-kategorie" className="okol-h2">
          Oceny kategorii
        </h2>
        <ul className="okol-lista">
          {KATEGORIE_WYNIKU.map((id) => (
            <PasekKategorii
              key={id}
              nazwa={KATEGORIE[id]}
              ocena={wynik.kategorie.find((k) => k.kategoria === id)?.ocena ?? null}
            />
          ))}
        </ul>
      </section>

      <section aria-labelledby="h-dlaczego" className="okol-sekcja">
        <h2 id="h-dlaczego" className="okol-h2">
          Dlaczego taki wynik
        </h2>
        {/* Znacznik na parze kart, nie na całej sekcji: „Co by to zmieniło” poniżej ma własny klucz,
            a zagnieżdżone sekcje zlewałyby czas czytania obu bloków w jeden. */}
        <div className="okol-dwie" data-sekcja="dlaczego">
          <Strony tytul="Najmocniejsze strony" pozycje={mocne} wariant="plus" />
          <Strony tytul="Co obniża wynik" pozycje={slabe} wariant="minus" />
        </div>
        <Suspense
          fallback={
            <p className="komunikat" role="status">
              Wczytuję scenariusze…
            </p>
          }
        >
          <CoByToZmienilo warstwy={wynik.warstwy} />
        </Suspense>
      </section>

      <LepszySasiad adres={stan.wybrany} />

      <SekcjaMapy />

      <Rozbicie warstwy={warstwyWyniku} wynik={wynik.wynik} />

      {kontekst.length > 0 && (
        <NaCoDzien warstwy={kontekst} indeks={stan.wybrany} wersja={wersja} />
      )}

      <p className="okol-przypis">
        Źródło, licencję, rozdzielczość i datę danych podajemy przy każdej warstwie w tabeli.
        Kategoria bez danych jest szara i nigdy nie liczy się jako zero.
      </p>
      {okolice && miejsce.rodzaj !== 'zapas' && <ZrodlaOkolicy miejsce={miejsce} plik={okolice} />}
      {miejsce.potoczne.length > 0 && (
        <p className="okol-przypis">Nazwy osiedli: © OpenStreetMap contributors, licencja ODbL.</p>
      )}
    </main>
  )
}

/** Po tylu ms czekania na dane karta przyznaje, że trwa to za długo, i daje wyjście. */
const DLUGIE_WCZYTYWANIE_MS = 10_000

function Wczytywanie() {
  const [dlugo, setDlugo] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setDlugo(true), DLUGIE_WCZYTYWANIE_MS)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="komunikat" role="status">
      {dlugo ? (
        <>
          <p>Dane tego adresu wczytują się dłużej niż zwykle. Sprawdź połączenie z internetem.</p>
          <button
            type="button"
            className="przycisk-glowny"
            data-cel="ponow-wczytanie"
            onClick={() => location.reload()}
          >
            Spróbuj ponownie
          </button>
        </>
      ) : (
        'Wczytuję dane…'
      )}
    </div>
  )
}

/**
 * Sekcja „mapa” karty to „Okolica w 3D”. Należy do toru mapy (src/miasto3d), więc znacznik daje
 * opakowanie, a nie sam komponent. Div bez własnych stylów jest elementem flexa `.tresc` zamiast
 * sekcji – układ i odstępy zostają te same. Na telefonie i przy oszczędzaniu danych `Sekcja3D`
 * nie renderuje nic; wtedy nie ma też opakowania, bo pusty element dodałby do kolumny 24 px
 * odstępu. Oba warunki liczy ta sama funkcja przy montowaniu, więc nie rozjadą się.
 */
function SekcjaMapy() {
  if (trybLekki()) return null
  return (
    <div data-sekcja="mapa">
      <Sekcja3D />
    </div>
  )
}

function Naglowek({
  wynik,
  nazwa,
  miejsce,
  atrapa,
  onJakLiczymy,
}: {
  wynik: WynikAdresu
  nazwa: string
  miejsce: MiejsceAdresu
  atrapa: boolean
  onJakLiczymy: () => void
}) {
  const stan = useStan((s) => s)
  const [komunikat, setKomunikat] = useState('')
  const litera = wynik.litera as LiteraEtykiety | null
  const potoczne = zdaniePotocznych(miejsce.potoczne)
  const { zDanymi, razem } = liczbyWarstw(wynik.warstwy)
  const procent = wynik.wynik === null ? 0 : Math.round(wynik.wynik)
  const pewnosc = Math.round(wynik.pewnosc * 100)
  const wPorownaniu = stan.porownanie.includes(wynik.i)

  // Pomiar udostępnień (panel: Sesje → udostępnienia według kanału). Element to stały id z kodu,
  // nie adres karty; kanał mówi, jak poszło: menu systemowe, schowek, rezygnacja albo błąd.
  async function udostepnij() {
    const url = location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: `adresscore: ${nazwa}`, url })
        udostepnienie('karta-adresu', 'natywne')
        return
      }
      await navigator.clipboard.writeText(url)
      setKomunikat('Skopiowano link.')
      udostepnienie('karta-adresu', 'kopia')
    } catch (e) {
      // Zamknięcie okna udostępniania to nie błąd.
      if (e instanceof DOMException && e.name === 'AbortError') {
        udostepnienie('karta-adresu', 'anulowano')
        return
      }
      setKomunikat('Nie udało się skopiować. Skopiuj adres z paska przeglądarki.')
      udostepnienie('karta-adresu', 'blad')
    }
  }

  function porownaj() {
    dodajDoPorownania(wynik.i)
    przejdz('porownanie')
  }

  return (
    <section className="karta okol-naglowek" aria-labelledby="h-adres" data-sekcja="etykieta">
      <div className="okol-glowa">
        <div className="okol-tytul">
          <div
            className="okol-pierscien"
            style={{
              background: `conic-gradient(${kolorWyniku(wynik.wynik).tlo} 0 ${procent}%, #e3e7e9 ${procent}% 100%)`,
            }}
          >
            <div className="okol-pierscien-srodek">
              <span className="okol-pierscien-wartosc mono">{liczba(wynik.wynik)}</span>
              <span className="okol-pierscien-podpis">na 100</span>
            </div>
          </div>
          <div className="okol-nazwa">
            {/* tabIndex=-1: Aplikacja przenosi tu fokus po zmianie ekranu. */}
            <h1 id="h-adres" className="okol-h1" tabIndex={-1}>
              {nazwa}
            </h1>
            <p className="okol-miejsce">
              {miejsce.rodzaj === 'zapas' ? (
                // Bez okolicy z pliku: dzielnica Krakowa albo gmina, jak przed #185.
                miejsce.nazwa
              ) : (
                <>
                  <span className="okol-miejsce-etykieta">Okolica</span>
                  <strong className="okol-miejsce-nazwa">{miejsce.nazwa}</strong>
                  {miejsce.podpis && <span>{podpisDlaMieszkanca(miejsce.podpis)}</span>}
                </>
              )}
              {atrapa && <span className="atrapa">dane przykładowe</span>}
            </p>
          </div>
        </div>

        <div className="okol-przyciski">
          {/* Jeden cel pomiaru dla obu podpisów: kliknięcie zawsze prowadzi do porównania (dodaje
              adres, jeśli go tam jeszcze nie ma). */}
          <button
            type="button"
            className="przycisk-glowny okol-przycisk"
            data-cel="dodaj-do-porownania"
            onClick={porownaj}
          >
            {wPorownaniu ? 'Przejdź do porównania' : 'Porównaj'}
          </button>
          <button
            type="button"
            className="seg okol-przycisk"
            data-cel="udostepnij"
            onClick={udostepnij}
          >
            Udostępnij
          </button>
          <button
            type="button"
            className="seg okol-przycisk"
            data-cel="jak-liczymy"
            onClick={onJakLiczymy}
          >
            Jak to policzyliśmy?
          </button>
          <span role="status" className="okol-status">
            {komunikat}
          </span>
        </div>
      </div>

      {(potoczne || miejsce.uwagi.length > 0) && (
        <div className="okol-okolica-opis">
          {potoczne && <p>{potoczne}</p>}
          {miejsce.uwagi.map((uwaga) => (
            <p key={uwaga}>{uwaga.replace(/ SIM(?![\p{L}])/gu, '')}</p>
          ))}
        </div>
      )}

      <div className="okol-wynik">
        <Etykieta litera={litera} wynik={wynik.wynik} />
        <div className="okol-pewnosc">
          <span>
            Dane dla {zDanymi} z {razem} warstw
          </span>
          <span
            className="okol-pewnosc-pasek"
            role="meter"
            aria-label="Kompletność danych w wybranych warstwach"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pewnosc}
          >
            <span
              style={{
                width: `${pewnosc}%`,
                background: wynik.pewnosc < 0.6 ? 'var(--ostrzezenie)' : 'var(--akcent)',
              }}
            />
          </span>
          <span className="mono okol-pewnosc-proc">kompletność danych {pewnosc}%</span>
        </div>
      </div>
    </section>
  )
}

function PasekKategorii({ nazwa, ocena }: { nazwa: string; ocena: number | null }) {
  return (
    <li className="okol-kat">
      <span>{nazwa}</span>
      {ocena === null ? (
        <>
          <span className="okol-pasek okol-pasek-brak" />
          <span className="okol-kat-brak">brak danych</span>
        </>
      ) : (
        <>
          <span className="okol-pasek">
            <span style={{ width: `${Math.round(ocena)}%`, background: kolorWyniku(ocena).tlo }} />
          </span>
          <span className="mono okol-kat-liczba">{liczba(ocena)}</span>
        </>
      )}
    </li>
  )
}

function Strony({
  tytul,
  pozycje,
  wariant,
}: {
  tytul: string
  pozycje: Wplyw[]
  wariant: 'plus' | 'minus'
}) {
  return (
    <div className="karta okol-strony">
      <h3 className={`okol-h3 okol-h3-${wariant}`}>{tytul}</h3>
      {pozycje.length === 0 && (
        <p className="okol-podpis">Żadna warstwa nie odbiega tu istotnie od średniej.</p>
      )}
      {pozycje.map((p) => (
        <div key={p.warstwa.id} className="okol-strona">
          <span className={`okol-punkty okol-punkty-${wariant} mono`}>
            {znakowanePunkty(p.punkty)}
          </span>
          <div className="okol-strona-tekst">
            <span className="okol-strona-nazwa">{zdanieCzynnika(p.warstwa)}</span>
            <span className="okol-strona-opis">
              {nazwaDlaMieszkanca(p.warstwa.meta.nazwa)}
              {/* Próg z normy zostaje przy fakcie: sama liczba µg nie mówi, czy to dużo. */}
              {p.warstwa.meta.norma && `: ${zdanieWarstwy(p.warstwa)}`}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

function Zrodla({ w }: { w: RozbicieWarstwy }) {
  const m = w.meta
  return (
    <details className="okol-zrodlo">
      <summary>Źródło danych</summary>
      {m.zrodla.map((z) => {
        const warunkiUrl = z.licencja.match(/https:\/\/[^\s)]+/)?.[0]
        const warunkiOpis = warunkiUrl ? z.licencja.replace(warunkiUrl, '').trim() : z.licencja
        return (
          <span className="okol-zrodlo-pozycja" key={z.url}>
            źródło:{' '}
            <a href={z.url} target="_blank" rel="noreferrer" data-cel="otworz-zrodlo">
              {z.nazwa}
            </a>
            ; stan danych: {z.dataDanych}; pobrano: {z.pobrano}
            {warunkiOpis && warunkiOpis !== '-' && <>; warunki: {warunkiOpis}</>}
            {warunkiUrl && (
              <>
                {' '}
                <a href={warunkiUrl} target="_blank" rel="noreferrer" data-cel="otworz-warunki">
                  pełne warunki ponownego wykorzystania
                </a>
              </>
            )}
          </span>
        )
      })}
      <span className="okol-rozdz">rozdzielczość: {opisRozdzielczosci(m)}</span>
      <span className="okol-metoda">przetworzenie przez adresscore: {m.opis}</span>
      {m.atrapa && <span className="atrapa">dane przykładowe</span>}
    </details>
  )
}

function Rozbicie({ warstwy, wynik }: { warstwy: RozbicieWarstwy[]; wynik: number | null }) {
  return (
    <section aria-labelledby="h-rozbicie" className="karta" data-sekcja="zrodla">
      <div className="okol-rozbicie-glowa">
        <h2 id="h-rozbicie" className="okol-h2">
          Rozbicie na warstwy
        </h2>
        <span className="okol-podpis">
          Waga × ocena = wkład. Wkłady sumują się do wyniku
          {wynik === null ? '' : ` (${liczba(wynik)})`}.
        </span>
      </div>
      <div className="okol-przewijanie" tabIndex={0} role="region" aria-label="Tabela warstw">
        <table className="okol-tabela">
          <thead>
            <tr>
              <th scope="col">Warstwa</th>
              <th scope="col">Waga</th>
              <th scope="col">Ocena (0–100)</th>
              <th scope="col" className="okol-prawo">
                Wkład
              </th>
            </tr>
          </thead>
          <tbody>
            {warstwy.map((w) => (
              <tr key={w.id}>
                <td>
                  <span className="okol-warstwa-nazwa">{nazwaDlaMieszkanca(w.meta.nazwa)}</span>
                  <span className="okol-warstwa-wartosc mono">{opisWartosci(w)}</span>
                  <Zrodla w={w} />
                </td>
                <td className="mono">{w.wagaUzytkownika}/4</td>
                <td>
                  <KomorkaOceny w={w} />
                </td>
                <td className="mono okol-prawo">
                  {w.wklad === null ? '–' : liczbaPL(Math.round(w.wklad * 10) / 10)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function KomorkaOceny({ w }: { w: RozbicieWarstwy }) {
  if (w.ocena === null) {
    // Brak oceny ma kilka powodów, a żaden nie jest zerem.
    const powod = powodPominiecia(w)
    return (
      <span className="okol-ocena">
        <span className="okol-pasek okol-pasek-brak" />
        <span className="okol-kat-brak">{powod}</span>
      </span>
    )
  }
  return (
    <span className="okol-ocena">
      <span className="okol-pasek">
        <span style={{ width: `${Math.round(w.ocena)}%`, background: kolorWyniku(w.ocena).tlo }} />
      </span>
      <span className="mono">{liczba(w.ocena)}</span>
    </span>
  )
}

function NaCoDzien({
  warstwy,
  indeks,
  wersja,
}: {
  warstwy: RozbicieWarstwy[]
  indeks: number
  wersja: string
}) {
  return (
    <section
      aria-labelledby="h-codzien"
      className="karta okol-codzien"
      data-sekcja="dodatkowe-dane"
    >
      <h2 id="h-codzien" className="okol-h2">
        Dodatkowe dane o okolicy
      </h2>
      <p className="okol-podpis">
        Fakty o okolicy. Wybrane przez Ciebie warstwy z wagą większą od zera wpływają na wynik.
      </p>
      <dl className="okol-fakty">
        {warstwy.map((w) => (
          <div key={w.id} className="okol-fakt">
            <dt>
              {nazwaDlaMieszkanca(w.meta.nazwa)}
              <Zrodla w={w} />
            </dt>
            <dd>
              {opisWartosci(w)}
              {w.id === 'szkola_podst_wynik_e8' && w.wartosc !== null && (
                <SzczegolySzkoly indeks={indeks} wersja={wersja} />
              )}
              {w.id === 'mpzp_status' && (
                <SzczegolyMpzp indeks={indeks} wersja={wersja} wartosc={w.wartosc} />
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** Podpis okolicy bez numeru jednostki SIM: „jednostka SIM I.2, dzielnica …” → „dzielnica …”. */
function podpisDlaMieszkanca(podpis: string): string {
  return podpis.replace(/^jednostka SIM[^,]*(, |$)/, '')
}

/**
 * Skąd okolica adresu i dlaczego nazwy osiedli nie są przypisane do adresu (etl/okolice.md).
 * Nazwy OSM wymagają atrybucji, więc stoi tu „© OpenStreetMap contributors” i licencja ODbL.
 */
function ZrodlaOkolicy({ miejsce, plik }: { miejsce: MiejsceAdresu; plik: PlikOkolic }) {
  const zrodla = zrodlaOkolic(plik)
  return (
    <details className="okol-przypis okol-zrodla-okolicy">
      <summary>Skąd nazwa okolicy</summary>
      Okolica adresu to{' '}
      {miejsce.rodzaj === 'sim'
        ? 'jednostka SIM, czyli część Krakowa z podziału Systemu Informacji Miejskiej, w której leży punkt adresowy.'
        : 'miejscowość z rejestru adresów, bo poza Krakowem nie ma jednostek SIM.'}
      {miejsce.potoczne.length > 0 &&
        ' Nazwy osiedli to punkty z OpenStreetMap leżące w jednostce, a nie granice osiedli, więc nie podajemy, w którym z nich leży adres.'}{' '}
      Źródła okolic:{' '}
      {zrodla.map((z, k) => (
        <Fragment key={z.nazwa}>
          {k > 0 && ' · '}
          <a href={z.osm ? URL_PRAW_OSM : z.url} target="_blank" rel="noreferrer">
            {z.nazwa}
          </a>{' '}
          (stan {z.dataDanych})
        </Fragment>
      ))}
      .
    </details>
  )
}

/**
 * Karta ma własną ścieżkę (/adres/…), a mapa żyje pod /#/…, więc zwykły link przeładowywał
 * stronę i gubił stan w pamięci – m.in. otwartą sekcję Lepszy sąsiad, przez co znaczniki
 * kandydatów nigdy nie pojawiały się na mapie. Zmiana ekranu w aplikacji zapisuje URL sama.
 * Klik z modyfikatorem (nowa karta) zostaje zwykłym linkiem.
 */
function wrocDoMapy(e: React.MouseEvent<HTMLAnchorElement>) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  przejdz('szukaj')
}
