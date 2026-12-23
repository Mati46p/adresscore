import { useEffect, useId, useMemo, useState } from 'react'
import { liczba, opisAdresu } from '@/karta/adres'
import { opisRozdzielczosci, zdanieCzynnika } from '@/karta/okolica/wyjasnienie'
import { etykietaDlaMieszkanca, nazwaDlaMieszkanca } from '@/karta/okolica/zdaniaWarstw'
import { PanelFiltrow } from '@/karta/panel/PanelFiltrow'
import { etykietaKierunku } from '@/karta/panel/preferencje'
import { Wyszukiwarka } from '@/karta/wyszukiwarka/Wyszukiwarka'
import type { Adres } from '@/kontrakty'
import { KATEGORIE } from '@/kontrakty'
import { PUNKTY } from '@/lib/punktyLamania'
import { udostepnienie } from '@/pomiar/pomiar.ts'
import { filtryZBudzetem } from '@/wynik/budzet'
import { useDane } from '@/wynik/dane'
import { ocenFiltr, opisFiltru, type TwardyFiltr } from '@/wynik/filtry'
import { useKafleZPamieci } from '@/wynik/kafle'
import { kolorWyniku } from '@/wynik/kolorWyniku'
import { miejsceAdresu } from '@/wynik/miejsceAdresu'
import type { RozbicieWarstwy } from '@/wynik/silnik'
import { wynikAdresu } from '@/wynik/silnik'
import { dodajDoPorownania, hrefDla, useStan, usunZPorownania } from '@/wynik/stan'
import { useKompaktEkranu, useOkoliceKompaktu } from '@/wynik/startKompakt'
import { MAKS_POROWNANIE } from '@/wynik/url'
import { useWyniki } from '@/wynik/useWyniki'
import {
  type OkolicaPorownania,
  OSIE,
  priorytety,
  punktyRadaru,
  RADAR_X,
  RADAR_Y,
  ranking,
  warstwyPorownania,
  werdykt,
} from './model'
import './porownanie.css'
import { useAdresyWyszukiwarki, useKafleAdresow } from './useKompaktPorownania'
import { adresZKafla } from './zKafli'

const KOLORY = ['#176448', '#bc6b38', '#4b67a1', '#9a5f91', '#697a2e']

const PUSTE_ADRESY: Adres[] = []

/** Fakt do komórki tabeli: nazwa warstwy stoi już w nagłówku wiersza, więc jej nie powtarzamy. */
function faktKomorki(w: RozbicieWarstwy | undefined): string {
  if (!w || w.wartosc === null) return 'Brak danych'
  const zdanie = zdanieCzynnika(w)
  const przedrostek = `${nazwaDlaMieszkanca(w.meta.nazwa)}: `
  return zdanie.startsWith(przedrostek) ? zdanie.slice(przedrostek.length) : zdanie
}

/** Wynik na tle w kolorze mapy; liczba stoi w środku, więc kolor nie jest jedynym nośnikiem. */
function Plakietka({ wynik }: { wynik: number | null }) {
  const { tlo, tekst } = kolorWyniku(wynik)
  return (
    <span className="porownanie-plakietka" style={{ background: tlo, color: tekst }}>
      {liczba(wynik)}
    </span>
  )
}

