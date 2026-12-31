import type {
  Book,
  BookWithStats,
  NewBook,
  NewNote,
  NoteWithTags,
  TagWithCount,
} from './types'

// Única porta de entrada das telas para os dados.
// Hoje há uma implementação local (navegador); a do Supabase entra no lugar dela
// sem que as telas mudem.
export interface DataStore {
  listBooks(): Promise<BookWithStats[]>
  getBook(id: string): Promise<Book | null>
  findBookByIsbn(isbn: string): Promise<Book | null>
  createBook(book: NewBook): Promise<Book>
  updateBook(id: string, changes: Partial<NewBook>): Promise<Book>
  deleteBook(id: string): Promise<void>

  listNotes(bookId: string): Promise<NoteWithTags[]>
  createNote(note: NewNote): Promise<NoteWithTags>
  deleteNote(id: string): Promise<void>

  listTags(): Promise<TagWithCount[]>
}
