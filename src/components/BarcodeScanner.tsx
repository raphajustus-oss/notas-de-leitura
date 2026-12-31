import { useEffect, useRef, useState } from 'react'

interface Props {
  onDetected: (isbn: string) => void
  onClose: () => void
}

const isIsbn13 = (code: string) => /^97[89]\d{10}$/.test(code)

// Lê o código de barras do livro (ISBN) pela câmera traseira.
// Usa uma biblioteca JavaScript porque a leitura nativa não existe no Safari do iPhone;
// ela só é baixada quando esta tela abre.
export default function BarcodeScanner({ onDetected, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stopped = false
    let stop: (() => void) | undefined

    async function start() {
      try {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
          import('@zxing/browser'),
          import('@zxing/library'),
        ])
        const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13]]])
        const reader = new BrowserMultiFormatReader(hints)
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          video.current!,
          (result) => {
            const code = result?.getText()
            if (code && isIsbn13(code) && !stopped) {
              stopped = true
              controls.stop()
              onDetected(code)
            }
          },
        )
        stop = () => controls.stop()
        if (stopped) stop()
      } catch (err) {
        const denied = err instanceof DOMException && err.name === 'NotAllowedError'
        setError(
          denied
            ? 'Permita o uso da câmera para ler o código de barras.'
            : 'Não foi possível abrir a câmera. Digite o ISBN na busca.',
        )
      }
    }
    start()

    return () => {
      stopped = true
      stop?.()
    }
    // onDetected muda a cada renderização do pai; a câmera só deve abrir uma vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="scanner" role="dialog" aria-label="Ler código de barras">
      <video ref={video} playsInline muted />
      <p className="scanner-hint">{error ?? 'Aponte para o código de barras na contracapa.'}</p>
      <button type="button" className="button" onClick={onClose}>
        Fechar
      </button>
    </div>
  )
}
