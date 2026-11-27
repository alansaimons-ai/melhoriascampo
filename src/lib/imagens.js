// Utilitários de imagem: compressão no upload, conversão e recorte "cover".

export function carregarImagem(src) {
  return new Promise((res, rej) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => res(img)
    img.onerror = () => rej(new Error('Não foi possível carregar a imagem.'))
    img.src = src
  })
}

// Reduz fotos do celular (muitas vezes 4000px+) para no máximo 2560px, JPEG 88% (nítido no slide e leve para enviar).
export async function comprimirFoto(arquivo, maxLado = 2560, qualidade = 0.88) {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = await carregarImagem(url)
    const esc = Math.min(1, maxLado / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * esc)
    c.height = Math.round(img.naturalHeight * esc)
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = true
    g.imageSmoothingQuality = 'high'
    g.drawImage(img, 0, 0, c.width, c.height)
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', qualidade))
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function blobParaDataURL(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result)
    r.onerror = rej
    r.readAsDataURL(blob)
  })
}

export async function urlParaDataURL(url) {
  if (url.startsWith('data:')) return url
  const r = await fetch(url)
  return blobParaDataURL(await r.blob())
}

// Recorta a imagem para caber exatamente na caixa (como object-fit: cover),
// com cantos arredondados preenchidos com a cor de fundo. Usado no PowerPoint.
export async function recortarCover(src, w, h, { raio = 0, fundo = '#000000', escala = 1.5 } = {}) {
  const img = await carregarImagem(src)
  // 'nativa': usa a resolução original da foto dentro da caixa (entre 1,5x e 4x o tamanho da caixa no slide)
  const k = escala === 'nativa'
    ? Math.min(4, Math.max(1.5, Math.min(img.naturalWidth / w, img.naturalHeight / h)))
    : escala
  const W = Math.round(w * k), H = Math.round(h * k), R = raio * k
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.fillStyle = fundo
  g.fillRect(0, 0, W, H)
  if (R > 0) {
    g.beginPath()
    g.moveTo(R, 0); g.arcTo(W, 0, W, H, R); g.arcTo(W, H, 0, H, R); g.arcTo(0, H, 0, 0, R); g.arcTo(0, 0, W, 0, R)
    g.closePath(); g.clip()
  }
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight)
  const dw = img.naturalWidth * s, dh = img.naturalHeight * s
  g.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh)
  return c.toDataURL('image/jpeg', 0.92)
}

// Rasteriza um SVG (string) em PNG — usado para o logo no PowerPoint.
export async function svgParaPng(svg, w, h) {
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  const img = await carregarImagem(url)
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  c.getContext('2d').drawImage(img, 0, 0, w, h)
  return c.toDataURL('image/png')
}

// Fundo pontilhado (mesmo efeito do slide em tela), para o PowerPoint.
export function fundoPontilhado(bg, ponto, W = 1920, H = 1080) {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')
  g.fillStyle = bg; g.fillRect(0, 0, W, H)
  const cx = W * 0.72, cy = H * 0.45, rx = W * 0.7, ry = H * 0.6
  g.fillStyle = ponto
  for (let y = 11; y < H; y += 22) {
    for (let x = 11; x < W; x += 22) {
      const d = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)
      const a = d < 0.3 ? 1 : d > 0.75 ? 0 : 1 - (d - 0.3) / 0.45
      if (a <= 0) continue
      g.globalAlpha = a
      g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill()
    }
  }
  g.globalAlpha = 1
  return c.toDataURL('image/png')
}
