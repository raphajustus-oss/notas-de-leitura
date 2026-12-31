// Copia para public/ocr os arquivos que a leitura de texto (Tesseract) baixa no aparelho:
// o programa de leitura e os dados de português e inglês. Vêm dos pacotes instalados,
// então não ficam no repositório nem dependem de servidores de terceiros.
import { cp, mkdir } from 'node:fs/promises'

const out = 'public/ocr'
await mkdir(out, { recursive: true })

const files = {
  'node_modules/tesseract.js/dist/worker.min.js': 'worker.min.js',
  'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js': 'tesseract-core-lstm.wasm.js',
  'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js': 'tesseract-core-simd-lstm.wasm.js',
  'node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js':
    'tesseract-core-relaxedsimd-lstm.wasm.js',
  'node_modules/@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz': 'por.traineddata.gz',
  'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz': 'eng.traineddata.gz',
}

for (const [from, to] of Object.entries(files)) await cp(from, `${out}/${to}`)
