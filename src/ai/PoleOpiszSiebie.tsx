// „Opisz siebie” (#16): pole tekstowe → JEV albo reguły → wagi w stanie aplikacji → mapa
// przelicza się sama (useWyniki czyta wagi ze stanu). Komponent nie zna mapy.
import { type FormEvent, type KeyboardEvent, useId, useRef, useState } from 'react'
import { useDane } from '@/wynik/dane'
import { pobierzStan, useStan, ustawWagi, wybierzPersone } from '@/wynik/stan'
import { useMetaWarstw } from '@/wynik/startKompakt'
import { teSameWagi } from '@/wynik/wagiZKategorii'
import type { WynikZZapasem } from './jev'
import {
  nicNieZrozumiano,
  opiszSiebie,
  type PozycjaZrozumienia,
  wagiZeZrozumienia,
  type Zrozumienie,
} from './opiszSiebie'
import { bezCechy } from './PoleOpiszSiebie.cechy'
import { poza } from './wagiInnychMiast'
import './opiszSiebie.css'

function tekstPozycji(p: PozycjaZrozumienia): string {
  if (p.rodzaj === 'kategoria') return `${p.etykieta} – ${(p.opis ?? '').toLowerCase()}`
  const nazwa =
    p.rodzaj === 'profil'
      ? `profil: ${p.etykieta}`
      : p.rodzaj === 'na_nie'
        ? `nie chcę: ${p.etykieta}`
        : p.etykieta
  return p.procent === null ? nazwa : `${nazwa} ${p.procent}%`
}

function opisZrodla(w: WynikZZapasem<Zrozumienie>): string {
  if (w.zrodlo === 'jev')
    return 'Źródło: JEV – wybór z zamkniętej listy, procent to pewność modelu.'
  if (w.powod === 'limit') return 'Źródło: reguły słów kluczowych (bez AI) – JEV chwilowo odmówił.'
  if (w.powod === 'nieczytelne')
    return 'Źródło: reguły słów kluczowych (bez AI) – JEV nie był dość pewny.'
  return 'Źródło: reguły słów kluczowych (bez AI).'
}

/** Ustawienia sprzed opisu (od nich liczą się cechy) i wagi, które z opisu wyszły. */
interface Zastosowanie {
  przed: Pick<ReturnType<typeof pobierzStan>, 'persona' | 'wagi' | 'kierunki'>
  po: Readonly<Record<string, number>>
}

