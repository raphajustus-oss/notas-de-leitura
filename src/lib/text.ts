// Comparação sem diferenciar maiúsculas e acentos (mesma regra das tags no banco).
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function cleanTagName(name: string): string {
  return name.replace(/^#+/, '').replace(/\s+/g, ' ').trim().toLowerCase()
}
