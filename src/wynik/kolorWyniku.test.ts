import assert from 'node:assert/strict'
import { test } from 'node:test'
import { KOLOR_BRAKU, kolorWyniku as kolorSkali } from '../mapa/skala.ts'
import { kolorWyniku, kontrast } from './kolorWyniku.ts'

test('kontrast tekstu ≥ 4,5:1 dla każdego wyniku 0–100 i dla braku', () => {
  for (const v of [null, ...Array.from({ length: 101 }, (_, i) => i)]) {
    const { tlo, tekst } = kolorWyniku(v)
    assert.ok(kontrast(tlo, tekst) >= 4.5, `${v}: ${tlo} / ${tekst} = ${kontrast(tlo, tekst)}`)
  }
})

test('tło jak na mapie, dla liczby widocznej na ekranie; brak = szary', () => {
  assert.equal(kolorWyniku(62).tlo, kolorSkali(62))
  assert.equal(kolorWyniku(61.6).tlo, kolorWyniku(62).tlo)
  assert.equal(kolorWyniku(null).tlo, KOLOR_BRAKU)
})
