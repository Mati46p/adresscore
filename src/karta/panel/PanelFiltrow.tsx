import { useEffect, useState } from 'react'
import { KATEGORIE, type KategoriaId, type WskaznikMeta } from '@/kontrakty'
import { useDane } from '@/wynik/dane'
import {
  BIZNESY,
  PERSONY,
  type PersonaId,
  TRYBY,
  type Tryb,
  ustawieniaPersony,
  warstwyBiznesu,
} from '@/wynik/persony'
import {
  type KierunekOceny,
  type Kierunki,
  KOLEJNOSC_KATEGORII,
  kierunekEfektywny,
  WAGA_MAX,
  type Wagi,
  wagaUzytkownika,
} from '@/wynik/silnik'
import {
  pobierzStan,
  useStan,
  ustawKierunek,
  ustawKomitet,
  ustawRodzajBiznesu,
  ustawTryb,
  ustawWage,
  ustawWagi,
  wybierzPersone,
} from '@/wynik/stan'
import { useMetaWarstw } from '@/wynik/startKompakt'
import { useWynikiMapy } from '@/wynik/useWynikiMapy'
import {
  KATEGORIE_SUWAKOW,
  type KategoriaSuwaka,
  NAZWY_POZIOMOW,
  POZIOM_NORMALNY,
  type Poziom,
  poziomKategorii,
  rozpoznajProfil,
  teSameWagi,
  wagiZKategorii,
} from '@/wynik/wagiZKategorii'
import './panel.css'
import { czyWarstwaWyborow } from '@/wynik/wybory'
import { grupyWarstw } from '../wyszukiwarka/grupyWarstw'
import { etykietaKierunku, kierunkiWarstwy } from './preferencje'
import { WybierakKomitetu } from './WybierakKomitetu'

/** Panel czyta z warstwy tylko `meta`, więc wystarczy manifest kompaktu (Szukaj bez pełnych danych). */
interface WarstwaPanelu {
  meta: WskaznikMeta
}

const OPCJE_WAGI = Array.from({ length: WAGA_MAX + 1 }, (_, n) => ({
  waga: n,
  nazwa: n === 0 ? '0 – pomijam' : n === WAGA_MAX ? `${n} – bardzo ważne` : String(n),
}))
/** Warstwy, w których obie strony są sensownym wyborem, choć mają domyślny kierunek. */
const KIERUNEK_DO_WYBORU = new Set(['sct_w_strefie', 'spp_podstrefa'])

const OPIS_TRYBU: Record<Tryb, string> = {
  kupuje:
    'Mocniej liczy się bezpieczeństwo i ryzyko (waga +1). Cena m² jest przykładowa i nie wpływa na wynik, dopóki nie podłączymy danych RCN.',
  wynajmuje:
    'Mocniej liczy się dojazd (waga +1). Szacunek czynszu: wkrótce – nie mamy jeszcze danych o najmie.',
  biznes:
    'Dalej od podobnej usługi i więcej stałych mieszkańców w polu 1 km² daje wyższy wynik. To wstępna ocena lokalizacji: nie mierzy ruchu pieszych, popytu ani sprzedaży.',
}

/** Po tylu ms oczekiwania na pliki filtrów panel mówi, że filtr się wczytuje (krótsze ładowanie jest ciche). */
const OPOZNIENIE_KOMUNIKATU_MS = 1500

/**
 * Stan filtrów twardych bez pełnych danych: pliki filtrów i skal idą z kompaktu leniwie, więc mapa
 * bywa chwilę nieprzefiltrowana. Pokazuje „wczytuje się” (po chwili) albo błąd, który źródło ponawia samo.
 */
function KomunikatFiltrow() {
  const wyniki = useWynikiMapy()
  const czeka = wyniki !== null && !wyniki.filtryGotowe
  const [dlugo, setDlugo] = useState(false)
  useEffect(() => {
    if (!czeka) {
      setDlugo(false)
      return
    }
    const t = setTimeout(() => setDlugo(true), OPOZNIENIE_KOMUNIKATU_MS)
    return () => clearTimeout(t)
  }, [czeka])
  if (!czeka) return null
  if (wyniki.filtryBlad)
    return (
      <p className="panel-uwaga" role="status">
        Nie udało się wczytać filtra – spróbuj ponownie
      </p>
    )
  return dlugo ? (
    <p className="panel-uwaga" role="status">
      Filtr wczytuje się…
    </p>
  ) : null
}

