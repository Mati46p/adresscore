// Podsumowanie wybranego adresu: wynik, okolica i główne czynniki bez opisów. Pełny rachunek jest na karcie.
// Dwa warianty: karta w rogu mapy (desktop, z ×) i sekcja na górze arkusza (telefon, bez ×).
import { useState } from 'react'
import { kolorWyniku } from '@/wynik/kolorWyniku'
import { type MiejsceAdresu, podpisDlaMieszkanca } from '@/wynik/miejsceAdresu'
import { useWynikAdresu } from '@/wynik/useWyniki'
import {
  liczbyWarstw,
  mocneISlabe,
  type Wplyw,
  zdanieCzynnika,
  znakowanePunkty,
} from './okolica/wyjasnienie'

interface Props {
  indeks: number
  nazwa: string
  onOtworz: () => void
  /** `mapa` – karta w rogu mapy z ×; `arkusz` – sekcja w arkuszu, bez ×. */
  wariant?: 'mapa' | 'arkusz'
  /** Okolica wybranego adresu (jednostka SIM, miejscowość albo zapas); brak = bez podpisu. */
  miejsce?: MiejsceAdresu | null
  /** Filtry wykluczają adres / nie da się ich sprawdzić z powodu braku danych. */
  wykluczony?: boolean
  niewiadomy?: boolean
  wPorownaniu: boolean
  /** Limit porównania wyczerpany: dodanie jest zablokowane (usunięcie zawsze działa). */
  limitPorownania: boolean
  onPorownanie: () => void
  /** Tekst ogłoszenia dla czytnika (adres, warstwa, wynik, uwagi o filtrach). */
  ogloszenie: string
}

export function MiniKarta({
  indeks,
  nazwa,
  onOtworz,
  wariant = 'mapa',
  miejsce = null,
  wykluczony = false,
  niewiadomy = false,
  wPorownaniu,
  limitPorownania,
  onPorownanie,
  ogloszenie,
}: Props) {
  const wynik = useWynikAdresu(indeks)
  // Zamknięcie dotyczy tylko tego adresu: kolejny wybór na mapie pokazuje okienko znowu.
  const [zamkniety, setZamkniety] = useState<number | null>(null)
  if (!wynik || (wariant === 'mapa' && zamkniety === indeks)) return null

  const { zDanymi, razem } = liczbyWarstw(wynik.warstwy)
  const kolor = kolorWyniku(wynik.wynik)
  const Znacznik = wariant === 'mapa' ? 'aside' : 'section'

  return (
    <Znacznik
      className={`mini-karta mini-karta--${wariant}`}
      aria-label={`Wynik: ${nazwa}`}
      data-cel="mini-karta"
    >
      {wariant === 'mapa' && (
        <button
          type="button"
          className="mini-karta__zamknij"
          aria-label="Zamknij podgląd wyniku"
          onClick={() => setZamkniety(indeks)}
        >
          ×
        </button>
      )}
      <span className="sr-only" role="status">
        {ogloszenie}
      </span>
      <div className="mini-karta__gora">
        <span
          className="mini-karta__plakietka mono"
          data-brak={wynik.wynik === null || undefined}
          style={{ background: kolor.tlo, color: kolor.tekst }}
        >
          {wynik.wynik === null ? '–' : Math.round(wynik.wynik)}
        </span>
        <div className="mini-karta__opis">
          <strong className="mini-karta__nazwa">{nazwa}</strong>
          {miejsce && (
            <span className="mini-karta__okolica">
              {miejsce.rodzaj === 'zapas' ? (
                miejsce.nazwa
              ) : (
                <>
                  Okolica: <strong>{miejsce.nazwa}</strong>
                  {miejsce.podpis && `, ${podpisDlaMieszkanca(miejsce.podpis)}`}
                </>
              )}
            </span>
          )}
          <span className="mini-karta__okolica">
            {wynik.wynik === null ? 'brak danych' : 'na 100'} · dane dla {zDanymi} z {razem} warstw
          </span>
          {wykluczony && <span className="mini-karta__uwaga">wykluczony filtrem</span>}
          {niewiadomy && (
            <span className="mini-karta__uwaga">nie wiemy, czy spełnia filtr (brak danych)</span>
          )}
        </div>
      </div>
      {/* W arkuszu czynniki stoją osobno, w przewijanej treści (`CzynnikiMiniKarty`). */}
      {wariant === 'mapa' && <Czynniki wynik={wynik} />}
      <div className="mini-karta__akcje">
        <button
          type="button"
          className="mini-karta__cta"
          data-cel="otworz-karte"
          onClick={onOtworz}
        >
          Otwórz kartę
        </button>
        {/* Dwa przyciski, nie jeden ze zmiennym kluczem: pomiar wymaga stałych `data-cel`. */}
        {wPorownaniu ? (
          <button
            type="button"
            className="mini-karta__drugi"
            data-cel="usun-z-porownania"
            onClick={onPorownanie}
          >
            Usuń z porównania
          </button>
        ) : (
          <button
            type="button"
            className="mini-karta__drugi"
            data-cel="dodaj-do-porownania"
            disabled={limitPorownania}
            onClick={onPorownanie}
          >
            Dodaj do porównania
          </button>
        )}
      </div>
    </Znacznik>
  )
}

/** Mocne i słabe strony adresu z arkusza: pod nagłówkiem z wynikiem, żeby ten został niski. */
export function CzynnikiMiniKarty({ indeks }: { indeks: number }) {
  const wynik = useWynikAdresu(indeks)
  return wynik ? <Czynniki wynik={wynik} /> : null
}

function Czynniki({ wynik }: { wynik: NonNullable<ReturnType<typeof useWynikAdresu>> }) {
  const { mocne, slabe } = mocneISlabe(wynik.warstwy, wynik.wynik, 3)
  if (mocne.length === 0 && slabe.length === 0) return null
  return (
    <div className="mini-karta__czynniki">
      <Lista tytul="Mocne" pozycje={mocne} wariant="plus" />
      <Lista tytul="Słabe" pozycje={slabe} wariant="minus" />
    </div>
  )
}

function Lista({
  tytul,
  pozycje,
  wariant,
}: {
  tytul: string
  pozycje: Wplyw[]
  wariant: 'plus' | 'minus'
}) {
  if (pozycje.length === 0) return null
  return (
    <div className="mini-karta__lista">
      <span className="mini-karta__tytul">{tytul}</span>
      <ul>
        {pozycje.map((p) => (
          <li key={p.warstwa.id}>
            <span className={`mini-karta__pkt mini-karta__pkt--${wariant} mono`}>
              {znakowanePunkty(p.punkty)}
            </span>
            <span className="mini-karta__czynnik">{zdanieCzynnika(p.warstwa)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