function TabelaAtrybutow({
  okolice,
  filtry,
  wykluczone,
  zPlikuOkolic,
}: {
  okolice: readonly OkolicaPorownania[]
  filtry: readonly TwardyFiltr[]
  wykluczone: ReadonlySet<string>
  /** Czy okolice adresów pochodzą z pliku okolice.json (Kraków); bez niego dzielnica albo gmina z adresu. */
  zPlikuOkolic: boolean
}) {
  const grupy = warstwyPorownania(okolice[0]!.wynik)
  // Okolice z pliku ma tylko Kraków (jednostki SIM i miejscowości obwarzanka, D8, #223); inne miasta pokazują
  // dzielnicę albo gminę z adresu (miejsceAdresu: zapas), więc podpis wiersza mówi to, co jest w komórkach.
  const podpisOkolicy = zPlikuOkolic
    ? 'Część miasta w Krakowie, miejscowość poza nim'
    : 'Dzielnica albo gmina adresu'
  return (
    <section
      className="porownanie-tabela"
      aria-labelledby="porownanie-tabela-h"
      data-sekcja="porownanie-tabela"
    >
      <h2 id="porownanie-tabela-h">Pełna tabela atrybutów</h2>
      <p>
        Wszystkie dostępne warstwy dla porównywanych adresów. Waga 0 i warstwy informacyjne nie
        zmieniają wyniku; brak danych nie jest zerem. Przewiń tabelę w bok, aby zobaczyć kolejne
        adresy.
      </p>
      <div
        className="porownanie-tabela__przewijanie"
        role="region"
        aria-label="Tabela wszystkich atrybutów porównywanych adresów"
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Atrybut</th>
              {okolice.map((o, i) => (
                <th key={o.id} scope="col">
                  <span
                    className="porownanie-kropka"
                    style={{ background: o.kolor ?? KOLORY[i] }}
                  />{' '}
                  {o.nazwa}
                  {wykluczone.has(o.id) && <small>Wykluczony filtrem · dane informacyjne</small>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="porownanie-tabela__okolica">
              <th scope="row">
                Okolica<small>{podpisOkolicy}</small>
              </th>
              {okolice.map((o) => (
                <td key={o.id}>
                  <strong>{o.miejsce?.nazwa ?? 'Brak danych'}</strong>
                  {o.miejsce?.opis && (
                    <small>{o.miejsce.opis.replace(/^jednostka SIM[^,·]*(, | · )/, '')}</small>
                  )}
                </td>
              ))}
            </tr>
            <tr className="porownanie-tabela__wynik">
              <th scope="row">
                Wynik łączny<small>Według obecnych wag</small>
              </th>
              {okolice.map((o) => (
                <td key={o.id}>
                  <strong>
                    <Plakietka wynik={o.wynik.wynik} />
                    {o.wynik.litera ? ` / ${o.wynik.litera}` : ''}
                  </strong>
                  <small>Dostępność danych: {Math.round(o.wynik.pewnosc * 100)}%</small>
                </td>
              ))}
            </tr>
            {grupy.flatMap(({ kategoria, warstwy: grupa }) => {
              if (grupa.length === 0) return []
              return [
                <tr className="porownanie-tabela__grupa" key={`${kategoria}-grupa`}>
                  <th scope="rowgroup" colSpan={okolice.length + 1}>
                    {KATEGORIE[kategoria]}
                  </th>
                </tr>,
                ...grupa.map((w) => (
                  <tr key={w.id}>
                    <th scope="row">
                      {nazwaDlaMieszkanca(w.meta.nazwa)}
                      <details className="porownanie-zrodlo">
                        <summary>Źródło danych</summary>
                        <small>
                          {w.meta.zrodla.map((z) => z.nazwa).join(', ') || 'Źródło niepodane'} ·{' '}
                          {opisRozdzielczosci(w.meta)}
                          {w.meta.zrodla[0]?.dataDanych
                            ? ` · stan ${w.meta.zrodla[0].dataDanych}`
                            : ''}
                        </small>
                      </details>
                      <small>
                        Waga {w.wagaUzytkownika}/4 ·{' '}
                        {w.kierunek ? etykietaKierunku(w.meta, w.kierunek) : 'Bez kierunku oceny'}
                        {w.meta.atrapa ? ' · dane przykładowe' : ''}
                      </small>
                    </th>
                    {okolice.map((o) => {
                      const pomiar = o.wynik.warstwy.find((x) => x.id === w.id)
                      return (
                        <td key={o.id}>
                          <strong>{faktKomorki(pomiar)}</strong>
                          {pomiar?.etykieta && (
                            <small>{etykietaDlaMieszkanca(pomiar.etykieta)}</small>
                          )}
                          <small>
                            {pomiar?.liczona
                              ? pomiar.ocena === null
                                ? 'Ocena: brak danych'
                                : null
                              : pomiar?.wagaUzytkownika === 0
                                ? 'Pominięte w wyniku (waga 0)'
                                : 'Informacyjnie – bez wpływu na wynik'}
                            {pomiar?.liczona && pomiar.ocena !== null && (
                              <>
                                Ocena: <Plakietka wynik={pomiar.ocena} /> na 100
                              </>
                            )}
                            {pomiar?.niedostepny ? ' · warstwa niedostępna' : ''}
                          </small>
                        </td>
                      )
                    })}
                  </tr>
                )),
              ]
            })}
            {filtry.length > 0 && (
              <tr className="porownanie-tabela__grupa">
                <th scope="rowgroup" colSpan={okolice.length + 1}>
                  Twarde filtry
                </th>
              </tr>
            )}
            {filtry.map((filtr) => {
              const meta = okolice[0]?.wynik.warstwy.find((w) => w.id === filtr.id)?.meta
              return (
                <tr key={`filtr-${filtr.id}`}>
                  <th scope="row">
                    {opisFiltru(filtr, meta)}
                    <small>Filtr wyklucza adres, nie obniża oceny.</small>
                  </th>
                  {okolice.map((o) => {
                    const pomiar = o.wynik.warstwy.find((w) => w.id === filtr.id)
                    const ocena = ocenFiltr(pomiar?.wartosc, filtr)
                    return (
                      <td key={o.id}>
                        <strong>
                          {ocena === 'spelnia'
                            ? 'Spełnia'
                            : ocena === 'narusza'
                              ? 'Nie spełnia'
                              : 'Nie wiadomo'}
                        </strong>
                        <small>{faktKomorki(pomiar)}</small>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Radar({ okolice }: { okolice: readonly OkolicaPorownania[] }) {
  const wagi = priorytety(okolice)
  const opisId = useId()
  return (
    <div className="porownanie-wykres" data-sekcja="porownanie-wykres">
      <div
        className="porownanie-wykres__przewijanie"
        role="region"
        aria-label="Wykres radarowy"
        tabIndex={0}
      >
        <svg
          viewBox="0 0 600 450"
          role="img"
          aria-label="Radar ocen kategorii i priorytetów"
          aria-describedby={opisId}
        >
          {[25, 50, 75, 100].map((poziom) => (
            <polygon
              key={poziom}
              points={punktyRadaru(OSIE.map(() => poziom)) ?? ''}
              fill="none"
              stroke="#dce3df"
            />
          ))}
          {OSIE.map((id, i) => {
            const kat = -Math.PI / 2 + (i * 2 * Math.PI) / OSIE.length
            const x = RADAR_X + Math.cos(kat) * 140
            const y = RADAR_Y + Math.sin(kat) * 140
            const etykietaX = RADAR_X + Math.cos(kat) * 182
            return (
              <g key={id}>
                <line x1={RADAR_X} y1={RADAR_Y} x2={x} y2={y} stroke="#dce3df" />
                <text
                  x={etykietaX}
                  y={RADAR_Y + Math.sin(kat) * 182}
                  textAnchor={
                    Math.cos(kat) > 0.2 ? 'start' : Math.cos(kat) < -0.2 ? 'end' : 'middle'
                  }
                  dominantBaseline="middle"
                  fontSize="14"
                >
                  {id === 'bezpieczenstwo' ? (
                    <>
                      <tspan x={etykietaX} dy="-0.55em">
                        Bezpieczeństwo
                      </tspan>
                      <tspan x={etykietaX} dy="1.1em">
                        i ryzyko
                      </tspan>
                    </>
                  ) : (
                    KATEGORIE[id]
                  )}
                </text>
              </g>
            )
          })}
          {okolice.map((o, i) => {
            const wartosci = OSIE.map(
              (id) => o.wynik.kategorie.find((k) => k.kategoria === id)?.ocena ?? null,
            )
            const punkty = punktyRadaru(wartosci)
            return (
              punkty && (
                <polygon
                  key={o.id}
                  points={punkty}
                  fill={o.kolor ?? KOLORY[i]}
                  fillOpacity=".12"
                  stroke={o.kolor ?? KOLORY[i]}
                  strokeWidth="2.5"
                />
              )
            )
          })}
          <polygon
            points={punktyRadaru(OSIE.map((id) => wagi[id] * 100)) ?? ''}
            fill="none"
            stroke="#182c22"
            strokeWidth="2"
            strokeDasharray="5 5"
          />
        </svg>
      </div>
      <p id={opisId}>
        Przerywana linia pokazuje Twoje priorytety. Okolica z brakującą kategorią jest pokazana w
        tabeli, bez niepełnego wielokąta.
      </p>
      <details className="porownanie-wykres__tekst">
        <summary>Odczytaj wartości wykresu jako tekst</summary>
        <strong>Twoje priorytety (względem najwyższej wagi)</strong>
        <ul>
          {OSIE.map((id) => (
            <li key={id}>
              {KATEGORIE[id]}: {Math.round(wagi[id] * 100)}%
            </li>
          ))}
        </ul>
        <ul>
          {okolice.map((o) => (
            <li key={o.id}>
              <strong>{o.nazwa}</strong>
              <ul>
                {OSIE.map((id) => (
                  <li key={id}>
                    {KATEGORIE[id]}:{' '}
                    {liczba(o.wynik.kategorie.find((k) => k.kategoria === id)?.ocena)}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}

export function EkranPorownanie() {
  const dane = useDane()
  const stan = useStan((s) => s)
  const wyniki = useWyniki()
  // Bez pełnych danych (#247, B7b) ekran stoi na kompakcie: adresy i wyniki z kafli, kandydaci do dodania
  // z szukaj.bin (pobieranego dopiero przy fokusie w polu). Pełne dane otwiera tylko stary kompakt.
  const pelne = dane.stan === 'gotowe'
  const hk = useKompaktEkranu(pelne)
  const gotowy = pelne || hk.stan === 'gotowe'
  const [poleAktywne, ustawPoleAktywne] = useState(false)
  const porownywane = stan.porownanie.slice(0, MAKS_POROWNANIE)
  useKafleAdresow(hk, porownywane, !pelne)
  // Subskrypcja: ekran odświeża się, gdy kafle dochodzą do pamięci.
  const kafle = useKafleZPamieci(porownywane)
  const okoliceKompakt = useOkoliceKompaktu(hk, !pelne)
  const adresyKompakt = useAdresyWyszukiwarki(hk, !pelne && poleAktywne)
  const [status, ustawStatus] = useState('')
  const [szerokiEkran, ustawSzerokiEkran] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia(`(min-width: ${PUNKTY.l}px)`).matches,
  )
  const [panelOtwarty, ustawPanelOtwarty] = useState(false)
  useEffect(() => {
    const media = window.matchMedia(`(min-width: ${PUNKTY.l}px)`)
    const zmiana = () => ustawSzerokiEkran(media.matches)
    media.addEventListener('change', zmiana)
    return () => media.removeEventListener('change', zmiana)
  }, [])
  const kandydaci = dane.stan === 'gotowe' ? dane.adresy : (adresyKompakt ?? PUSTE_ADRESY)
  const adresyDoDodania = useMemo(() => {
    if (!gotowy) return []
    const wybrane = new Set(stan.porownanie)
    return kandydaci.filter((adres) => !wybrane.has(adres.i))
  }, [gotowy, kandydaci, stan.porownanie])
  const okoliceAdresow = dane.stan === 'gotowe' ? dane.okolice : okoliceKompakt
  const filtryRazem =
    stan.tryb === 'biznes' ? stan.filtry : filtryZBudzetem(stan.filtry, stan.budzet)
  const okolice: (OkolicaPorownania & { i: number; wykluczony: boolean; niewiadomy: boolean })[] = (
    dane.stan === 'gotowe'
      ? porownywane.flatMap((i, pozycja) => {
          const adres = dane.adresy[i]
          return adres
            ? [
                {
                  adres,
                  i,
                  pozycja,
                  wynik: wynikAdresu(i, dane.wskazniki, stan.wagi, stan.kierunki),
                  wykluczony: Boolean(wyniki?.wykluczenia.wykluczony[i]),
                  niewiadomy: Boolean(wyniki?.wykluczenia.niewiadomy[i]),
                },
              ]
            : []
        })
      : hk.stan === 'gotowe'
        ? porownywane.flatMap((i, pozycja) => {
            // Te same funkcje silnika i filtrów co dla pełnych danych, na wartościach kafla adresu.
            const z = adresZKafla(kafle[pozycja] ?? null, i, stan.wagi, stan.kierunki, filtryRazem)
            return z ? [{ ...z, i, pozycja }] : []
          })
        : []
  ).map(({ adres, i, pozycja, wynik, wykluczony, niewiadomy }) => ({
    id: adres.id,
    i,
    kolor: KOLORY[pozycja],
    nazwa: opisAdresu(adres),
    // Okolica z okolice.json (jednostka SIM, miejscowość); bez pliku dzielnica albo gmina.
    miejsce: miejsceAdresu(adres, i, okoliceAdresow),
    wynik,
    wykluczony,
    niewiadomy,
    href: hrefDla(stan, { ekran: 'okolica', wybrany: i }),
  }))
  const aktywneOkolice = okolice.filter((o) => !o.wykluczony)
  const wykluczonych = okolice.length - aktywneOkolice.length
  const atrapa =
    dane.stan === 'gotowe'
      ? dane.plikAdresow.atrapa || dane.wskazniki.some((w) => w.meta.atrapa)
      : hk.stan === 'gotowe' &&
        (hk.indeks.atrapa === true || hk.manifest.wskazniki.some((w) => w.atrapa))
  // Pomiar udostępnień: element to stały id z kodu, kanał – schowek albo błąd (menu systemowego tu nie ma).
  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(
        new URL(hrefDla(stan, { ekran: 'porownanie' }), location.href).href,
      )
      ustawStatus('Skopiowano link do porównania z aktualnymi wagami.')
      udostepnienie('porownanie', 'kopia')
    } catch {
      ustawStatus('Nie udało się skopiować. Skopiuj adres strony z przeglądarki.')
      udostepnienie('porownanie', 'blad')
    }
  }
  return (
    <main className="porownanie-uklad">
      <aside className="porownanie-panel" aria-label="Preferencje i filtry porównania">
        <details
          open={szerokiEkran || panelOtwarty}
          onToggle={(e) => {
            if (szerokiEkran) {
              if (!e.currentTarget.open) e.currentTarget.open = true
              return
            }
            ustawPanelOtwarty(e.currentTarget.open)
          }}
        >
          <summary tabIndex={szerokiEkran ? -1 : 0}>Preferencje i filtry</summary>
          <div className="porownanie-panel__zawartosc">
            <PanelFiltrow />
          </div>
        </details>
      </aside>
      <div className="tresc porownanie">
        <div className="porownanie-gora" data-sekcja="porownanie-naglowek">
          <div>
            <h1>Porównaj okolice pod siebie</h1>
            <p>
              Wyniki dla aktualnych wag. Filtry decydują, które adresy są porównywane. Możesz
              zestawić do {MAKS_POROWNANIE} adresów.
            </p>
          </div>
          {okolice.length > 0 && (
            <button
              className="seg"
              type="button"
              data-cel="kopiuj-link-porownania"
              onClick={kopiuj}
            >
              Kopiuj link
            </button>
          )}
        </div>
        {status && <p role="status">{status}</p>}
        {atrapa && (
          <p className="porownanie-uwaga">Dane przykładowe: część wyników pochodzi z atrapy.</p>
        )}
        {!gotowy && dane.stan !== 'blad' && (
          <p className="komunikat">Wczytywanie danych porównania…</p>
        )}
        {gotowy && !pelne && okolice.length < porownywane.length && (
          <p className="komunikat" role="status">
            Wczytuję adresy porównania…
          </p>
        )}
        {gotowy && stan.porownanie.length < MAKS_POROWNANIE && (
          <section
            className="porownanie-dodaj"
            aria-label="Dodaj adres do porównania"
            data-sekcja="porownanie-dodaj"
          >
            <h2>Dodaj adres do porównania</h2>
            <Wyszukiwarka
              adresy={adresyDoDodania}
              mierz
              wyczyscPoWyborze
              onFokus={() => ustawPoleAktywne(true)}
              onWybierz={(i) => {
                if (stan.porownanie.includes(i)) {
                  ustawStatus('Ten adres jest już w porównaniu.')
                  return
                }
                dodajDoPorownania(i)
                const wybrany = kandydaci.find((a) => a.i === i)
                ustawStatus(
                  wybrany
                    ? `Dodano ${opisAdresu(wybrany)} do porównania.`
                    : 'Dodano adres do porównania.',
                )
              }}
            />
            {!pelne && poleAktywne && adresyKompakt === null && (
              <p className="komunikat" role="status">
                Wczytuję listę adresów…
              </p>
            )}
          </section>
        )}
        {stan.porownanie.length === 0 && (
          <p className="komunikat">
            Lista jest pusta. Wyszukaj adres powyżej lub dodaj go z karty okolicy.{' '}
            <a href={hrefDla(stan, { ekran: 'szukaj' })}>Wróć do mapy</a>
          </p>
        )}
        {okolice.length > 0 && (
          <>
            {/* Linki i przyciski listy niosą adresy (tekst i aria-label), więc mają jawne cele pomiaru:
                bez nich nazwa celu wyprowadzałaby się z tekstu i wpuszczała adresy do kluczy CTA. */}
            <div
              className="porownanie-lista"
              aria-label="Wybrane adresy"
              data-sekcja="porownanie-lista"
            >
              {okolice.map((o) => (
                <div className="porownanie-adres" key={o.id}>
                  <span className="porownanie-kropka" style={{ background: o.kolor }} />
                  <a href={o.href} data-cel="otworz-karte">
                    {o.nazwa}
                  </a>
                  {o.wykluczony ? (
                    <span className="porownanie-adres__status">Wykluczony filtrem</span>
                  ) : o.niewiadomy ? (
                    <span className="porownanie-adres__status">Brak danych dla filtru</span>
                  ) : null}
                  <button
                    type="button"
                    data-cel="usun-z-porownania"
                    onClick={() => usunZPorownania(o.i)}
                    aria-label={`Usuń ${o.nazwa} z porównania`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            {wykluczonych > 0 && (
              <p className="porownanie-uwaga" role="status">
                {wykluczonych} {wykluczonych === 1 ? 'adres nie spełnia' : 'adresy nie spełniają'}{' '}
                twardych filtrów i {wykluczonych === 1 ? 'nie jest' : 'nie są'} uwzględniane w
                porównaniu. Możesz je usunąć lub zmienić filtry po lewej.
              </p>
            )}
            {aktywneOkolice.length === 0 && (
              <p className="komunikat">Żaden wybrany adres nie spełnia obecnych filtrów.</p>
            )}
            {aktywneOkolice.length > 0 && <Radar okolice={aktywneOkolice} />}
            <TabelaAtrybutow
              okolice={okolice}
              filtry={stan.filtry}
              zPlikuOkolic={okoliceAdresow !== null && okoliceAdresow !== undefined}
              wykluczone={new Set(okolice.filter((o) => o.wykluczony).map((o) => o.id))}
            />
            {aktywneOkolice.length > 0 && (
              <>
                <section
                  className="porownanie-ranking"
                  aria-label="Ranking dopasowania"
                  data-sekcja="porownanie-ranking"
                >
                  <h2>Dopasowanie do Ciebie</h2>
                  <ol>
                    {ranking(aktywneOkolice).map((o) => {
                      const najlepsza = [...o.wynik.kategorie]
                        .filter((k) => k.kategoria !== 'kontekst' && k.ocena !== null)
                        .sort((a, b) => (b.ocena ?? 0) - (a.ocena ?? 0))[0]
                      return (
                        <li key={o.id}>
                          <a href={o.href} data-cel="otworz-karte">
                            {o.nazwa}
                          </a>
                          <strong>
                            <Plakietka wynik={o.wynik.wynik} />
                            {o.wynik.litera ? ` / ${o.wynik.litera}` : ''}
                          </strong>
                          <span>
                            {o.wynik.wynik === null
                              ? 'Brak wyniku'
                              : `Dostępność danych: ${Math.round(o.wynik.pewnosc * 100)}%`}
                            {najlepsza && ` · Mocna strona: ${KATEGORIE[najlepsza.kategoria]}`}
                          </span>
                        </li>
                      )
                    })}
                  </ol>
                </section>
                <section className="porownanie-werdykt" data-sekcja="porownanie-werdykt">
                  <h2>Werdykt</h2>
                  <p>{werdykt(aktywneOkolice)}</p>
                  <small>
                    Braki danych nie są oceną zero. Wyniki zależą od aktualnych wag i dostępnych
                    warstw.
                  </small>
                </section>
              </>
            )}
          </>
        )}
      </div>
    </main>
  )
}
