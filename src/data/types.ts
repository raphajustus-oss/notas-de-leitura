// Espelha o modelo de dados do briefing (tabelas books, notes, tags, note_tags).
// user_id fica de fora aqui: quem cuida dele é o banco (RLS) quando o Supabase entrar.

export type BookSource = 'openlibrary' | 'google' | 'manual' | 'kindle'
export type NoteType = 'quote' | 'thought' | 'photo'
export type NoteOrigin = 'manual' | 'ocr' | 'kindle'

export interface Book {
  id: string
  title: string
  subtitle: string | null
  authors: string[]
  isbn: string | null
  language: string | null
  cover_url: string | null
  publisher: string | null
  year: number | null
  source: BookSource
  created_at: string
}

export interface Note {
  id: string
  book_id: string
  type: NoteType
  content: string
  comment: string | null
  page: number | null
  location: string | null
  chapter: string | null
  photo_path: string | null
  origin: NoteOrigin
  import_hash: string | null
  created_at: string
}

export interface Tag {
  id: string
  name: string
  created_at: string
}

export interface NoteTag {
  note_id: string
  tag_id: string
  suggested_by_ai: boolean
}

export interface BookWithStats extends Book {
  note_count: number
  last_used_at: string
}

export interface NoteWithTags extends Note {
  tags: Tag[]
}

export interface TagWithCount extends Tag {
  note_count: number
}

export type NewBook = Omit<Book, 'id' | 'created_at'>

export interface NewNote {
  // Informado quando a foto já foi enviada com este id, antes de a nota existir.
  id?: string
  photo_path?: string | null
  book_id: string
  type: NoteType
  content: string
  comment?: string | null
  page?: number | null
  location?: string | null
  chapter?: string | null
  origin?: NoteOrigin
  tagNames?: string[]
}

export interface NoteChanges {
  book_id?: string
  type?: NoteType
  content?: string
  comment?: string | null
  page?: number | null
  photo_path?: string | null
  // Quando informado, passa a ser o conjunto completo de tags da nota.
  tagNames?: string[]
}
