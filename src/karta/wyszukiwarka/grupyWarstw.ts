// Lista warstw mapy w grupach kategorii z szukaniem po nazwie, także bez polskich znaków.
// Czysta logika (testy na gołym `node --test`).
import type { KATEGORIE, KategoriaId, WskaznikMeta } from '../../kontrakty/index.ts'
import { normalizuj } from './indeks.ts'

export interface GrupaWarstw {
  kategoria: KategoriaId
  nazwa: string
  warstwy: WskaznikMeta[]
}

/**
 * Grupy w kolejności kategorii z kontraktu, puste odpadają. Każde słowo zapytania musi wystąpić w nazwie
 * warstwy albo kategorii („halas”, „transport tram”).
 */
export function grupyWarstw(
  warstwy: readonly WskaznikMeta[],
  zapytanie: string,
  // Nazwy przychodzą od wołającego: `kontrakty/index.ts` nie ładuje się w gołym Node (import.meta.env).
  kategorie: Readonly<typeof KATEGORIE>,
): GrupaWarstw[] {
  const slowa = normalizuj(zapytanie).split(' ').filter(Boolean)
  return (Object.keys(kategorie) as KategoriaId[]).flatMap((kategoria) => {
    const nazwa = kategorie[kategoria]
    const trafione = warstwy.filter((w) => {
      if (w.kategoria !== kategoria) return false
      const tekst = normalizuj(`${w.nazwa} ${nazwa}`)
      return slowa.every((s) => tekst.includes(s))
    })
    return trafione.length > 0 ? [{ kategoria, nazwa, warstwy: trafione }] : []
  })
}
