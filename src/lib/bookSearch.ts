import type { NewBook } from '../data/types'
import { normalize } from './text'

// Busca de livros na Open Library e no Google Books; por ISBN, também num catálogo brasileiro.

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

export function looksLikeIsbn(query: string): string | null {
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

// Chave do Google Books (opcional). Sem ela o Google limita muito as consultas.
// É uma chave de navegador: fica visível no app, por isso deve ser restrita, no Google Cloud,
// ao endereço do app e à Books API. Vem da variável de build, nunca do repositório.
const GOOGLE_BOOKS_KEY = (import.meta.env.VITE_GOOGLE_BOOKS_KEY as string | undefined)?.trim()

async function searchGoogleBooks(query: string): Promise<NewBook[]> {
  const isbn = looksLikeIsbn(query)
  const params = new URLSearchParams({
    q: isbn ? `isbn:${isbn}` : query,
    maxResults: '10',
    printType: 'books',
  })
  if (GOOGLE_BOOKS_KEY) params.set('key', GOOGLE_BOOKS_KEY)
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

interface BrasilApiBook {
  isbn?: string
  title?: string
  subtitle?: string | null
  authors?: string[] | null
  publisher?: string | null
  year?: number | null
  cover_url?: string | null
}

// Catálogo brasileiro (CBL e outros), só por ISBN: cobre edições nacionais
// que a Open Library e o Google Books não têm.
async function searchBrasilApi(isbn: string): Promise<NewBook[]> {
  const res = await fetch(`https://brasilapi.com.br/api/isbn/v1/${isbn}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  // ISBN desconhecido ou inválido para o catálogo: não é falha, só não achou.
  if (res.status >= 400 && res.status < 500) return []
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const b = (await res.json()) as BrasilApiBook
  if (!b.title) return []
  return [
    {
      title: b.title,
      subtitle: b.subtitle ?? null,
      authors: b.authors ?? [],
      isbn,
      language: 'pt',
      cover_url: b.cover_url ?? null,
      publisher: b.publisher ?? null,
      year: b.year ?? null,
      source: 'manual',
    },
  ]
}

export interface BookSearchResult {
  books: NewBook[]
  // Catálogos que não responderam; a tela avisa para a pessoa saber que a lista pode estar incompleta.
  unavailable: string[]
}

function sameBook(a: NewBook, b: NewBook): boolean {
  if (a.isbn && b.isbn) return a.isbn === b.isbn
  return normalize(a.title) === normalize(b.title) && normalize(a.authors[0] ?? '') === normalize(b.authors[0] ?? '')
}

// Consulta os catálogos ao mesmo tempo e intercala os resultados, para que as edições
// brasileiras (mais comuns no Google Books) não fiquem escondidas atrás das da Open Library.
export async function searchBooks(query: string): Promise<BookSearchResult> {
  const q = query.trim()
  if (!q) return { books: [], unavailable: [] }
  const isbn = looksLikeIsbn(q)

  const sources: { name: string; run: () => Promise<NewBook[]> }[] = [
    { name: 'Open Library', run: () => searchOpenLibrary(q) },
    { name: 'Google Books', run: () => searchGoogleBooks(q) },
  ]
  if (isbn) sources.unshift({ name: 'catálogo brasileiro', run: () => searchBrasilApi(isbn) })

  const settled = await Promise.allSettled(sources.map((s) => s.run()))
  const lists: NewBook[][] = []
  const unavailable: string[] = []
  settled.forEach((result, i) => {
    if (result.status === 'fulfilled') lists.push(result.value)
    else unavailable.push(sources[i].name)
  })

  if (lists.length === 0) throw new Error('Não foi possível consultar os catálogos de livros.')

  const books: NewBook[] = []
  const longest = Math.max(...lists.map((l) => l.length))
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      const book = list[i]
      if (book && !books.some((b) => sameBook(b, book))) books.push(book)
    }
  }
  return { books, unavailable }
}
