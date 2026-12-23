import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WskaznikMeta } from '../../kontrakty/index.ts'
import { PERSONY } from '../../wynik/persony.ts'
import type { RozbicieWarstwy } from '../../wynik/silnik.ts'
import { opisWartosci, zdanieCzynnika } from './wyjasnienie.ts'
import { nazwaDlaMieszkanca, odleglosc, odmiana, ZDANIA_WARSTW } from './zdaniaWarstw.ts'

function w(
  id: string,
  wartosc: number | null,
  jednostka = 'm',
  etykieta: string | null = null,
  nazwa = id,
) {
  const meta = { id, nazwa, jednostka } as WskaznikMeta
  return { id, meta, wartosc, etykieta } as RozbicieWarstwy
}

const zdanie = (id: string, v: number | null, etykieta: string | null = null) =>
  zdanieCzynnika(w(id, v, 'm', etykieta))

test('każda warstwa z niezerową wagą w którymkolwiek profilu ma zdanie', () => {
  const ids = new Set(
    PERSONY.flatMap((p) => Object.entries(p.wagi).flatMap(([id, waga]) => (waga ? [id] : []))),
  )
  assert.deepEqual(
    [...ids].filter((id) => !ZDANIA_WARSTW[id]),
    [],
  )
})

test('wartości 0, 1 i duże mieszczą się w krótkim zdaniu', () => {
  for (const [id, f] of Object.entries(ZDANIA_WARSTW)) {
    for (const v of [0, 0.25, 1, 2, 5, 22, 999, 12345]) {
      const z = f(v, null)
      if (z === null) continue
      assert.ok(z.length <= 60, `${id}(${v}): ${z}`)
      assert.ok(!/heks|LDWN|WorldCover|—| %|NaN|undefined/.test(z), `${id}(${v}): ${z}`)
    }
  }
})

test('brak danych nigdy nie daje zdania o okolicy', () => {
  for (const id of Object.keys(ZDANIA_WARSTW)) {
    assert.equal(zdanie(id, null), `Brak danych: ${id}`)
    assert.equal(zdanie(id, Number.NaN), `Brak danych: ${id}`)
  }
})

test('kierunek ryzyk: 0 i 1 czytają się jako fakt', () => {
  assert.equal(zdanie('powodz_10proc', 0), 'Poza strefą powodzi raz na 10 lat')
  assert.equal(zdanie('powodz_10proc', 0.25), 'Strefa powodzi raz na 10 lat: woda do 0,5 m')
  assert.equal(zdanie('powodz_10proc', 1.25), 'Strefa powodzi raz na 10 lat: woda 0,5–2 m')
  assert.equal(zdanie('teren_osuwiskowy', 0), 'Poza terenami osuwiskowymi z bazy SOPO')
  assert.equal(zdanie('teren_osuwiskowy', 1), 'Na osuwisku lub terenie zagrożonym')
  assert.equal(zdanie('osuwisko_odleglosc', 0), 'Adres leży na osuwisku')
  assert.equal(zdanie('spp_podstrefa', 1), 'W strefie płatnego parkowania')
  assert.equal(zdanie('uzbrojenie_gaz_50m', 0), 'Ewidencja nie pokazuje gazu do 50 m')
  assert.equal(zdanie('osiadanie_mm_rok', -3), 'Teren osiada 3 mm na rok')
})

test('metry i kilometry: granica 999/1000', () => {
  assert.equal(odleglosc(54.8), '55 m')
  assert.equal(odleglosc(999.4), '999 m')
  assert.equal(odleglosc(999.6), '1,0 km')
  assert.equal(odleglosc(1000), '1,0 km')
  assert.equal(zdanie('sklep_odleglosc', 1240), 'Sklep spożywczy 1,2 km stąd')
})

test('odmiana przez liczby', () => {
  const f = ['przystanek', 'przystanki', 'przystanków'] as const
  assert.deepEqual(
    [1, 2, 5, 12, 22, 25].map((n) => odmiana(n, f)),
    ['przystanek', 'przystanki', 'przystanków', 'przystanków', 'przystanki', 'przystanków'],
  )
  assert.equal(zdanie('lawki_300m', 1), '1 ławka do 300 m')
  assert.equal(zdanie('lawki_300m', 3), '3 ławki do 300 m')
  assert.equal(zdanie('lawki_300m', 14), '14 ławek do 300 m')
  assert.equal(zdanie('kursy_szczyt_h', 2.5), '2,5 kursu na godzinę rano')
})

test('hałas: pasmo i rodzaj z etykiety, bez skrótu', () => {
  assert.equal(
    zdanie('halas_ldwn', 62.5, '60–64,9 dB LDWN (pasmo mapy); hałas drogowy; 4 m nad terenem'),
    'Hałas drogowy 60–64,9 dB',
  )
  assert.equal(
    zdanie('halas_ldwn', 50, 'poniżej 55 dB LDWN (poza pasmami mapy); 4 m nad terenem'),
    'Hałas poniżej 55 dB',
  )
  assert.equal(zdanie('halas_ldwn', 57.5), 'Hałas ok. 58 dB')
})

test('warstwa spoza słownika: „Nazwa: wartość” bez skrótów', () => {
  assert.equal(zdanieCzynnika(w('nowa', 2, '%', null, 'Coś')), 'Coś: 2%')
  assert.equal(nazwaDlaMieszkanca('Zieleń w 100 m (ESA WorldCover)'), 'Zieleń w 100 m')
})

test('opisWartosci: 0/1 słowami, zaokrąglenia, etykiety zostają', () => {
  assert.equal(opisWartosci(w('spp_podstrefa', 0, '0/1')), 'Nie')
  assert.equal(opisWartosci(w('spp_podstrefa', 1, '0/1', 'B3')), 'Tak – B3')
  assert.equal(opisWartosci(w('uzbrojenie_gaz_50m', 1, 'tak/nie')), 'Tak')
  assert.equal(opisWartosci(w('x', 54.8)), '55 m')
  assert.equal(opisWartosci(w('powodz_10proc', 0.25)), '0,3 m')
  assert.equal(opisWartosci(w('x', 2, '%')), '2%')
  assert.equal(
    opisWartosci(w('halas_ldwn', 57.5, 'dB', '55–59,9 dB LDWN (pasmo mapy)')),
    '57,5 dB – 55–59,9 dB (pasmo mapy)',
  )
})
