import type { RozbicieWarstwy } from '@/wynik/silnik'
import { opisRozdzielczosci } from './wyjasnienie'

/** Źródło, licencja, rozdzielczość i data danych warstwy. Stoi zawsze pod rozwinięciem. */
export function SzczegolyZrodla({ w }: { w: RozbicieWarstwy }) {
  const m = w.meta
  return (
    <>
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
    </>
  )
}

export function Zrodla({ w }: { w: RozbicieWarstwy }) {
  return (
    <details className="okol-zrodlo">
      <summary>Źródło danych</summary>
      <SzczegolyZrodla w={w} />
    </details>
  )
}
