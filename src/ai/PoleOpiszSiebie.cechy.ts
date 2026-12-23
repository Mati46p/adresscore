// Usunięcie jednej cechy z tego, co „Opisz siebie” zrozumiało: nowe zrozumienie bez ponownego pytania AI.
// Wagi liczy z niego `wagiZeZrozumienia` – od stanu sprzed opisu.
import {
  ETYKIETY_KATEGORII,
  KATEGORIE_OCENIANE,
  type KategoriaOceniana,
  NA_NIE,
  POTRZEBY,
  POZIOMY_WAZNOSCI,
  type PozycjaZrozumienia,
  type Zrozumienie,
} from './opiszSiebie.ts'

type Poziomy = Zrozumienie['kategorie']

/** Poziomy kategorii i minimalne wagi warstw, które wynikają z samych potrzeb. */
function zPotrzeb(ids: readonly string[]) {
  const kategorie: Poziomy = {}
  const wskazniki: Record<string, number> = {}
  for (const p of POTRZEBY) {
    if (!ids.includes(p.id)) continue
    for (const [k, w] of Object.entries(p.kategorie) as [KategoriaOceniana, number][])
      kategorie[k] = Math.max(kategorie[k] ?? 0, w)
    for (const [id, w] of Object.entries(p.wskazniki))
      wskazniki[id] = Math.max(wskazniki[id] ?? 0, w)
  }
  return { kategorie, wskazniki }
}

export function bezCechy(z: Zrozumienie, cecha: PozycjaZrozumienia): Zrozumienie {
  const potrzeby = z.potrzeby.filter(
    (id) =>
      cecha.rodzaj !== 'potrzeba' || POTRZEBY.find((p) => p.id === id)?.etykieta !== cecha.etykieta,
  )
  const nieChce = (z.nieChce ?? []).filter(
    (id) =>
      cecha.rodzaj !== 'na_nie' || NA_NIE.find((n) => n.id === id)?.etykieta !== cecha.etykieta,
  )
  const stare = zPotrzeb(z.potrzeby)
  const nowe = zPotrzeb(potrzeby)
  const kategorie: Poziomy = {}
  for (const k of KATEGORIE_OCENIANE) {
    if (cecha.rodzaj === 'kategoria' && cecha.etykieta === ETYKIETY_KATEGORII[k]) continue
    // Poziom równy temu z potrzeb idzie za potrzebami; inny dało AI i zostaje.
    const poziom = z.kategorie[k] === stare.kategorie[k] ? nowe.kategorie[k] : z.kategorie[k]
    if (poziom !== undefined) kategorie[k] = poziom
  }
  const zrozumialem = z.zrozumialem.flatMap((p): PozycjaZrozumienia[] => {
    if (p.rodzaj === cecha.rodzaj && p.etykieta === cecha.etykieta) return []
    if (p.rodzaj !== 'kategoria') return [p]
    const k = KATEGORIE_OCENIANE.find((x) => ETYKIETY_KATEGORII[x] === p.etykieta)
    const poziom = k === undefined ? undefined : kategorie[k]
    return poziom === undefined
      ? []
      : [{ ...p, procent: poziom * 25, opis: POZIOMY_WAZNOSCI[poziom] }]
  })
  return {
    persona: cecha.rodzaj === 'profil' ? null : z.persona,
    kategorie,
    wskazniki: nowe.wskazniki,
    potrzeby,
    zrozumialem,
    ...(nieChce.length ? { nieChce } : {}),
  }
}