// Panel pamięta ostatni wybrany profil i ruchy suwaków: stan po ręcznej zmianie trzyma tylko 'wlasna'
// i same wagi. Zmienne modułu przeżywają zmianę ekranu; w renderze czytamy je przez stan komponentu.
let ostatniaPersona: PersonaId = 'rodzina'
let ostatniePoziomy: Partial<Record<KategoriaSuwaka, Poziom>> = {}

function opisDomyslny(meta: WskaznikMeta): string {
  return etykietaKierunku(
    meta,
    meta.kierunek === 'neutralny' ? 'wiecej-lepiej' : meta.kierunek,
  ).toLowerCase()
}

/**
 * Panel preferencji: tryb, profil i pięć suwaków kategorii; warstwy z wagami 0–4 pod „Dostosuj
 * szczegółowo”. Warstwy bierzemy z manifestu, więc nowa warstwa z ETL pojawia się tu bez zmian w kodzie.
 */
export function PanelFiltrow() {
  const dane = useDane()
  const tryb = useStan((s) => s.tryb)
  const biznes = useStan((s) => s.biznes)
  const persona = useStan((s) => s.persona)
  const wagi = useStan((s) => s.wagi)
  const kierunki = useStan((s) => s.kierunki)
  const [pamietana, setPamietana] = useState(ostatniaPersona)
  const [poziomy, setPoziomy] = useState(ostatniePoziomy)
  const [szczegoly, setSzczegoly] = useState<boolean | null>(null)
  const [zapytanie, setZapytanie] = useState('')
  // Wagi sprzed „Przywróć profil”; „Cofnij” jest, póki nic ich potem nie zmieniło.
  const [cofka, setCofka] = useState<{ przed: Wagi; kierunki: Kierunki; po: Wagi } | null>(null)

  if (persona !== 'wlasna' && persona !== pamietana) setPamietana(persona)
  useEffect(() => {
    ostatniaPersona = pamietana
    ostatniePoziomy = poziomy
  }, [pamietana, poziomy])

  // Pełne dane, a bez nich manifest kompaktu: lista warstw jest ta sama, panel działa od pierwszego koloru.
  const metaKompaktu = useMetaWarstw()
  const wskazniki: readonly WarstwaPanelu[] =
    dane.stan === 'gotowe' ? dane.wskazniki : (metaKompaktu ?? []).map((meta) => ({ meta }))
  const warstwyGotowe = dane.stan === 'gotowe' || metaKompaktu !== null
  const metas = wskazniki.map((w) => w.meta)
  const warstwyPanelu =
    tryb === 'biznes'
      ? wskazniki.filter((w) =>
          warstwyBiznesu(biznes).some((id) => id === w.meta.id && !w.meta.atrapa),
        )
      : wskazniki
  const wyborcze = warstwyPanelu.filter((w) => czyWarstwaWyborow(w.meta.id))
  const wybranyKomitet =
    wyborcze.find((w) => wagaUzytkownika(wagi, w.meta.id) > 0) ??
    wyborcze.find((w) => kierunki[w.meta.id]) ??
    wyborcze[0]
  const liczone = warstwyPanelu.filter((w) => w.meta.kategoria !== 'kontekst')
  const aktywne = liczone.filter(
    (w) => wagaUzytkownika(wagi, w.meta.id) > 0 && kierunekEfektywny(w.meta, kierunki) !== null,
  ).length

  // Profil, od którego liczą się suwaki. Po ręcznej zmianie (i po przeładowaniu linku) odczytujemy go z wag.
  const bazowy =
    persona !== 'wlasna'
      ? persona
      : rozpoznajProfil(
          wagi,
          PERSONY.map((p) => ({ id: p.id, wagi: ustawieniaPersony(p.id, tryb, metas).wagi })),
          metas,
          pamietana,
        )
  const profil = ustawieniaPersony(bazowy, tryb, metas)
  const nazwaProfilu = PERSONY.find((p) => p.id === bazowy)?.nazwa ?? ''
  const zmieniony = persona === 'wlasna'
  const doCofniecia = !zmieniony && cofka !== null && teSameWagi(cofka.po, wagi)

  function przesun(kategoria: KategoriaSuwaka, poziom: Poziom) {
    const s = pobierzStan()
    const nowe = { ...s.wagi, ...wagiZKategorii(profil.wagi, metas, { [kategoria]: poziom }) }
    setPoziomy({ ...poziomy, [kategoria]: poziom })
    const jakProfil = metas.every(
      (m) =>
        wagaUzytkownika(nowe, m.id) === wagaUzytkownika(profil.wagi, m.id) &&
        s.kierunki[m.id] === profil.kierunki[m.id],
    )
    // Z powrotem na profilu wraca jego nazwa i krótki link.
    if (jakProfil) wybierzPersone(bazowy)
    else ustawWagi(nowe, s.kierunki)
  }

  function zmienTryb(nowy: Tryb) {
    // Po zmianie trybu profil liczy się inaczej: ustawione suwaki przenosimy na nowe wagi.
    const ustawione: Partial<Record<KategoriaSuwaka, Poziom>> = {}
    if (zmieniony && tryb !== 'biznes')
      for (const k of KATEGORIE_SUWAKOW) {
        const p = poziomKategorii(wagi, profil.wagi, metas, k, poziomy[k])
        if (typeof p === 'number') ustawione[k] = p
      }
    ustawTryb(nowy)
    if (Object.keys(ustawione).length === 0) return
    const s = pobierzStan()
    const baza = ustawieniaPersony(bazowy, nowy, metas).wagi
    ustawWagi({ ...s.wagi, ...wagiZKategorii(baza, metas, ustawione) }, s.kierunki)
  }

  function przywrocAlboCofnij() {
    if (doCofniecia) {
      ustawWagi(cofka.przed, cofka.kierunki)
      setCofka(null)
      return
    }
    const przed = { przed: wagi, kierunki }
    wybierzPersone(bazowy)
    setPoziomy({})
    setCofka({ ...przed, po: pobierzStan().wagi })
  }

  const otwarte = szczegoly ?? tryb === 'biznes'
  const szukane = zapytanie.trim()
    ? new Set(
        grupyWarstw(
          warstwyPanelu.map((w) => w.meta),
          zapytanie,
          KATEGORIE,
        ).flatMap((g) => g.warstwy.map((m) => m.id)),
      )
    : null

  return (
    <>
      <section aria-labelledby="h-tryb" className="panel-sekcja">
        <h2 id="h-tryb" className="etykieta-sekcji">
          Czego szukasz
        </h2>
        {/* Biznes ma własny ekran „Dla biznesu” w nagłówku, więc tu tylko profile mieszkańca. */}
        <div className="panel-kafle">
          {TRYBY.filter((t) => t.id !== 'biznes').map((t) => (
            <button
              key={t.id}
              type="button"
              className="opt panel-kafel"
              aria-pressed={tryb === t.id}
              onClick={() => zmienTryb(t.id)}
            >
              <span className="panel-kafel-tytul">{t.nazwa}</span>
              <span className="panel-kafel-opis">{t.opis}</span>
            </button>
          ))}
        </div>
        <p className="panel-uwaga" aria-live="polite">
          {OPIS_TRYBU[tryb]}
        </p>
      </section>

      {tryb === 'biznes' && (
        <section aria-labelledby="h-rodzaj-biznesu" className="panel-sekcja">
          <h2 id="h-rodzaj-biznesu" className="etykieta-sekcji">
            Rodzaj działalności
          </h2>
          <div className="panel-chipy" role="group" aria-label="Rodzaj działalności">
            {BIZNESY.map((b) => (
              <button
                key={b.id}
                type="button"
                className="seg panel-chip"
                aria-pressed={biznes === b.id}
                onClick={() => ustawRodzajBiznesu(b.id)}
              >
                {b.nazwa}
              </button>
            ))}
          </div>
          <p className="panel-uwaga">
            Konkurencję przybliża odległość do najbliższego podobnego punktu. Możesz zmienić wagę
            lub kierunek każdej warstwy poniżej.
          </p>
        </section>
      )}

      {tryb === 'biznes' &&
        dane.stan === 'gotowe' &&
        warstwyBiznesu(biznes).some(
          (id) => !wskazniki.some((w) => w.meta.id === id && !w.meta.atrapa),
        ) && (
          <p className="panel-uwaga" role="status">
            Dostępne rzeczywiste warstwy biznesowe: {warstwyPanelu.length} z{' '}
            {warstwyBiznesu(biznes).length}. Brakująca warstwa nie wpływa na wynik.
          </p>
        )}

      {tryb !== 'biznes' && (
        <section aria-labelledby="h-persona" className="panel-sekcja">
          {/* Lista profili zwinięta pod nazwą bieżącego, żeby nie zajmowała panelu. */}
          <details className="panel-rozwijane">
            <summary>
              <h2 id="h-persona" className="etykieta-sekcji">
                Profil: {nazwaProfilu}
              </h2>
            </summary>
            <div className="panel-chipy">
              {PERSONY.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="seg panel-chip"
                  title={p.opis}
                  aria-pressed={persona === p.id}
                  onClick={() => {
                    setPoziomy({})
                    wybierzPersone(p.id)
                  }}
                >
                  {p.nazwa}
                </button>
              ))}
            </div>
          </details>
          <p className="panel-uwaga" aria-live="polite">
            {zmieniony ? 'Profil po Twoich zmianach.' : PERSONY.find((p) => p.id === bazowy)?.opis}
          </p>
        </section>
      )}

      {dane.stan !== 'gotowe' && <KomunikatFiltrow />}
      {!warstwyGotowe && dane.stan === 'ladowanie' && (
        <p className="panel-uwaga">Wczytuję warstwy…</p>
      )}
      {!warstwyGotowe && dane.stan === 'blad' && (
        <p className="panel-uwaga">Nie udało się wczytać warstw.</p>
      )}

      {tryb !== 'biznes' && warstwyGotowe && (
        <section aria-labelledby="h-wazne" className="panel-sekcja">
          <h2 id="h-wazne" className="etykieta-sekcji">
            Co jest dla Ciebie ważne
          </h2>
          {KATEGORIE_SUWAKOW.map((k) => (
            <Suwak
              key={k}
              id={`panel-suwak-${k}`}
              nazwa={KATEGORIE[k]}
              poziom={poziomKategorii(wagi, profil.wagi, metas, k, poziomy[k])}
              onZmien={(p) => przesun(k, p)}
            />
          ))}
          {(zmieniony || doCofniecia) && (
            <button
              type="button"
              className="seg panel-przywroc"
              data-cel="przywroc-profil"
              onClick={przywrocAlboCofnij}
            >
              {doCofniecia ? 'Cofnij' : 'Przywróć profil'}
            </button>
          )}
        </section>
      )}

      <section className="panel-sekcja">
        <button
          type="button"
          className="seg panel-dostosuj"
          data-cel="dostosuj-warstwy"
          aria-expanded={otwarte}
          onClick={() => setSzczegoly(!otwarte)}
        >
          Dostosuj szczegółowo <span aria-hidden="true">{otwarte ? '▴' : '▾'}</span>
        </button>
        {otwarte && (
          <>
            <p className="panel-uwaga">
              Waga 0–4 mówi, jak ważna jest dla Ciebie warstwa.
              {tryb !== 'biznes' && ' Warstwy kontekstu są tylko informacją.'}
            </p>
            <span className="panel-licznik" aria-live="polite">
              {aktywne} {aktywne === 1 ? 'warstwa aktywna' : 'warstw aktywnych'} z {liczone.length}
            </span>
            <input
              type="search"
              className="panel-szukaj"
              aria-label="Szukaj warstwy w ustawieniach"
              placeholder="Szukaj, np. hałas, tramwaj"
              autoComplete="off"
              value={zapytanie}
              onChange={(e) => setZapytanie(e.target.value)}
            />
            {KOLEJNOSC_KATEGORII.map((kat) => {
              const pasuje = (w: WarstwaPanelu) => !szukane || szukane.has(w.meta.id)
              const warstwy = warstwyPanelu.filter(
                (w) => w.meta.kategoria === kat && !czyWarstwaWyborow(w.meta.id) && pasuje(w),
              )
              if (kat === 'bezpieczenstwo') {
                const najwazniejsze = [
                  'powodz_10proc',
                  'straz_pozarna_odleglosc',
                  'policja_odleglosc',
                ]
                warstwy.sort((a, b) => {
                  const pozycjaA = najwazniejsze.indexOf(a.meta.id)
                  const pozycjaB = najwazniejsze.indexOf(b.meta.id)
                  return (pozycjaA < 0 ? 99 : pozycjaA) - (pozycjaB < 0 ? 99 : pozycjaB)
                })
              }
              // Wybory to jedna warstwa w „Społeczności” z wyborem komitetu, nie osobna grupa.
              const wybory =
                tryb !== 'biznes' &&
                kat === 'spolecznosc' &&
                wybranyKomitet &&
                wyborcze.some(pasuje)
                  ? { komitet: wybranyKomitet, komitety: wyborcze }
                  : undefined
              if (warstwy.length === 0 && !wybory) return null
              return (
                <GrupaWarstw
                  key={`${tryb}-${kat}`}
                  kategoria={kat}
                  warstwy={warstwy}
                  wybory={wybory}
                  wagi={wagi}
                  kierunki={kierunki}
                  poczatkowoOtwarta={tryb === 'biznes'}
                  szukanie={szukane !== null}
                  zKierunkiem={tryb === 'biznes'}
                />
              )
            })}
            {szukane?.size === 0 && (
              <p className="panel-uwaga" role="status">
                Brak warstwy o tej nazwie
              </p>
            )}
          </>
        )}
      </section>
    </>
  )
}

