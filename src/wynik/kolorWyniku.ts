// Kolor wyniku 0–100 poza mapą: to samo tło co heks na mapie (src/mapa/skala.ts) i czytelny na nim
// tekst. `skala.ts` importuje tylko typ z MapLibre, więc nie ciągnie mapy do lekkich chunków.
import { kolorWyniku as kolorSkali } from '../mapa/skala.ts'

/** Ciemny tekst aplikacji, biały i czerń – w tej kolejności szukamy kontrastu ≥ 4,5:1. */
const TEKSTY = ['#18202B', '#FFFFFF', '#000000'] as const

function jasnosc(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Kontrast WCAG dwóch kolorów #rrggbb, 1–21. */
export function kontrast(a: string, b: string): number {
  const [ciemny, jasny] = [jasnosc(a), jasnosc(b)].sort((x, y) => x - y) as [number, number]
  return (jasny + 0.05) / (ciemny + 0.05)
}

/**
 * Tło i tekst dla wyniku; liczba zaokrąglana jak na ekranie, więc „62” ma zawsze ten sam kolor.
 * null → szary „brak danych” z mapy.
 */
export function kolorWyniku(wynik: number | null): { tlo: string; tekst: string } {
  const tlo = kolorSkali(wynik === null ? null : Math.round(wynik))
  return { tlo, tekst: TEKSTY.find((t) => kontrast(tlo, t) >= 4.5) ?? '#000000' }
}
