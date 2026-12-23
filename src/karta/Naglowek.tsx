import { type MouseEvent, useState } from 'react'
import { useMiasto } from '@/wynik/miastoDanych'
import { hrefDla, useStan } from '@/wynik/stan'
import { TRYBY_APLIKACJI, trybEkranu } from '@/wynik/trybyAplikacji'
import type { Ekran } from '@/wynik/url'
import { Logo } from './Logo'
import { przygotujEkran } from './ladowanieEkranow'
import { SerwisyWMenu } from './PasekSerwisow'
import './naglowek.css'
import './tryby.css'

// Kroki zwykłej pracy mieszkańca. „Dla miasta” i „Dla biznesu” to osobne tryby (przełącznik obok).
const KROKI: { ekran: Ekran; etykieta: string }[] = [
  { ekran: 'szukaj', etykieta: 'Mapa' },
  { ekran: 'porownanie', etykieta: 'Porównanie' },
  { ekran: 'katalog', etykieta: 'Katalog' },
  { ekran: 'metoda', etykieta: 'Metoda' },
]

/** Link „Przejdź do treści”: hash należy do routingu, więc fokus przenosimy sami, bez zmiany adresu. */
function doTresci(zdarzenie: MouseEvent<HTMLAnchorElement>) {
  zdarzenie.preventDefault()
  const tresc = document.querySelector<HTMLElement>('main')
  if (!tresc) return
  if (!tresc.hasAttribute('tabindex')) tresc.setAttribute('tabindex', '-1')
  tresc.focus()
}

export function Naglowek() {
  const stan = useStan((s) => s)
  const miasto = useMiasto()
  const aktywnyTryb = trybEkranu(stan.ekran)
  // Telefon: kroki i tryby chowają się za przyciskiem, żeby nagłówek zajmował jeden wiersz, a nie ćwierć ekranu.
  const [menuOtwarte, setMenuOtwarte] = useState(false)
  // Przejście na inny ekran albo tryb zamyka menu (stan pochodny, bez efektu).
  const kluczEkranu = `${stan.ekran}/${stan.tryb}`
  const [ekranMenu, setEkranMenu] = useState(kluczEkranu)
  if (ekranMenu !== kluczEkranu) {
    setEkranMenu(kluczEkranu)
    setMenuOtwarte(false)
  }

  const wPorownaniu = stan.porownanie.length

  return (
    <>
      <a href="#tresc" className="przeskocz" data-cel="przejdz-do-tresci" onClick={doTresci}>
        Przejdź do treści
      </a>
      <header className="naglowek" data-menu={menuOtwarte ? 'otwarte' : undefined}>
        <a href={hrefDla(stan, { ekran: 'szukaj' })} className="logo">
          <Logo />
          <span>adresscore</span>
          <span className="logo-miasto">{miasto.nazwa}</span>
        </a>
        <button
          type="button"
          className="naglowek-menu"
          aria-expanded={menuOtwarte}
          aria-controls="naglowek-nawigacja"
          aria-label="Menu"
          onClick={() => setMenuOtwarte(!menuOtwarte)}
        >
          <span className="naglowek-burger" aria-hidden="true" />
        </button>
        <div id="naglowek-nawigacja" className="naglowek-nawigacja">
          <nav aria-label="Kroki" className="kroki">
            {KROKI.map((k) => (
              <a
                key={k.ekran}
                href={hrefDla(stan, { ekran: k.ekran })}
                onMouseEnter={() => przygotujEkran(k.ekran)}
                onFocus={() => przygotujEkran(k.ekran)}
                className="krok"
                aria-current={
                  stan.ekran !== k.ekran ? undefined : k.ekran === 'metoda' ? 'page' : 'step'
                }
              >
                {k.etykieta}
                {k.ekran === 'porownanie' && wPorownaniu > 0 && (
                  <span className="krok-licznik">
                    {wPorownaniu}
                    <span className="sr-only"> w porównaniu</span>
                  </span>
                )}
              </a>
            ))}
          </nav>
          <nav aria-label="Tryb pracy" className="tryby">
            {TRYBY_APLIKACJI.map((t) => (
              <a
                key={t.id}
                href={hrefDla(stan, {
                  ekran: t.ekran,
                  ...(t.id === 'biznes' ? { tryb: 'biznes' } : {}),
                })}
                onMouseEnter={() => przygotujEkran(t.ekran)}
                onFocus={() => przygotujEkran(t.ekran)}
                className="tryb"
                aria-current={aktywnyTryb === t.id ? 'page' : undefined}
              >
                {t.etykieta}
              </a>
            ))}
          </nav>
          <SerwisyWMenu />
        </div>
      </header>
    </>
  )
}