function Suwak({
  id,
  nazwa,
  poziom,
  onZmien,
}: {
  id: string
  nazwa: string
  poziom: Poziom | 'wlasne' | null
  onZmien: (poziom: Poziom) => void
}) {
  const opis =
    poziom === null
      ? 'Profil tego nie liczy'
      : poziom === 'wlasne'
        ? 'Własne'
        : NAZWY_POZIOMOW[poziom]
  return (
    <div className="panel-suwak">
      <label htmlFor={id}>{nazwa}</label>
      <span aria-hidden="true">{opis}</span>
      <input
        id={id}
        type="range"
        min={0}
        max={NAZWY_POZIOMOW.length - 1}
        step={1}
        data-cel="suwak-waznosci"
        disabled={poziom === null}
        aria-valuetext={opis}
        value={typeof poziom === 'number' ? poziom : POZIOM_NORMALNY}
        onChange={(e) => onZmien(Number(e.target.value) as Poziom)}
      />
    </div>
  )
}

interface GrupaProps {
  kategoria: KategoriaId
  warstwy: readonly WarstwaPanelu[]
  wagi: Readonly<Record<string, number>>
  kierunki: Readonly<Record<string, KierunekOceny>>
  poczatkowoOtwarta: boolean
  /** Podczas szukania grupy są rozwinięte. */
  szukanie: boolean
  zKierunkiem: boolean
  /** Warstwa wyborów: liczona razem z grupą (waga i suma), komitet wybierany w miejscu. */
  wybory?: {
    komitet: WarstwaPanelu
    komitety: readonly WarstwaPanelu[]
  }
}

