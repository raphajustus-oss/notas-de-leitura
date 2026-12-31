// Leitura de texto de uma foto, feita no próprio aparelho (Tesseract), sem enviar a imagem a ninguém.
// A biblioteca e os dados de idioma (alguns MB) só são baixados no primeiro uso.

// Junta as linhas da página em texto corrido: desfaz a hifenização de fim de linha
// e mantém a separação entre parágrafos.
export function tidy(raw: string): string {
  return raw
    .replace(/\r/g, '')
    // Palavra partida no fim da linha, mesmo quando a leitura põe uma linha em branco no meio.
    .replace(/(\p{L})-\n\s*(\p{Ll})/gu, '$1$2')
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        .replace(/\s*\n\s*/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
    .join('\n\n')
}

export async function readText(image: Blob, onProgress?: (fraction: number) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker(['por', 'eng'], 1, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr',
    langPath: '/ocr',
    logger: (m) => {
      if (m.status === 'recognizing text') onProgress?.(m.progress)
    },
  })
  try {
    const { data } = await worker.recognize(image)
    return tidy(data.text)
  } finally {
    await worker.terminate()
  }
}
