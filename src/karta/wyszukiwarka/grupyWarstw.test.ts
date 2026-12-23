import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { KategoriaId, WskaznikMeta } from '../../kontrakty/index.ts'
import { grupyWarstw } from './grupyWarstw.ts'

const warstwa = (id: string, nazwa: string, kategoria: KategoriaId) =>
  ({ id, nazwa, kategoria }) as WskaznikMeta

const KATEGORIE = {
  codziennosc: 'Codzienność pieszo',
  transport: 'Transport',
  spokoj: 'Spokój i zdrowie',
  spolecznosc: 'Społeczność i koszty',
  przyszlosc: 'Przyszłość okolicy',
  bezpieczenstwo: 'Bezpieczeństwo i ryzyko',
  kontekst: 'Kontekst',
} as const

const WARSTWY = [
  warstwa('halas', 'Hałas drogowy', 'spokoj'),
  warstwa('tram', 'Przystanek tramwajowy', 'transport'),
  warstwa('sklep', 'Sklepy w pobliżu', 'codziennosc'),
]

const idGrup = (zapytanie: string) =>
  grupyWarstw(WARSTWY, zapytanie, KATEGORIE).flatMap((g) => g.warstwy.map((w) => w.id))

describe('grupyWarstw', () => {
  it('bez zapytania: wszystkie, w kolejności kategorii kontraktu', () => {
    assert.deepEqual(idGrup(''), ['sklep', 'tram', 'halas'])
  })
  it('szuka bez polskich znaków i po nazwie kategorii', () => {
    assert.deepEqual(idGrup('halas'), ['halas'])
    assert.deepEqual(idGrup('poblizu'), ['sklep'])
    assert.deepEqual(idGrup('transport przyst'), ['tram'])
  })
  it('nic nie pasuje: pusta lista, bez pustych grup', () => {
    assert.deepEqual(grupyWarstw(WARSTWY, 'xyz', KATEGORIE), [])
  })
})
