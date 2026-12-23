// Wejście ze strony SEO `/adres/<slug>` bez pełnych danych (#251): skrót ze sluga rozwiązuje sam słownik
// kompaktu. Osobny plik, bo `location` musi istnieć przed importem stanu (moduł czyta link przy starcie).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hashAdresu } from './slug.ts'

const SCIEZKA = `/adres/grodzka-52-krakow-${hashAdresu('id-b')}`
const lokacja = { pathname: SCIEZKA, hash: '', search: '', href: `https://adresscore.pl${SCIEZKA}` }
const zapisane: string[] = []
Object.assign(globalThis, {
  location: lokacja,
  history: {
    replaceState: (_s: unknown, _t: string, url: string) => zapisane.push(url),
    pushState: (_s: unknown, _t: string, url: string) => zapisane.push(url),
  },
  window: { addEventListener: () => {}, location: lokacja },
})

test('slug adresu rozwiązuje się na słowniku kompaktu i zostaje w pasku', async () => {
  const stan = await import('./stan.ts')
  assert.equal(stan.pobierzStan().ekran, 'okolica')
  assert.equal(stan.linkCzekaNaSlownik(), true)
  // Kompakt w innej kolejności niż adresy.json: „id-b” ma indeks 2.
  stan.podlaczSlownik(stan.resolverZId(['id-a', 'id-b', 'id-c'], [1, 2, 0]))
  assert.equal(stan.pobierzStan().ekran, 'okolica')
  assert.equal(stan.pobierzStan().wybrany, 2)
  assert.ok(zapisane.every((url) => url === SCIEZKA))
})