function GrupaWarstw({
  kategoria,
  warstwy: warstwyBez,
  wybory,
  wagi,
  kierunki,
  poczatkowoOtwarta,
  szukanie,
  zKierunkiem,
}: GrupaProps) {
  const [rozwinieta, setRozwinieta] = useState(poczatkowoOtwarta)
  const otwarta = szukanie || rozwinieta
  const informacyjna = kategoria === 'kontekst'
  const warstwy = wybory ? [...warstwyBez, wybory.komitet] : warstwyBez
  const aktywne = warstwy.filter(
    (w) => wagaUzytkownika(wagi, w.meta.id) > 0 && kierunekEfektywny(w.meta, kierunki) !== null,
  ).length
  const suma = warstwy.reduce(
    (s, w) => s + (kierunekEfektywny(w.meta, kierunki) ? wagaUzytkownika(wagi, w.meta.id) : 0),
    0,
  )
  const podsumowanie = informacyjna
    ? `${warstwy.length} informacyjne · ${aktywne} w wyniku`
    : `${aktywne} z ${warstwy.length} · suma wag ${suma}`
  const idListy = `panel-grupa-${kategoria}`

  return (
    <div className="panel-grupa">
      <button
        type="button"
        className="panel-grupa-glowa"
        aria-expanded={otwarta}
        aria-controls={idListy}
        disabled={szukanie}
        onClick={() => setRozwinieta(!rozwinieta)}
      >
        <span className="panel-grupa-tytul">{KATEGORIE[kategoria]}</span>
        <span className="panel-grupa-podsumowanie">
          <span>{podsumowanie}</span>
          <span aria-hidden="true">{otwarta ? '▴' : '▾'}</span>
        </span>
      </button>
      {otwarta && (
        <ul id={idListy} className="panel-warstwy">
          {warstwyBez.map((w) => (
            <Warstwa
              key={w.meta.id}
              w={w}
              wagi={wagi}
              kierunki={kierunki}
              zKierunkiem={zKierunkiem}
            />
          ))}
          {wybory && (
            <li className="panel-wybory">
              <WybierakKomitetu
                komitety={wybory.komitety.map((w) => ({ id: w.meta.id, nazwa: w.meta.nazwa }))}
                wybranyId={wybory.komitet.meta.id}
                onChange={ustawKomitet}
              />
              <p className="panel-uwaga">
                Udział głosów ważnych w gminie adresu w wyborach do Sejmu 15 października 2023 r.,
                nie poglądy mieszkańców budynku.
              </p>
              <ul>
                <Warstwa
                  w={wybory.komitet}
                  wagi={wagi}
                  kierunki={kierunki}
                  zKierunkiem={zKierunkiem}
                />
              </ul>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

function Warstwa({
  w,
  wagi,
  kierunki,
  zKierunkiem,
}: {
  w: WarstwaPanelu
  wagi: Readonly<Record<string, number>>
  kierunki: Readonly<Record<string, KierunekOceny>>
  zKierunkiem: boolean
}) {
  const { meta } = w
  const waga = wagaUzytkownika(wagi, meta.id)
  const informacyjna = meta.kategoria === 'kontekst'
  const neutralna = meta.kierunek === 'neutralny'
  const kierunek = kierunekEfektywny(meta, kierunki)
  const zmieniony = !neutralna && kierunek !== meta.kierunek
  // Kierunek do wyboru tylko tam, gdzie to prawdziwy wybór (albo gdy link już go zmienił).
  const doWyboru =
    !informacyjna && (neutralna || zmieniony || zKierunkiem || KIERUNEK_DO_WYBORU.has(meta.id))

  return (
    <li className="panel-warstwa" title={meta.opis}>
      <div className="panel-warstwa-glowa">
        <span className="panel-warstwa-nazwa">
          {meta.nazwa}
          {meta.atrapa && <span className="atrapa panel-atrapa">dane przykładowe</span>}
        </span>
        {informacyjna ? (
          <span className="panel-info">informacja</span>
        ) : (
          <select
            className="panel-pole"
            aria-label={`Waga: ${meta.nazwa}`}
            value={waga}
            onChange={(e) => ustawWage(meta.id, Number(e.target.value))}
          >
            {OPCJE_WAGI.map((o) => (
              <option key={o.waga} value={o.waga}>
                {o.nazwa}
              </option>
            ))}
          </select>
        )}
      </div>
      {doWyboru && (
        <select
          className="panel-pole"
          aria-label={`Co jest lepsze: ${meta.nazwa}`}
          value={kierunek ?? ''}
          // Kierunek z kontraktu nie trafia do stanu – nadpisanie zostaje tylko, gdy różni się
          // od domyślnego, więc „Przywróć profil” i link w URL zostają czyste.
          onChange={(e) => {
            const k = e.target.value as KierunekOceny | ''
            ustawKierunek(meta.id, k === '' || k === meta.kierunek ? null : k)
          }}
        >
          {neutralna && <option value="">Co jest lepsze?</option>}
          {kierunkiWarstwy(meta).map((k) => (
            <option key={k} value={k}>
              {etykietaKierunku(meta, k)}
            </option>
          ))}
        </select>
      )}
      {neutralna && !kierunek && !informacyjna && waga > 0 && (
        <p className="panel-nota">Wybierz kierunek – bez niego warstwa nie liczy się do wyniku.</p>
      )}
      {zmieniony && !informacyjna && (
        <p className="panel-kierunek">Zmieniony kierunek – domyślnie {opisDomyslny(meta)}.</p>
      )}
    </li>
  )
}
