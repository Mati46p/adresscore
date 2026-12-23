// Regresja #251: hooki kafli po React Compilerze muszą zobaczyć kafel, który doszedł PO pierwszym
// renderze. Uruchom: node --test src/wynik/kafleHooki.test.ts
// Bez DOM-u: moduł przechodzi przez prawdziwy kompilator, a `react` zastępują dwie atrapy (pamięć
// kompilatora trwała między renderami, `useSyncExternalStore` = bieżąca migawka).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { it } from 'node:test'
import { gzipSync } from 'node:zlib'
import { transformSync } from '@babel/core'

const PLIK = new URL('./kafle.ts', import.meta.url)

async function modulPoKompilatorze(): Promise<typeof import('./kafle.ts')> {
  const js = stripTypeScriptTypes(readFileSync(PLIK, 'utf8'))
  const wynik = transformSync(js, {
    filename: 'kafle.js',
    configFile: false,
    babelrc: false,
    plugins: ['babel-plugin-react-compiler'],
  })?.code
  if (!wynik?.includes('react/compiler-runtime')) throw new Error('Kompilator nie objął hooków')
  const kod = wynik
    .replace(
      /import \{ c as _c \} from ["']react\/compiler-runtime["'];?/,
      'const _c = (n) => globalThis.__pamiecHooka(n);',
    )
    .replace(
      /import \{ useSyncExternalStore \} from ["']react["'];?/,
      'const useSyncExternalStore = (_s, m) => m();',
    )
    .replace(
      /from (["'])(\.[^"']+)\1/g,
      (_c, _q, s) => `from ${JSON.stringify(new URL(s, PLIK).href)}`,
    )
    .replace(/from (["'])h3-js\1/, `from ${JSON.stringify(import.meta.resolve('h3-js'))}`)
  return import(`data:text/javascript,${encodeURIComponent(kod)}`)
}

/** Jeden komponent wołający jeden hook: kolejne wywołania to kolejne rendery z tą samą pamięcią. */
function komponent<T>(hook: () => T): () => T {
  let pamiec: unknown[] | null = null
  return () => {
    Object.assign(globalThis, {
      __pamiecHooka: (n: number) => {
        pamiec ??= new Array(n).fill(Symbol.for('react.memo_cache_sentinel'))
        return pamiec
      },
    })
    return hook()
  }
}

it('hooki kafli odświeżają się, gdy kafel dojdzie po pierwszym renderze', async () => {
  const m = await modulPoKompilatorze()
  const is = [7]
  const kafel = komponent(() => m.useKafelAdresu(7))
  const adres = komponent(() => m.useAdresKompakt(7))
  const adresy = komponent(() => m.useAdresyKompakt(is))
  const kafle = komponent(() => m.useKafleZPamieci(is))
  assert.equal(kafel(), null)
  assert.equal(adres(), null)
  assert.deepEqual(adresy(), [])
  assert.deepEqual(kafle(), [null])

  const kolumny = {
    id: ['a'],
    miejscowosc: ['M'],
    ulica: ['U'],
    nr: ['1'],
    kod: [null],
    dzielnica: [null],
    gmina: ['G'],
    teryt: ['1'],
    lon: [19.9],
    lat: [50.06],
    h3: ['h1'],
    i: [7],
  }
  const plik = {
    format: 2,
    wersja: 'w',
    kafel: 'k',
    od: 0,
    n: 1,
    kolumny,
    wartosci: {},
    etykiety: {},
  }
  const wpis = { h3: 'k', od: 0, n: 1, plik: 'k.json.gz' }
  const pobierz = async () => new Uint8Array(gzipSync(JSON.stringify(plik)))
  const gotowy = await m.wczytajKafel('/b', wpis, { skale: {}, meta: {} }, { pobierz })

  assert.equal(kafel(), gotowy)
  assert.equal(adres()?.id, 'a')
  assert.equal(adresy()[0]?.id, 'a')
  assert.equal(kafle()[0], gotowy)
})