export function PoleOpiszSiebie() {
  const dane = useDane()
  // Wagi z opisu liczy się na samych meta warstw: wystarcza manifest kompaktu, pełne dane nie są potrzebne.
  const metaKompaktu = useMetaWarstw()
  const tryb = useStan((s) => s.tryb)
  const wagi = useStan((s) => s.wagi)
  const [zastosowanie, setZastosowanie] = useState<Zastosowanie | null>(null)
  const glowa = useRef<HTMLParagraphElement>(null)
  const [tekst, setTekst] = useState('')
  const [trwa, setTrwa] = useState(false)
  const [wynik, setWynik] = useState<WynikZZapasem<Zrozumienie> | null>(null)
  // Starsza odpowiedź, która przyszła po nowszej, nie może nadpisać wag.
  const numer = useRef(0)
  const idPola = useId()
  const idNaglowka = useId()

  if (tryb === 'biznes') return null
  const meta = dane.stan === 'gotowe' ? dane.wskazniki.map((x) => x.meta) : metaKompaktu
  const gotowe = meta !== null

  async function przelicz(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!meta || !tekst.trim()) return
    const nr = ++numer.current
    setTrwa(true)
    const w = await opiszSiebie(tekst)
    if (nr !== numer.current) return
    setTrwa(false)
    setWynik(w)
    const s = pobierzStan()
    if (nicNieZrozumiano(w.wynik) || s.tryb === 'biznes') return setZastosowanie(null)
    zastosuj(w.wynik, { persona: s.persona, wagi: s.wagi, kierunki: s.kierunki })
  }

  function zastosuj(z: Zrozumienie, przed: Zastosowanie['przed']) {
    const s = pobierzStan()
    if (!meta || s.tryb === 'biznes') return
    if (nicNieZrozumiano(z)) {
      // Usunięta ostatnia cecha: wraca to, co było przed opisem.
      if (przed.persona === 'wlasna') ustawWagi(przed.wagi, przed.kierunki)
      else wybierzPersone(przed.persona)
    } else {
      const nowe = wagiZeZrozumienia(z, s.tryb, meta, przed)
      if (nowe.persona === 'wlasna') {
        // Opis zamienia się w wagi tylko dla warstw bieżącego miasta, a profil jest wspólny dla wszystkich
        // miast na mapie (D9): wagi warstw, które ma tylko inne miasto, zostają (wagiInnychMiast.ts).
        const idMiasta = new Set(meta.map((x) => x.id))
        ustawWagi(
          { ...poza(przed.wagi, idMiasta), ...nowe.wagi },
          { ...poza(przed.kierunki, idMiasta), ...nowe.kierunki },
        )
      } else wybierzPersone(nowe.persona)
    }
    setZastosowanie({ przed, po: pobierzStan().wagi })
  }

  function usunCeche(p: PozycjaZrozumienia) {
    if (!wynik || !zastosowanie) return
    const bez = bezCechy(wynik.wynik, p)
    setWynik({ ...wynik, wynik: bez })
    zastosuj(bez, zastosowanie.przed)
    // Przycisk × znika razem z cechą: fokus wraca na początek listy.
    glowa.current?.focus()
  }

  function enterWysyla(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      e.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <section aria-labelledby={idNaglowka} className="opisz">
      <h2 id={idNaglowka} className="etykieta-sekcji">
        Opisz siebie
      </h2>
      <form className="opisz-forma" onSubmit={przelicz}>
        <label htmlFor={idPola} className="opisz-podpowiedz">
          Napisz jednym zdaniem, czego szukasz – ustawię wagi i przeliczę mapę.
        </label>
        <textarea
          id={idPola}
          className="opisz-pole"
          rows={2}
          maxLength={500}
          value={tekst}
          placeholder="np. Mam dwoje dzieci i psa, nie mam samochodu, pracuję w centrum"
          onChange={(e) => setTekst(e.target.value)}
          onKeyDown={enterWysyla}
        />
        <button
          type="submit"
          className="przycisk-glowny opisz-przycisk"
          disabled={trwa || !gotowe || !tekst.trim()}
        >
          {trwa ? 'Czytam…' : gotowe ? 'Przelicz mapę' : 'Wczytuję warstwy…'}
        </button>
      </form>

      <div role="status" aria-live="polite" className="opisz-wynik">
        {wynik &&
          (nicNieZrozumiano(wynik.wynik) && !zastosowanie ? (
            <p className="opisz-uwaga">
              Nie rozpoznałem nic konkretnego – wagi bez zmian. Spróbuj np. „dzieci”, „pies”,
              „cisza”, „bez samochodu”, „emeryt”, „praca w centrum”.
            </p>
          ) : (
            <>
              <p className="opisz-glowa" ref={glowa} tabIndex={-1}>
                {wynik.wynik.zrozumialem.length
                  ? 'Zrozumiałem:'
                  : 'Usunięto wszystkie cechy – wagi wróciły do stanu sprzed opisu.'}
              </p>
              <ul className="opisz-chipy">
                {wynik.wynik.zrozumialem.map((p) => (
                  <li key={`${p.rodzaj}-${p.etykieta}`} className={`opisz-chip opisz-${p.rodzaj}`}>
                    <span>{tekstPozycji(p)}</span>
                    {zastosowanie && teSameWagi(zastosowanie.po, wagi) && (
                      <button
                        type="button"
                        className="opisz-usun"
                        data-cel="usun-ceche"
                        aria-label={`Usuń cechę: ${tekstPozycji(p)}`}
                        onClick={() => usunCeche(p)}
                      >
                        ×
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {zastosowanie && !teSameWagi(zastosowanie.po, wagi) && (
                <p className="opisz-uwaga">
                  Ustawienia zmieniły się od opisu. Aby usuwać cechy, przelicz opis jeszcze raz.
                </p>
              )}
            </>
          ))}
        {wynik && <p className="opisz-zrodlo">{opisZrodla(wynik)}</p>}
      </div>
    </section>
  )
}
