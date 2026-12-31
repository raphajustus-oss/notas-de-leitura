import { normalize } from './text'

export interface Piece {
  text: string
  hit: boolean
}

const OPEN = '⟦'
const CLOSE = '⟧'
const MAX_LENGTH = 320
const CONTEXT_BEFORE = 80

// Converte o trecho devolvido pela busca (termos entre ⟦ e ⟧) em pedaços com e sem destaque.
function fromMarkers(headline: string): Piece[] {
  const pieces: Piece[] = []
  for (const part of headline.split(OPEN)) {
    const end = part.indexOf(CLOSE)
    if (end === -1) {
      if (part) pieces.push({ text: part, hit: false })
    } else {
      pieces.push({ text: part.slice(0, end), hit: true })
      if (part.length > end + 1) pieces.push({ text: part.slice(end + 1), hit: false })
    }
  }
  return pieces
}

// Sem marcas do banco (busca por pedaço de palavra): destaca onde as palavras digitadas aparecem,
// sem diferenciar acentos. Remover acentos (NFD) preserva a posição das letras, então os índices
// do texto normalizado valem para o original desde que os dois tenham o mesmo tamanho.
function fromWords(content: string, query: string): Piece[] {
  const plain = content
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const words = normalize(query).split(/\s+/).filter((w) => w.length >= 2)
  if (plain.length !== content.length || words.length === 0) return [{ text: content, hit: false }]

  const marked = new Array<boolean>(content.length).fill(false)
  for (const word of words) {
    let at = plain.indexOf(word)
    while (at !== -1) {
      marked.fill(true, at, at + word.length)
      at = plain.indexOf(word, at + word.length)
    }
  }

  const pieces: Piece[] = []
  let start = 0
  for (let i = 1; i <= content.length; i++) {
    if (i === content.length || marked[i] !== marked[start]) {
      pieces.push({ text: content.slice(start, i), hit: marked[start] })
      start = i
    }
  }
  return pieces
}

// Notas longas: mostra a região do primeiro termo encontrado, com reticências nas pontas.
function trim(pieces: Piece[]): Piece[] {
  const total = pieces.reduce((sum, p) => sum + p.text.length, 0)
  if (total <= MAX_LENGTH) return pieces

  let firstHit = 0
  let seen = 0
  for (const piece of pieces) {
    if (piece.hit) {
      firstHit = seen
      break
    }
    seen += piece.text.length
  }
  const from = Math.max(0, firstHit - CONTEXT_BEFORE)
  const to = Math.min(total, from + MAX_LENGTH)

  const out: Piece[] = []
  if (from > 0) out.push({ text: '… ', hit: false })
  let position = 0
  for (const piece of pieces) {
    const a = Math.max(from, position)
    const b = Math.min(to, position + piece.text.length)
    if (a < b) out.push({ text: piece.text.slice(a - position, b - position), hit: piece.hit })
    position += piece.text.length
  }
  if (to < total) out.push({ text: ' …', hit: false })
  return out
}

export function highlight(headline: string, content: string, query: string): Piece[] {
  const pieces = headline.includes(OPEN) ? fromMarkers(headline) : fromWords(content, query)
  return trim(pieces)
}
