// Uruchom: node --test src/ai/PoleOpiszSiebie.cechy.test.ts
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { nicNieZrozumiano, opiszSiebie, type Zrozumienie } from './opiszSiebie.ts'
import { bezCechy } from './PoleOpiszSiebie.cechy.ts'

const brakSieci = async () => {
  throw new Error('bez sieci')
}
const zrozum = async (tekst: string): Promise<Zrozumienie> =>
  (await opiszSiebie(tekst, { fetch: brakSieci as unknown as typeof fetch })).wynik

describe('bezCechy', () => {
  it('usunięta potrzeba zabiera swoje warstwy i poziomy, reszta zostaje', async () => {
    const z = await zrozum('Mam dzieci i psa')
    const pies = z.zrozumialem.find((p) => p.rodzaj === 'potrzeba' && p.etykieta === 'pies')
    assert.ok(pies)
    const bez = bezCechy(z, pies)
    assert.deepEqual(bez.potrzeby, ['dzieci'])
    assert.equal(bez.wskazniki.wybieg_psy_odleglosc, undefined)
    assert.equal(bez.wskazniki.przedszkole_odleglosc, 4)
    assert.ok(!bez.zrozumialem.includes(pies))
    assert.deepEqual(bez.kategorie, (await zrozum('Mam dzieci')).kategorie)
  })

  it('po usunięciu wszystkich cech nie zostaje nic', async () => {
    let z = await zrozum('Mam dzieci i psa')
    while (z.zrozumialem[0]) z = bezCechy(z, z.zrozumialem[0])
    assert.ok(nicNieZrozumiano(z))
  })
})
