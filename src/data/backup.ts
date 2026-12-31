import { getReading } from './goal'
import { store } from './index'
import { listSubjects } from './subjects'
import { listWords } from './words'

// Baixa todos os dados em um arquivo JSON: livros, com as notas, as tags e as palavras de cada um.
// As fotos não entram no arquivo; fica só o caminho de cada uma.
export async function downloadBackup(): Promise<void> {
  const books = await store.listBooks()
  // Se o glossário não puder ser lido, o backup sai mesmo assim, sem as palavras.
  const words = await listWords().catch(() => [])
  // O mesmo vale para as datas de término dos livros.
  const finished = await getReading(new Date().getFullYear())
    .then((reading) => reading.finished)
    .catch(() => new Map<string, string>())
  const subjects = await listSubjects().catch(() => new Map<string, string>())
  const data = {
    exported_at: new Date().toISOString(),
    books: await Promise.all(
      books.map(async ({ note_count: _count, last_used_at: _used, ...book }) => ({
        ...book,
        finished_on: finished.get(book.id) ?? null,
        subject: subjects.get(book.id) ?? null,
        notes: (await store.listNotes(book.id)).map(({ tags, ...note }) => ({
          ...note,
          tags: tags.map((t) => t.name),
        })),
        words: words
          .filter((w) => w.book_id === book.id)
          .map(({ book_id: _book, ...word }) => word),
      })),
    ),
  }

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `notas-de-leitura-${data.exported_at.slice(0, 10)}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
