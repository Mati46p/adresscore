// „Mapa pokazuje: …” – przycisk z panelem wyboru warstwy (zamiast paska stu pigułek). Panel to natywny
// popover, jak dymek w panel/skladniki/Podpowiedz: warstwa górna, Esc i klik poza zamykają, a fokus wraca
// do przycisku bez własnego kodu.
import { useId, useRef, useState } from 'react'
import { KATEGORIE, type WskaznikMeta } from '@/kontrakty'
import { grupyWarstw } from './wyszukiwarka/grupyWarstw'
import './WyborWarstwyMapy.css'

interface Props {
  /** Id wybranej warstwy albo 'wynik'. */
  wybrana: string
  /** Nazwa tego, co pokazuje mapa (także warstwy, której bieżące miasto nie ma). */
  podpis: string
  warstwy: readonly WskaznikMeta[]
  onWybierz: (id: string) => void
}

export function WyborWarstwyMapy({ wybrana, podpis, warstwy, onWybierz }: Props) {
  const id = useId()
  const idPanelu = `${id}-panel`
  const panel = useRef<HTMLDivElement>(null)
  const pole = useRef<HTMLInputElement>(null)
  const [zapytanie, setZapytanie] = useState('')
  const [otwarty, setOtwarty] = useState(false)
  const grupy = otwarty ? grupyWarstw(warstwy, zapytanie, KATEGORIE) : []
  const nazwa = wybrana === 'wynik' ? 'Wynik okolicy' : podpis

  function wybierz(warstwa: string) {
    onWybierz(warstwa)
    panel.current?.hidePopover()
  }

  const pozycja = (warstwa: string, tekst: string) => (
    <button
      key={warstwa}
      type="button"
      className="wybor-warstwy__pozycja"
      data-cel="zmien-warstwe"
      aria-pressed={wybrana === warstwa}
      onClick={() => wybierz(warstwa)}
    >
      {tekst}
    </button>
  )

  return (
    <>
      <button
        type="button"
        className="seg wybor-warstwy__przycisk"
        data-cel="rozwin-warstwy"
        popoverTarget={idPanelu}
        aria-expanded={otwarty}
      >
        <span className="wybor-warstwy__nazwa">
          Mapa pokazuje: <b>{nazwa}</b>
        </span>
        <span aria-hidden="true">▾</span>
      </button>
      <div
        ref={panel}
        id={idPanelu}
        popover="auto"
        role="dialog"
        aria-label="Co pokazuje mapa"
        className="wybor-warstwy__panel"
        onToggle={(e) => {
          const otwiera = e.newState === 'open'
          setOtwarty(otwiera)
          if (!otwiera) return setZapytanie('')
          // Na dotyku fokus w polu wysunąłby klawiaturę na pół listy.
          if (!window.matchMedia('(pointer: coarse)').matches) pole.current?.focus()
        }}
      >
        <input
          ref={pole}
          className="wybor-warstwy__pole"
          type="text"
          aria-label="Szukaj warstwy"
          placeholder="Szukaj, np. hałas, tramwaj"
          autoComplete="off"
          value={zapytanie}
          onChange={(e) => setZapytanie(e.target.value)}
        />
        <div className="wybor-warstwy__lista">
          {pozycja('wynik', 'Wynik okolicy')}
          {grupy.map((g) => (
            <fieldset key={g.kategoria} className="wybor-warstwy__grupa">
              <legend>{g.nazwa}</legend>
              {g.warstwy.map((w) => pozycja(w.id, w.nazwa))}
            </fieldset>
          ))}
          {otwarty && grupy.length === 0 && (
            <p className="wybor-warstwy__brak" role="status">
              {zapytanie ? 'Brak warstwy o tej nazwie' : 'Wczytuję warstwy…'}
            </p>
          )}
        </div>
      </div>
    </>
  )
}
