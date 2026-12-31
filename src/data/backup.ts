import { store } from './index'

// Baixa todos os dados em um arquivo JSON: livros, com as notas e as tags de cada um.
// As fotos não entram no arquivo; fica só o caminho de cada uma.
export async function downloadBackup(): Promise<void> {
  const books = await store.listBooks()
  const data = {
    exported_at: new Date().toISOString(),
    books: await Promise.all(
      books.map(async ({ note_count: _count, last_used_at: _used, ...book }) => ({
        ...book,
        notes: (await store.listNotes(book.id)).map(({ tags, ...note }) => ({
          ...note,
          tags: tags.map((t) => t.name),
        })),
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
