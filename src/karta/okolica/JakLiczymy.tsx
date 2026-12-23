import { type ReactNode, useState } from 'react'
import { liczba } from '@/karta/adres'
import { KATEGORIE, type KategoriaId } from '@/kontrakty'
import { kolorWyniku } from '@/wynik/kolorWyniku'
import type { RozbicieWarstwy, WynikAdresu } from '@/wynik/silnik'
import {
  liczbaPL,
  opisWartosci,
  powodPominiecia,
  rozbicieWedlugWplywu,
  skladWyniku,
  wplywTekst,
  zdanieCzynnika,
} from './wyjasnienie'
import { SzczegolyZrodla } from './Zrodla'
import { nazwaDlaMieszkanca } from './zdaniaWarstw'

const PROC = (v: number) => `${liczbaPL(Math.round(v * 10) / 10)}%`
const PKT = (v: number) => liczbaPL(Math.round(v * 10) / 10)

/** Tyle najważniejszych warstw widać, zanim ktoś poprosi o resztę. */
const ILE_NA_POCZATEK = 8

/** `details`, którego treść powstaje dopiero po otwarciu (rozbicie ma ponad sto warstw). */
export function Rozwijane({
  naglowek,
  className,
  children,
}: {
  naglowek: ReactNode
  className: string
  children: () => ReactNode
}) {
  const [otwarte, setOtwarte] = useState(false)
  return (
    <details className={className} onToggle={(e) => setOtwarte(e.currentTarget.open)}>
      <summary>{naglowek}</summary>
      {otwarte && children()}
    </details>
  )
}

/**
 * Jeden blok „Jak policzyliśmy ten wynik”: pasek składu i rachunek kategorii, a pod nimi warstwy
 * od największego wpływu, warstwy bez danych i na życzenie pozostałe.
 */
