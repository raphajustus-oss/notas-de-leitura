import type { NewBook } from '../data/types'

// Busca de livros: Open Library primeiro; Google Books como reserva
// (a Open Library nem sempre tem edições brasileiras).

const MIN_RESULTS = 3
const TIMEOUT_MS = 8000

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

const OL_LANG: Record<string, string> = { por: 'pt', eng: 'en', spa: 'es', fre: 'fr' }

interface OlDoc {
  title?: string
  subtitle?: string
  author_name?: string[]
  cover_i?: number
  isbn?: string[]
  language?: string[]
  publisher?: string[]
  first_publish_year?: number
}

function looksLikeIsbn(query: string): string | null {
  const digits = query.replace(/[-\s]/g, '')
  return /^(\d{13}|\d{9}[\dXx])$/.test(digits) ? digits.toUpperCase() : null
}

async function searchOpenLibrary(query: string): Promise<NewBook[]> {
  const isbn = looksLikeIsbn(query)
  const params = new URLSearchParams({
    q: isbn ? `isbn:${isbn}` : query,
    limit: '10',
    fields: 'title,subtitle,author_name,cover_i,isbn,language,publisher,first_publish_year',
  })
  const data = (await getJson(`https://openlibrary.org/search.json?${params}`)) as { docs?: OlDoc[] }
  return (data.docs ?? [])
    .filter((d) => d.title)
    .map((d) => {
      const langs = d.language ?? []
      // Uma obra pode ter edições em vários idiomas; só assume o idioma quando há um só.
      const language = langs.length === 1 ? (OL_LANG[langs[0]] ?? null) : null
      return {
        title: d.title!,
        subtitle: d.subtitle ?? null,
        authors: d.author_name ?? [],
        isbn: isbn ?? d.isbn?.find((i) => i.length === 13) ?? d.isbn?.[0] ?? null,
        language,
        cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
        publisher: d.publisher?.[0] ?? null,
        year: d.first_publish_year ?? null,
        source: 'openlibrary' as const,
      }
    })
}

interface GbItem {
  volumeInfo?: {
    title?: string
    subtitle?: string
    authors?: string[]
    publisher?: string
    publishedDate?: string
    language?: string
    industryIdentifiers?: { type: string; identifier: string }[]
    imageLinks?: { thumbnail?: string; smallThumbnail?: string }
  }
}

async function searchGoogleBooks(query: string): Promise<NewBook[]> {
  const isbn = looksLikeIsbn(query)
  const params = new URLSearchParams({
    q: isbn ? `isbn:${isbn}` : query,
    maxResults: '10',
    printType: 'books',
  })
  const data = (await getJson(`https://www.googleapis.com/books/v1/volumes?${params}`)) as {
    items?: GbItem[]
  }
  return (data.items ?? [])
    .map((item) => item.volumeInfo)
    .filter((v): v is NonNullable<GbItem['volumeInfo']> => !!v?.title)
    .map((v) => {
      const ids = v.industryIdentifiers ?? []
      const cover = v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail ?? null
      const year = v.publishedDate ? parseInt(v.publishedDate.slice(0, 4), 10) : NaN
      return {
        title: v.title!,
        subtitle: v.subtitle ?? null,
        authors: v.authors ?? [],
        isbn:
          ids.find((i) => i.type === 'ISBN_13')?.identifier ??
          ids.find((i) => i.type === 'ISBN_10')?.identifier ??
          null,
        language: v.language?.slice(0, 2) ?? null,
        cover_url: cover ? cover.replace(/^http:/, 'https:') : null,
        publisher: v.publisher ?? null,
        year: Number.isNaN(year) ? null : year,
        source: 'google' as const,
      }
    })
}

export async function searchBooks(query: string): Promise<NewBook[]> {
  const q = query.trim()
  if (!q) return []

  let results: NewBook[] = []
  let failures = 0
  try {
    results = await searchOpenLibrary(q)
  } catch {
    failures++
  }

  if (results.length < MIN_RESULTS) {
    try {
      const extra = await searchGoogleBooks(q)
      const seen = new Set(results.map((r) => r.isbn).filter(Boolean))
      results = [...results, ...extra.filter((e) => !e.isbn || !seen.has(e.isbn))]
    } catch {
      failures++
    }
  }

  if (failures === 2) throw new Error('Não foi possível consultar os catálogos de livros.')
  return results
}
