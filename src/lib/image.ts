// Tratamento da foto no próprio aparelho, antes do envio.
// A foto é editada (girar, cortar) em tamanho grande e só é reduzida na hora de salvar,
// para o trecho cortado manter a melhor definição possível.

const EDIT_SIDE = 3000
const SAVE_SIDE = 1600

// Região da imagem em frações de 0 a 1.
export interface Region {
  x: number
  y: number
  width: number
  height: number
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Não foi possível processar a imagem.'))),
      'image/jpeg',
      quality,
    )
  })
}

async function redraw(
  file: Blob,
  quality: number,
  plan: (width: number, height: number) => {
    width: number
    height: number
    draw: (ctx: CanvasRenderingContext2D, bitmap: ImageBitmap) => void
  },
): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const { width, height, draw } = plan(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  draw(canvas.getContext('2d')!, bitmap)
  bitmap.close()
  return toJpeg(canvas, quality)
}

function shrink(file: Blob, maxSide: number, quality: number): Promise<Blob> {
  return redraw(file, quality, (w, h) => {
    const scale = Math.min(1, maxSide / Math.max(w, h))
    return {
      width: w * scale,
      height: h * scale,
      draw: (ctx, bitmap) => ctx.drawImage(bitmap, 0, 0, w * scale, h * scale),
    }
  })
}

// Foto recém-escolhida: vira JPEG, já na orientação certa, em tamanho bom para editar.
export const prepareImage = (file: Blob) => shrink(file, EDIT_SIDE, 0.92)

// Versão final, com o lado maior em cerca de 1600 px.
export const resizeImage = (file: Blob) => shrink(file, SAVE_SIDE, 0.85)

// Gira 90° no sentido horário.
export function rotateImage(file: Blob): Promise<Blob> {
  return redraw(file, 0.92, (w, h) => ({
    width: h,
    height: w,
    draw: (ctx, bitmap) => {
      ctx.translate(h, 0)
      ctx.rotate(Math.PI / 2)
      ctx.drawImage(bitmap, 0, 0)
    },
  }))
}

export function cropImage(file: Blob, region: Region): Promise<Blob> {
  return redraw(file, 0.92, (w, h) => {
    const sx = region.x * w
    const sy = region.y * h
    const sw = region.width * w
    const sh = region.height * h
    return {
      width: sw,
      height: sh,
      draw: (ctx, bitmap) => ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh),
    }
  })
}
