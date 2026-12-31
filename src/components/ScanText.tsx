import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { ReactCrop, type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { cropImage, prepareImage } from '../lib/image'
import { readText } from '../lib/ocr'

interface Props {
  onText: (text: string) => void
  onError: (message: string) => void
}

const START: PercentCrop = { unit: '%', x: 5, y: 25, width: 90, height: 40 }

// Botão "Escanear texto": fotografa a página, a pessoa marca o trecho e o app lê o texto.
export default function ScanText({ onText, onError }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [crop, setCrop] = useState<PercentCrop>(START)
  const [progress, setProgress] = useState<number | null>(null)

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  async function onChosen(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      setCrop(START)
      setPhoto(await prepareImage(file))
    } catch {
      onError('Não foi possível abrir essa imagem. Tente outra foto.')
    }
  }

  async function read() {
    if (!photo) return
    setProgress(0)
    try {
      const region = await cropImage(photo, {
        x: crop.x / 100,
        y: crop.y / 100,
        width: crop.width / 100,
        height: crop.height / 100,
      })
      const text = await readText(region, setProgress)
      if (text) onText(text)
      else onError('Não encontrei texto nesse trecho. Tente marcar de novo ou tirar outra foto.')
      setPhoto(null)
    } catch {
      onError('Não foi possível ler o texto. Verifique a conexão e tente de novo.')
    } finally {
      setProgress(null)
    }
  }

  const reading = progress !== null

  return (
    <>
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={onChosen} />
      <button type="button" className="button scan-button" onClick={() => input.current?.click()}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        Escanear texto
      </button>

      {preview && (
        <div className="cropper" role="dialog" aria-label="Marcar o trecho">
          <p className="scanner-hint">
            {reading ? `Lendo o texto… ${Math.round(progress * 100)}%` : 'Ajuste a moldura sobre o trecho.'}
          </p>
          <div className="cropper-stage">
            <ReactCrop
              crop={crop}
              onChange={(_pixels, percent) => setCrop(percent)}
              keepSelection
              disabled={reading}
              className="photo-crop"
            >
              <img src={preview} alt="Foto da página" />
            </ReactCrop>
          </div>
          <div className="photo-actions">
            <button type="button" className="button" onClick={() => setPhoto(null)} disabled={reading}>
              Cancelar
            </button>
            <button type="button" className="button button-primary" onClick={read} disabled={reading}>
              {reading ? 'Lendo…' : 'Ler texto'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
