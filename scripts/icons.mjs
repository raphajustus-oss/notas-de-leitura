// Gera os ícones PNG do app a partir de public/icon.svg, antes de cada build.
// Os PNG não ficam no repositório: a fonte é só o SVG.
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const sizes = { 'icon-192.png': 192, 'icon-512.png': 512, 'apple-touch-icon.png': 180 }

await mkdir('public/icons', { recursive: true })
for (const [name, size] of Object.entries(sizes)) {
  await sharp('public/icon.svg', { density: 300 }).resize(size, size).png().toFile(`public/icons/${name}`)
}
