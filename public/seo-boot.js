// HTML adresu pochodzi z funkcji Vercel. Ładujemy aktualne zasoby Vite z index.html,
// aby statyczny plik nie musiał znać nazw zasobów z hashem po każdym buildzie.
fetch('/')
  .then((odpowiedz) => {
    if (!odpowiedz.ok) throw new Error(`HTML aplikacji: ${odpowiedz.status}`)
    return odpowiedz.text()
  })
  .then((html) => {
    const dokument = new DOMParser().parseFromString(html, 'text/html')
    for (const arkusz of dokument.querySelectorAll('link[rel="stylesheet"][href]')) {
      if (!document.querySelector(`link[rel="stylesheet"][href="${arkusz.getAttribute('href')}"]`))
        document.head.append(arkusz.cloneNode(true))
    }
    const aplikacja = dokument.querySelector('script[type="module"][src]')
    if (!aplikacja) throw new Error('Brak skryptu aplikacji')
    const skrypt = document.createElement('script')
    skrypt.type = 'module'
    skrypt.src = aplikacja.getAttribute('src')
    // Aplikacja renderuje się do nowego, pustego #root, a treść HTML zostaje na ekranie do jej
    // pierwszej klatki. Zdjęcie stylu strony spod starej treści przesuwałoby całą stronę (CLS).
    const stara = document.getElementById('root')
    // Styl `#root` ze strony HTML przechodzi na starą treść jako inline, bo identyfikator dostaje nowy element.
    const { maxWidth, margin, padding } = getComputedStyle(stara)
    Object.assign(stara.style, { maxWidth, margin, padding })
    stara.removeAttribute('id')
    const nowa = document.createElement('div')
    nowa.id = 'root'
    stara.after(nowa)
    new MutationObserver((_, obserwator) => {
      obserwator.disconnect()
      stara.remove()
      // Styl strony HTML (#root max 1100px) ściskałby aplikację.
      for (const styl of document.head.querySelectorAll('style')) {
        if (styl.textContent.includes('#root{max-width')) styl.remove()
      }
    }).observe(nowa, { childList: true })
    document.body.append(skrypt)
  })
  .catch((blad) =>
    console.error('Nie udało się uruchomić aplikacji; katalog HTML nadal działa.', blad),
  )