export function JakLiczymy({
  wynik,
  otwarte,
  onZmiana,
}: {
  wynik: WynikAdresu
  otwarte: boolean
  onZmiana: (otwarte: boolean) => void
}) {
  const sklad = skladWyniku(wynik)
  const { liczone, bezDanych, pozostale } = rozbicieWedlugWplywu(wynik.warstwy, wynik.wynik)
  const [wszystkieLiczone, setWszystkieLiczone] = useState(false)
  const [wszystkieWarstwy, setWszystkieWarstwy] = useState(false)
  const widoczne = wszystkieLiczone ? liczone : liczone.slice(0, ILE_NA_POCZATEK)
  const grupy = (Object.keys(KATEGORIE) as KategoriaId[])
    .map((id) => ({ id, warstwy: pozostale.filter((w) => w.kategoria === id) }))
    .filter((g) => g.warstwy.length > 0)

  return (
    <section id="jak-liczymy" aria-labelledby="h-rozbicie" className="karta okol-jak">
      <h2 id="h-rozbicie" className="okol-h2">
        Jak policzyliśmy ten wynik
      </h2>
      <div data-sekcja="jak-liczymy">
        <p className="okol-podpis">
          Wynik = suma (udział wagi × ocena 0–100) po warstwach z danymi.
        </p>
        {sklad.wynik === null ? (
          <p className="okol-podpis">
            Pod tym adresem żadna wybrana warstwa nie ma danych, więc wyniku nie ma. Brak danych nie
            liczy się jako 0.
          </p>
        ) : (
          <>
            <div
              className="okol-jak-pasek"
              role="img"
              aria-label={`Skład wyniku ${liczba(sklad.wynik)} ze 100 punktów`}
            >
              {sklad.kategorie.map((k, n) => (
                <span
                  key={k.kategoria}
                  className={`okol-jak-seg okol-jak-k${n % 8}`}
                  style={{ width: `${k.wklad}%` }}
                  title={`${KATEGORIE[k.kategoria]}: ${PKT(k.wklad)} pkt`}
                />
              ))}
              <span
                className="okol-jak-reszta"
                style={{ width: `${sklad.brakDo100}%` }}
                title={`Brakuje do 100: ${PKT(sklad.brakDo100)} pkt`}
              />
            </div>
            <ul className="okol-jak-legenda">
              {sklad.kategorie.map((k, n) => (
                <li key={k.kategoria}>
                  <span className={`okol-jak-kropka okol-jak-k${n % 8}`} aria-hidden="true" />
                  {KATEGORIE[k.kategoria]} <span className="mono">{PKT(k.wklad)} pkt</span>
                </li>
              ))}
              <li>
                <span className="okol-jak-kropka okol-jak-reszta" aria-hidden="true" />
                punkty, których brakuje do 100{' '}
                <span className="mono">{PKT(sklad.brakDo100)} pkt</span>
              </li>
            </ul>
            <button
              type="button"
              className="seg okol-jak-przelacznik"
              aria-expanded={otwarte}
              data-cel="jak-liczymy-przelacznik"
              onClick={() => onZmiana(!otwarte)}
            >
              {otwarte ? 'Zwiń rachunek' : 'Pokaż rachunek'}
            </button>
          </>
        )}
        {otwarte && sklad.kategorie.length > 0 && (
          <>
            <div className="okol-przewijanie" tabIndex={0} role="region" aria-label="Skład wyniku">
              <table className="okol-tabela okol-jak-tabela">
                <thead>
                  <tr>
                    <th scope="col">Kategoria</th>
                    <th scope="col" className="okol-prawo">
                      Udział wagi
                    </th>
                    <th scope="col" className="okol-prawo">
                      Ocena (0–100)
                    </th>
                    <th scope="col" className="okol-prawo">
                      Wkład (pkt)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sklad.kategorie.map((k, n) => (
                    <tr key={k.kategoria}>
                      <th scope="row">
                        <span className={`okol-jak-kropka okol-jak-k${n % 8}`} aria-hidden="true" />
                        {KATEGORIE[k.kategoria]}
                      </th>
                      <td className="mono okol-prawo">{PROC(k.udzial)}</td>
                      <td className="mono okol-prawo">{liczba(k.ocena)}</td>
                      <td className="mono okol-prawo">{PKT(k.wklad)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="okol-podpis">
              Kompletność danych: {sklad.kompletnosc}%. Brak danych nigdy nie liczy się jako 0 –
              warstwa bez danych wypada z rachunku, a udziały pozostałych liczymy z ich sumy.
            </p>
          </>
        )}
      </div>

      <div data-sekcja="zrodla">
        {liczone.length > 0 && (
          <>
            <h3 className="okol-h3">Co najbardziej wpływa na wynik</h3>
            <p className="okol-podpis">
              Wpływ to punkty ponad albo pod to, co dałaby warstwa oceniona jak cały wynik. Rozwiń
              wiersz, żeby zobaczyć źródło.
            </p>
            <ul className="okol-wplywy">
              {widoczne.map((p) => (
                <Wiersz key={p.warstwa.id} w={p.warstwa} punkty={p.punkty} />
              ))}
            </ul>
            {!wszystkieLiczone && liczone.length > ILE_NA_POCZATEK && (
              <button
                type="button"
                className="seg okol-jak-przelacznik"
                data-cel="pokaz-wszystkie-liczone"
                onClick={() => setWszystkieLiczone(true)}
              >
                Pokaż wszystkie liczone ({liczone.length})
              </button>
            )}
          </>
        )}

        {bezDanych.length > 0 && (
          <div className="okol-bez-danych">
            <h3 className="okol-h3">Bez danych – nie wchodzą do wyniku ({bezDanych.length})</h3>
            <ul className="okol-wplywy">
              {bezDanych.map((w) => (
                <Wiersz key={w.id} w={w} punkty={null} />
              ))}
            </ul>
          </div>
        )}

        {pozostale.length > 0 && (
          <>
            <button
              type="button"
              className="seg okol-jak-przelacznik"
              aria-expanded={wszystkieWarstwy}
              data-cel="pokaz-wszystkie-warstwy"
              onClick={() => setWszystkieWarstwy(!wszystkieWarstwy)}
            >
              {wszystkieWarstwy ? 'Ukryj pozostałe warstwy' : 'Pokaż wszystkie warstwy'}
            </button>
            {wszystkieWarstwy &&
              grupy.map((g) => (
                <Rozwijane
                  key={g.id}
                  className="okol-rozwin"
                  naglowek={`${KATEGORIE[g.id]} – poza wynikiem (${g.warstwy.length})`}
                >
                  {() => (
                    <ul className="okol-wplywy">
                      {g.warstwy.map((w) => (
                        <Wiersz key={w.id} w={w} punkty={null} />
                      ))}
                    </ul>
                  )}
                </Rozwijane>
              ))}
          </>
        )}
      </div>
    </section>
  )
}

/** Wiersz: fakt, ocena i wpływ; po rozwinięciu nazwa warstwy, waga i źródło. */
function Wiersz({ w, punkty }: { w: RozbicieWarstwy; punkty: number | null }) {
  const kolor = w.ocena === null ? null : kolorWyniku(w.ocena)
  return (
    <li>
      <Rozwijane
        className="okol-wplyw"
        naglowek={
          <>
            <span className="okol-wplyw-fakt">{zdanieCzynnika(w)}</span>
            {kolor ? (
              <span
                className="okol-wplyw-ocena mono"
                style={{ background: kolor.tlo, color: kolor.tekst }}
              >
                <span className="sr-only">ocena </span>
                {liczba(w.ocena)}
              </span>
            ) : (
              <span className="okol-wplyw-brak">{powodPominiecia(w)}</span>
            )}
            {punkty !== null && (
              <span className="okol-wplyw-punkty mono">
                <span className="sr-only">wpływ </span>
                {wplywTekst(punkty)} pkt
              </span>
            )}
          </>
        }
      >
        {() => (
          <div className="okol-zrodlo okol-wplyw-szczegoly">
            <strong>{nazwaDlaMieszkanca(w.meta.nazwa)}</strong>
            <span className="okol-metoda">
              {opisWartosci(w)} · waga {w.wagaUzytkownika}/4
              {w.wklad !== null && w.liczona ? ` · wkład ${PKT(w.wklad)} pkt` : ''}
            </span>
            <SzczegolyZrodla w={w} />
          </div>
        )}
      </Rozwijane>
    </li>
  )
}
