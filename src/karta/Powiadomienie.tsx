// Jeden wspólny pasek u dołu mapy: co się właśnie stało i (gdy da się to odwrócić) „Cofnij”. Nowe
// powiadomienie zastępuje stare; znika samo po chwili, a najechanie i fokus zatrzymują odliczanie.
import { useEffect, useRef, useState } from 'react'
import './Powiadomienie.css'

const CZAS_MS = 6000

export interface TrescPowiadomienia {
  /** Nowy numer = nowe powiadomienie (ten sam tekst dwa razy też liczy czas od nowa). */
  id: number
  tekst: string
  cofnij?: () => void
}

export function Powiadomienie({
  tresc,
  onZamknij,
}: {
  tresc: TrescPowiadomienia | null
  onZamknij: () => void
}) {
  const [najechany, setNajechany] = useState(false)
  const [zFokusem, setZFokusem] = useState(false)
  const wstrzymane = najechany || zFokusem
  const id = tresc?.id
  // Nowa funkcja od rodzica przy każdym renderze nie może zaczynać odliczania od nowa.
  const zamknijRef = useRef(onZamknij)
  useEffect(() => {
    zamknijRef.current = onZamknij
  })

  useEffect(() => {
    if (id === undefined || wstrzymane) return
    const uchwyt = window.setTimeout(() => zamknijRef.current(), CZAS_MS)
    return () => window.clearTimeout(uchwyt)
  }, [id, wstrzymane])

  function zamknij() {
    // Pasek znika spod kursora i fokusu bez zdarzeń wyjścia: następny nie może startować wstrzymany.
    setNajechany(false)
    setZFokusem(false)
    onZamknij()
  }

  return (
    // Region jest stały, żeby czytnik ogłaszał zmianę treści, a nie samo pojawienie się paska.
    <div className="powiadomienie-region" role="status">
      {tresc && (
        <div
          className="powiadomienie"
          onPointerEnter={() => setNajechany(true)}
          onPointerLeave={() => setNajechany(false)}
          onFocus={() => setZFokusem(true)}
          onBlur={() => setZFokusem(false)}
        >
          <span className="powiadomienie__tekst">{tresc.tekst}</span>
          {tresc.cofnij && (
            <button
              type="button"
              className="powiadomienie__cofnij"
              data-cel="cofnij-porownanie"
              onClick={() => {
                tresc.cofnij?.()
                zamknij()
              }}
            >
              Cofnij
            </button>
          )}
        </div>
      )}
    </div>
  )
}
