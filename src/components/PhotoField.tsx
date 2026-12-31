import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ChangeEvent, type Ref } from 'react'
import { ReactCrop, type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { getPhotoUrl } from '../data/photos'
import { cropImage, prepareImage, rotateImage } from '../lib/image'
import NotePhoto from './NotePhoto'

export interface PhotoFieldHandle {
  openCamera: () => void
}

interface Props {
  // Foto nova ou editada nesta tela (ainda não enviada).
  photo: Blob | null
  // Foto já gravada na nota, quando se está editando.
  savedPath: string | null
  onChange: (photo: Blob) => void
  onError: (message: string) => void
  ref?: Ref<PhotoFieldHandle>
}

const WHOLE: PercentCrop = { unit: '%', x: 5, y: 5, width: 90, height: 90 }

// Campo de foto da nota: tirar ou escolher, girar e cortar.
export default function PhotoField({ photo, savedPath, onChange, onError, ref }: Props) {
  const cameraInput = useRef<HTMLInputElement>(null)
  const galleryInput = useRef<HTMLInputElement>(null)
  const [crop, setCrop] = useState<PercentCrop | null>(null)
  const [busy, setBusy] = useState(false)

  useImperativeHandle(ref, () => ({ openCamera: () => cameraInput.current?.click() }))

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  async function run(work: () => Promise<Blob>, failure: string) {
    setBusy(true)
    try {
      onChange(await work())
    } catch {
      onError(failure)
    } finally {
      setBusy(false)
    }
  }

  function onChosen(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setCrop(null)
    run(() => prepareImage(file), 'Não foi possível abrir essa imagem. Tente outra foto.')
  }

  // A foto em edição; a já gravada é baixada na primeira vez que se gira ou corta.
  async function current(): Promise<Blob> {
    if (photo) return photo
    const response = await fetch(await getPhotoUrl(savedPath!))
    if (!response.ok) throw new Error('Foto indisponível.')
    return response.blob()
  }

  function rotate() {
    run(async () => rotateImage(await current()), 'Não foi possível girar a foto.')
  }

  function startCrop() {
    // O corte é marcado sobre a foto em edição: a gravada é carregada antes.
    if (photo) return setCrop(WHOLE)
    run(current, 'Não foi possível carregar a foto.').then(() => setCrop(WHOLE))
  }

  function applyCrop() {
    const region = crop!
    setCrop(null)
    if (region.width < 1 || region.height < 1) return
    run(
      async () =>
        cropImage(await current(), {
          x: region.x / 100,
          y: region.y / 100,
          width: region.width / 100,
          height: region.height / 100,
        }),
      'Não foi possível cortar a foto.',
    )
  }

  const hasPhoto = !!photo || !!savedPath
  const cropping = crop !== null && !!preview

  return (
    <div className="photo-field">
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={onChosen} />
      <input ref={galleryInput} type="file" accept="image/*" hidden onChange={onChosen} />

      {cropping && (
        <div className="cropper" role="dialog" aria-label="Cortar foto">
          <div className="cropper-stage">
            <ReactCrop
              crop={crop}
              onChange={(_pixels, percent) => setCrop(percent)}
              keepSelection
              ruleOfThirds
              className="photo-crop"
            >
              <img src={preview} alt="Foto para cortar" />
            </ReactCrop>
          </div>
          <div className="photo-actions">
            <button type="button" className="button" onClick={() => setCrop(null)}>
              Cancelar
            </button>
            <button type="button" className="button button-primary" onClick={applyCrop}>
              Aplicar corte
            </button>
          </div>
        </div>
      )}

      {preview ? (
        <img className="note-photo" src={preview} alt="Foto escolhida" />
      ) : (
        savedPath && <NotePhoto path={savedPath} />
      )}

      {hasPhoto && (
        <div className="photo-actions">
          <button type="button" className="button" onClick={rotate} disabled={busy}>
            Girar
          </button>
          <button type="button" className="button" onClick={startCrop} disabled={busy}>
            Cortar
          </button>
        </div>
      )}
      <div className="photo-actions">
        <button type="button" className="button" onClick={() => cameraInput.current?.click()} disabled={busy}>
          {hasPhoto ? 'Outra foto' : 'Tirar foto'}
        </button>
        <button type="button" className="button" onClick={() => galleryInput.current?.click()} disabled={busy}>
          Galeria
        </button>
      </div>
    </div>
  )
}
