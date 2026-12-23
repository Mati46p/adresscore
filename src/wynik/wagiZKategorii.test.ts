// Uruchom: node --test src/wynik/wagiZKategorii.test.ts
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { KategoriaId } from '../kontrakty/index.ts'
import { PERSONY, TRYBY, ustawieniaPersony } from './persony.ts'
import { czytajHash, zapiszHash } from './url.ts'
import {
  KATEGORIE_SUWAKOW,
  type Poziom,
  poziomKategorii,
  rozpoznajProfil,
  wagaNaPoziomie,
  wagiZKategorii,
} from './wagiZKategorii.ts'

const POZIOMY: readonly Poziom[] = [0, 1, 2, 3, 4]
const ID = [...new Set(PERSONY.flatMap((p) => Object.keys(p.wagi)))]
// Kategorie z przydziału po kolei: funkcje są czyste, liczy się tylko podział na pięć grup.
const warstwy = ID.map((id, i) => ({
  id,
  kategoria: KATEGORIE_SUWAKOW[i % KATEGORIE_SUWAKOW.length] as KategoriaId,
}))
const baza = (id: (typeof PERSONY)[number]['id'], tryb: 'kupuje' | 'wynajmuje' = 'kupuje') =>
  ustawieniaPersony(id, tryb, warstwy).wagi
const wszystkie = (p: Poziom) => Object.fromEntries(KATEGORIE_SUWAKOW.map((k) => [k, p]))
const kandydaci = PERSONY.map((p) => ({ id: p.id, wagi: baza(p.id) }))

describe('wagiZKategorii', () => {
  it('„Normalnie” to dokładnie wagi profilu, dla każdego profilu i trybu', () => {
    for (const p of PERSONY)
      for (const t of TRYBY)
        if (t.id !== 'biznes')
          assert.deepEqual(
            wagiZKategorii(baza(p.id, t.id), warstwy, wszystkie(2)),
            baza(p.id, t.id),
          )
  })

  it('rośnie z poziomem, „Pomijam” zeruje, „Mniej” nie zeruje, wyłączonych nie włącza', () => {
    for (let w = 0; w <= 4; w++) {
      const ciag = POZIOMY.map((p) => wagaNaPoziomie(w, p))
      assert.deepEqual(
        ciag,
        [...ciag].sort((a, b) => a - b),
      )
      assert.equal(ciag[0], 0)
      for (const x of ciag.slice(1)) assert.equal(x > 0, w > 0)
      assert.ok(ciag.every((x) => x <= 4))
    }
  })

  it('zmienia tylko wymienioną kategorię', () => {
    const w = wagiZKategorii(baza('rodzina'), warstwy, { transport: 0 })
    assert.deepEqual(
      Object.keys(w),
      warstwy.filter((x) => x.kategoria === 'transport').map((x) => x.id),
    )
    assert.ok(Object.values(w).every((x) => x === 0))
  })

  it('tam i z powrotem dla wszystkich profili: wybrany poziom nie przeskakuje', () => {
    for (const p of PERSONY)
      for (const k of KATEGORIE_SUWAKOW)
        for (const poziom of POZIOMY) {
          const bazowe = baza(p.id)
          const wagi = { ...bazowe, ...wagiZKategorii(bazowe, warstwy, { [k]: poziom }) }
          const bez = poziomKategorii(wagi, bazowe, warstwy, k)
          if (bez === null) continue
          assert.equal(poziomKategorii(wagi, bazowe, warstwy, k, poziom), poziom)
          assert.notEqual(bez, 'wlasne')
          assert.deepEqual(
            { ...bazowe, ...wagiZKategorii(bazowe, warstwy, { [k]: bez as Poziom }) },
            wagi,
          )
        }
  })

  it('przy nasyceniu czyta poziom najbliższy „Normalnie”', () => {
    const bazowe = Object.fromEntries(ID.map((id) => [id, 4]))
    assert.equal(poziomKategorii(bazowe, bazowe, warstwy, 'transport'), 2)
    assert.equal(poziomKategorii(bazowe, bazowe, warstwy, 'transport', 4), 4)
  })

  it('wagi ustawione ręcznie to „własne”', () => {
    const bazowe = baza('rodzina')
    const pierwsza = warstwy.find((w) => w.kategoria === 'codziennosc' && (bazowe[w.id] ?? 0) > 1)
      ?.id as string
    const wagi = { ...bazowe, [pierwsza]: 0 }
    assert.equal(poziomKategorii(wagi, bazowe, warstwy, 'codziennosc'), 'wlasne')
    assert.equal(rozpoznajProfil(wagi, kandydaci, warstwy, 'rodzina'), 'rodzina')
  })

  it('rozpoznaje profil po przesuniętym suwaku, także gdy pamiętany jest inny', () => {
    for (const p of PERSONY) {
      if (p.id === 'od-zera') continue
      const wagi = { ...baza(p.id), ...wagiZKategorii(baza(p.id), warstwy, { transport: 0 }) }
      assert.equal(rozpoznajProfil(wagi, kandydaci, warstwy, 'rodzina'), p.id, p.id)
    }
  })

  it('wszystko pominięte zostaje przy pamiętanym profilu, nie przy „Od zera”', () => {
    const wagi = wagiZKategorii(baza('senior'), warstwy, wszystkie(0))
    assert.equal(rozpoznajProfil(wagi, kandydaci, warstwy, 'senior'), 'senior')
  })

  it('link ze wszystkimi warstwami miasta (ponad 100) niesie wagi przez przeładowanie', () => {
    const wagi = Object.fromEntries(Array.from({ length: 127 }, (_, i) => [`warstwa_${i}`, 3]))
    const hash = zapiszHash({
      ...czytajHash('#/'),
      persona: null,
      ustawienia: { wagi, kierunki: {} },
    })
    assert.deepEqual(czytajHash(hash).ustawienia?.wagi, wagi)
  })
})
