// Deixa o app abrir sem conexão: guarda a página e os arquivos do app depois da primeira visita.
// Os dados (livros e notas) não passam por aqui; quem cuida deles é o próprio app.

const CACHE = 'notas-de-leitura-v1'

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const response = await fetch('/', { cache: 'no-store' })
      const html = await response.clone().text()
      await cache.put('/', response)
      // Os arquivos que a página carrega (nomes com hash, em /assets/).
      const assets = [...new Set(html.match(/\/assets\/[^"' )]+/g) ?? [])]
      await Promise.allSettled(assets.map((url) => cache.add(url)))
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Páginas: a versão da rede quando há conexão; sem ela, a última guardada.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE)
        try {
          const response = await fetch(request)
          if (response.ok) cache.put('/', response.clone())
          return response
        } catch {
          return (await cache.match('/')) ?? Response.error()
        }
      })(),
    )
    return
  }

  // Arquivos do app e ícones: o nome muda a cada versão, então o guardado vale para sempre.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/icon.svg') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE)
        const cached = await cache.match(request)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok) cache.put(request, response.clone())
        return response
      })(),
    )
  }
})
