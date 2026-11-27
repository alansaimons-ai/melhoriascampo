// Exportação dos slides para PNG, PDF e PowerPoint (PPTX editável).
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { toPng, toJpeg } from 'html-to-image'
import { jsPDF } from 'jspdf'
import JSZip from 'jszip'
import PptxGenJS from 'pptxgenjs'
import Slide from '../components/Slide'
import { TEMAS } from './config'
import { planejarSlides, gradeGaleria, linhaMeta, tamanhoTitulo, formatarData, nomeArquivo, itensDe, visaoItem } from './layout'
import { urlParaDataURL, recortarCover, fundoPontilhado } from './imagens'
import { logoOficial } from './logo'
import { baixarArquivo } from './atividades'

// Fontes no PowerPoint: Arial é a fonte de sistema do guia da marca e existe em qualquer computador.
// Se todas as máquinas tiverem a Sharp Grotesk e a Inter instaladas, troque aqui.
const PPT_FONTE_TITULO = 'Arial'
const PPT_FONTE_TEXTO = 'Arial'

const temaDe = (at, override) => (override || at.tema || 'escuro')
const ehSafari = typeof navigator !== 'undefined' && /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent)

async function prepararFotos(at) {
  const conv = (lista) => Promise.all((lista || []).map(urlParaDataURL))
  const itens = await Promise.all(itensDe(at).map(async (it) => ({ ...it, fotosAntes: await conv(it.fotosAntes), fotosDepois: await conv(it.fotosDepois) })))
  return { ...at, itens, fotosAntes: itens[0].fotosAntes, fotosDepois: itens[0].fotosDepois }
}

// ---------- Renderização HTML -> imagem ----------
async function renderizarImagens(atividades, temaOverride, formato = 'png') {
  const palco = document.createElement('div')
  palco.style.cssText = 'position:fixed;left:-30000px;top:0;width:1920px;pointer-events:none'
  document.body.appendChild(palco)
  const root = createRoot(palco)
  const saida = []
  try {
    for (const bruto of atividades) {
      const at = await prepararFotos(bruto)
      const tema = temaDe(at, temaOverride)
      const paginas = planejarSlides(at)
      flushSync(() => root.render(
        <div>{paginas.map((p, i) => <div key={i} data-slide><Slide atividade={at} tema={tema} pagina={p} numero={i + 1} total={paginas.length} /></div>)}</div>,
      ))
      await document.fonts.ready
      await Promise.all([...palco.querySelectorAll('img')].map((im) => (im.complete ? im.decode().catch(() => {}) : new Promise((r) => { im.onload = r; im.onerror = r }))))
      const imgs = []
      const fn = formato === 'jpeg' ? toJpeg : toPng
      const opc = { width: 1920, height: 1080, pixelRatio: 1, quality: 0.92, cacheBust: false }
      for (const el of palco.querySelectorAll('[data-slide] > .sl')) {
        // Safari/iPhone costuma sair sem fotos na 1ª captura: faz uma captura de aquecimento antes
        if (ehSafari) { await fn(el, opc).catch(() => {}); await fn(el, opc).catch(() => {}) }
        imgs.push(await fn(el, opc))
      }
      saida.push({ at, imgs })
    }
  } finally {
    root.unmount()
    palco.remove()
  }
  return saida
}

export async function exportarPNG(atividades, temaOverride) {
  const res = await renderizarImagens(atividades, temaOverride, 'png')
  const total = res.reduce((n, r) => n + r.imgs.length, 0)
  if (total === 1) {
    const blob = await (await fetch(res[0].imgs[0])).blob()
    return baixarArquivo(blob, nomeArquivo(res[0].at, 'png'))
  }
  const zip = new JSZip()
  for (const { at, imgs } of res) {
    imgs.forEach((src, i) => {
      const nome = nomeArquivo(at, 'png').replace(/\.png$/, imgs.length > 1 ? `_${i + 1}.png` : '.png')
      zip.file(nome, src.split(',')[1], { base64: true })
    })
  }
  const nome = atividades.length === 1 ? nomeArquivo(atividades[0], 'zip') : `atividades_${new Date().toISOString().slice(0, 10)}.zip`
  baixarArquivo(await zip.generateAsync({ type: 'blob' }), nome)
}

export async function exportarPDF(atividades, temaOverride) {
  const res = await renderizarImagens(atividades, temaOverride, 'jpeg')
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [1920, 1080], hotfixes: ['px_scaling'], compress: true })
  let primeira = true
  for (const { imgs } of res) {
    for (const src of imgs) {
      if (!primeira) pdf.addPage([1920, 1080], 'landscape')
      pdf.addImage(src, 'JPEG', 0, 0, 1920, 1080)
      primeira = false
    }
  }
  const nome = atividades.length === 1 ? nomeArquivo(atividades[0], 'pdf') : `atividades_${new Date().toISOString().slice(0, 10)}.pdf`
  pdf.save(nome)
}

// ---------- PowerPoint nativo (editável) ----------
const IN = (px) => px / 144          // 1920px = 13,333 pol.
const PT = (px) => Math.round(px / 2 * 10) / 10 // 1px do slide = 0,5 pt
const hex = (c) => c.replace('#', '').toUpperCase()

function linhasEstimadas(texto, larguraPx, fontePx, fatorChar = 0.5) {
  const porLinha = Math.max(1, Math.floor(larguraPx / (fontePx * fatorChar)))
  let linhas = 0
  for (const par of String(texto).split('\n')) {
    let atual = 0
    linhas += 1
    for (const palavra of par.split(/\s+/)) {
      const n = palavra.length + (atual ? 1 : 0)
      if (atual + n > porLinha) { linhas += 1; atual = palavra.length } else atual += n
    }
  }
  return linhas
}

function pilula(s, x, y, tipo, t) {
  const texto = tipo === 'antes' ? 'ANTES' : 'DEPOIS'
  const w = tipo === 'antes' ? 120 : 132
  s.addText(texto, {
    shape: 'roundRect', rectRadius: IN(21), x: IN(x), y: IN(y), w: IN(w), h: IN(42),
    fill: { color: tipo === 'antes' ? hex(t.pilulaAntes) : 'FFD919' }, color: tipo === 'antes' ? 'FFFFFF' : '000000',
    fontFace: PPT_FONTE_TEXTO, fontSize: PT(20), bold: true, charSpacing: 3, align: 'center', valign: 'middle', margin: 0,
  })
  return w
}

function rodape(s, t, tema, numero, total) {
  s.addShape('rect', { x: IN(96), y: IN(1032), w: IN(12), h: IN(12), fill: { color: 'FFD919' }, line: { type: 'none' } })
  s.addShape('rect', { x: IN(116), y: IN(1032), w: IN(12), h: IN(12), fill: { color: 'FFD919' }, line: { type: 'none' } })
  s.addShape('rect', { x: IN(136), y: IN(1035), w: IN(150), h: IN(6), fill: { color: 'FFD919' }, line: { type: 'none' } })
  if (total > 1) s.addText(`${numero} / ${total}`, { x: IN(298), y: IN(1022), w: IN(120), h: IN(30), fontFace: PPT_FONTE_TEXTO, fontSize: PT(15), color: hex(t.sub), margin: 0, valign: 'middle' })

  const logo = logoOficial[t.logo]
  if (logo) {
    s.addImage({ data: logo, x: IN(1824 - 150), y: IN(1000), w: IN(150), h: IN(44), sizing: { type: 'contain', w: IN(150), h: IN(44) } })
  } else {
    const cor = t.logo === 'branco' ? 'FFFFFF' : '000000'
    const base = { fontFace: PPT_FONTE_TITULO, fontSize: PT(46), bold: true, color: cor, margin: 0, valign: 'bottom', h: IN(50), y: IN(996) }
    const x0 = 1824 - 104
    s.addText('V', { ...base, x: IN(x0), w: IN(34), align: 'right' })
    s.addShape('rect', { x: IN(x0 + 37), y: IN(1008), w: IN(9), h: IN(9), fill: { color: 'FFD919' }, line: { type: 'none' } })
    s.addText('tal', { ...base, x: IN(x0 + 48), w: IN(70), align: 'left' })
  }
}

async function fotoNaCaixa(s, src, x, y, w, h, t) {
  const data = await recortarCover(src, w, h, { raio: 18, fundo: t.bg })
  s.addImage({ data, x: IN(x), y: IN(y), w: IN(w), h: IN(h) })
}

async function slidePrincipal(pptx, at, t, tema, capa, numero, total, fundo, resumo = false) {
  const s = pptx.addSlide()
  s.background = { data: fundo }

  // Coluna de texto
  let y = 64
  s.addText(String(at.kicker || at.tipo || '').toUpperCase(), { x: IN(96), y: IN(y), w: IN(560), h: IN(28), fontFace: PPT_FONTE_TEXTO, fontSize: PT(20), bold: true, charSpacing: 3, color: hex(t.kicker), margin: 0 })
  y += 28 + 16
  const ft = tamanhoTitulo(at.titulo)
  const linT = linhasEstimadas(at.titulo + '.', 560, ft, 0.47)
  const hT = Math.ceil(linT * ft * 1.08)
  s.addText([
    { text: at.titulo, options: { color: hex(t.fg) } },
    { text: '.', options: { color: 'FFD919' } },
  ], { x: IN(96), y: IN(y), w: IN(560), h: IN(hT), fontFace: PPT_FONTE_TITULO, fontSize: PT(ft), margin: 0, valign: 'top', lineSpacingMultiple: 0.95 })
  y += hT + 16
  s.addText(at.meta || linhaMeta(at), { x: IN(96), y: IN(y), w: IN(560), h: IN(30), fontFace: PPT_FONTE_TITULO, fontSize: PT(22), color: hex(t.sub), margin: 0 })
  y += 30 + 26

  const yFacts = 952 - 150
  const card = (cy, ch) => s.addShape('roundRect', { x: IN(96), y: IN(cy), w: IN(560), h: IN(ch), rectRadius: IN(20), fill: { color: t.cardSolido }, line: { color: t.cardBordaSolida, width: 0.75 } })
  const hCard = yFacts - 26 - y
  card(y, hCard)
  const itensResumo = resumo ? itensDe(at) : []
  s.addText(resumo ? `${itensResumo.length} ITENS NESTE TRABALHO` : 'O QUE FOI FEITO', { x: IN(128), y: IN(y + 28), w: IN(496), h: IN(24), fontFace: PPT_FONTE_TEXTO, fontSize: PT(17), bold: true, charSpacing: 3, color: hex(t.sub), margin: 0 })

  const destaques = (at.destaques || []).filter((d) => d?.valor)
  const hNums = destaques.length ? 96 : 0
  const bullets = resumo ? [] : at.bullets || []
  const longo = bullets.join(' ').length > 360 || bullets.length > 4
  if (resumo) {
    s.addText(itensResumo.map((it, i) => ({
      text: `${String(i + 1).padStart(2, '0')}   ${it.nome || `Item ${i + 1}`}${it.legenda_depois ? ` — ${it.legenda_depois}` : ''}`,
      options: { paraSpaceAfter: 8, breakLine: true },
    })), {
      x: IN(128), y: IN(y + 66), w: IN(496), h: IN(hCard - 66 - 24 - hNums), fontFace: PPT_FONTE_TEXTO, fontSize: PT(itensResumo.length > 6 ? 18 : 21),
      color: hex(t.fg), margin: 0, valign: 'top', lineSpacingMultiple: 1.1, fit: 'shrink',
    })
  }
  if (bullets.length) {
    s.addText(bullets.map((b) => ({ text: b, options: { bullet: { characterCode: '25A0', indent: 18 }, paraSpaceAfter: 6 } })), {
      x: IN(128), y: IN(y + 66), w: IN(496), h: IN(hCard - 66 - 24 - hNums), fontFace: PPT_FONTE_TEXTO, fontSize: PT(longo ? 19 : 21),
      color: hex(t.fg), margin: 0, valign: 'top', lineSpacingMultiple: 1.15, fit: 'shrink',
    })
  }
  destaques.forEach((d, i) => {
    const x = 128 + i * 170
    const yb = y + hCard - 28 - hNums
    s.addText(String(d.valor), { x: IN(x), y: IN(yb), w: IN(160), h: IN(54), fontFace: PPT_FONTE_TITULO, fontSize: PT(50), color: hex(t.destaque), margin: 0, valign: 'bottom' })
    s.addText(String(d.rotulo || ''), { x: IN(x), y: IN(yb + 58), w: IN(160), h: IN(38), fontFace: PPT_FONTE_TEXTO, fontSize: PT(16), color: hex(t.sub), margin: 0, valign: 'top' })
  })

  card(yFacts, 150)
  const fatos = [['TÉCNICO', at.autor_nome || '—'], ['DATA', formatarData(at.data_execucao)], ['ESTAÇÃO', at.estacao || '—'], ['LOCAL', at.local || '—']]
  fatos.forEach(([k, v], i) => {
    const fx = 128 + (i % 2) * 260, fy = yFacts + 22 + Math.floor(i / 2) * 58
    s.addText(k, { x: IN(fx), y: IN(fy), w: IN(240), h: IN(20), fontFace: PPT_FONTE_TEXTO, fontSize: PT(14), charSpacing: 2, color: hex(t.sub), margin: 0 })
    s.addText(String(v), { x: IN(fx), y: IN(fy + 20), w: IN(240), h: IN(28), fontFace: PPT_FONTE_TITULO, fontSize: PT(20), color: hex(t.fg), margin: 0 })
  })

  if (resumo) {
    // Mosaico com a foto principal de cada item
    const vis = itensResumo.slice(0, 6)
    const { cols, rows } = gradeGaleria(vis.length)
    const gx = 712, gy = 64, gw = 1112, gh = 888, gg = 18
    const cw = (gw - gg * (cols - 1)) / cols, ch = (gh - gg * (rows - 1)) / rows
    for (const [i, it] of vis.entries()) {
      const x = gx + (i % cols) * (cw + gg), yy = gy + Math.floor(i / cols) * (ch + gg)
      const src = (it.fotosDepois || [])[0] || (it.fotosAntes || [])[0]
      if (src) await fotoNaCaixa(s, src, x, yy, cw, ch, t)
      s.addText(String(i + 1), { shape: 'ellipse', x: IN(x + 14), y: IN(yy + ch - 52), w: IN(38), h: IN(38), fill: { color: 'FFD919' }, color: '000000', fontFace: PPT_FONTE_TITULO, fontSize: PT(18), bold: true, align: 'center', valign: 'middle', margin: 0 })
      s.addText(it.nome || `Item ${i + 1}`, { shape: 'roundRect', rectRadius: IN(10), x: IN(x + 62), y: IN(yy + ch - 52), w: IN(Math.max(80, cw - 80)), h: IN(38), fill: { color: '14141C', transparency: 28 }, color: 'FFFFFF', fontFace: PPT_FONTE_TEXTO, fontSize: PT(18), bold: true, valign: 'middle', margin: [0, 8, 0, 8] })
    }
    rodape(s, t, tema, numero, total)
    return
  }

  // Colunas de fotos
  const x0 = 712, colW = 545, gap = 22
  const lados = [
    ['antes', capa ? at.fotosAntes.slice(0, 1) : at.fotosAntes, at.legenda_antes],
    ['depois', capa ? at.fotosDepois.slice(0, 1) : at.fotosDepois, at.legenda_depois],
  ]
  for (const [i, [lado, fotos, legenda]] of lados.entries()) {
    const cx = x0 + i * (colW + gap)
    const pw = pilula(s, cx, 64, lado, t)
    if (legenda) s.addText(legenda, { x: IN(cx + pw + 14), y: IN(64), w: IN(colW - pw - 14), h: IN(42), fontFace: PPT_FONTE_TEXTO, fontSize: PT(17), color: hex(t.sub), margin: 0, valign: 'middle' })
    const n = Math.max(1, fotos.length)
    const ph = (828 - 18 * (n - 1)) / n
    for (const [j, src] of fotos.entries()) await fotoNaCaixa(s, src, cx, 124 + j * (ph + 18), colW, ph, t)
  }
  s.addText('→', { shape: 'ellipse', x: IN(1236), y: IN(506), w: IN(64), h: IN(64), fill: { color: 'FFD919' }, color: '000000', fontFace: PPT_FONTE_TEXTO, fontSize: PT(34), bold: true, align: 'center', valign: 'middle', margin: 0 })

  rodape(s, t, tema, numero, total)
}

async function slideGaleria(pptx, at, t, tema, lado, numero, total, fundo) {
  const s = pptx.addSlide()
  s.background = { data: fundo }
  const fotos = lado === 'antes' ? at.fotosAntes : at.fotosDepois
  const legenda = lado === 'antes' ? at.legenda_antes : at.legenda_depois
  const pw = pilula(s, 96, 64, lado, t)
  s.addText([
    { text: at.titulo + (legenda ? ` — ${legenda}` : ''), options: { color: hex(t.fg), fontSize: PT(26) } },
    { text: `  ·  ${at.meta || linhaMeta(at)}`, options: { color: hex(t.sub), fontSize: PT(20) } },
  ], { x: IN(96 + pw + 28), y: IN(64), w: IN(1728 - pw - 28), h: IN(42), fontFace: PPT_FONTE_TITULO, margin: 0, valign: 'middle' })

  const { cols, rows } = gradeGaleria(fotos.length)
  const gx = 96, gy = 136, gw = 1728, gh = 816, gap = 22
  const cw = (gw - gap * (cols - 1)) / cols, ch = (gh - gap * (rows - 1)) / rows
  for (const [i, src] of fotos.entries()) {
    const linha = Math.floor(i / cols)
    const naLinha = Math.min(cols, fotos.length - linha * cols)
    const desloc = ((cols - naLinha) * (cw + gap)) / 2
    await fotoNaCaixa(s, src, gx + desloc + (i % cols) * (cw + gap), gy + linha * (ch + gap), cw, ch, t)
  }
  rodape(s, t, tema, numero, total)
}

export async function exportarPPTX(atividades, temaOverride) {
  const pptx = new PptxGenJS()
  pptx.layout = 'LAYOUT_WIDE' // 13,333 x 7,5 pol. (16:9)
  pptx.company = 'V.tal'
  pptx.title = atividades.length === 1 ? atividades[0].titulo : 'Atividades V.tal'
  const fundos = {}
  for (const bruto of atividades) {
    const at = await prepararFotos(bruto)
    const tema = temaDe(at, temaOverride)
    const t = TEMAS[tema]
    if (!fundos[tema]) fundos[tema] = fundoPontilhado(t.bg, t.ponto)
    const paginas = planejarSlides(at)
    for (const [i, p] of paginas.entries()) {
      if (p.tipo === 'resumo') await slidePrincipal(pptx, at, t, tema, false, i + 1, paginas.length, fundos[tema], true)
      else if (p.tipo === 'galeria') await slideGaleria(pptx, visaoItem(at, p.item || 0), t, tema, p.lado, i + 1, paginas.length, fundos[tema])
      else await slidePrincipal(pptx, visaoItem(at, p.item || 0), t, tema, p.tipo === 'capa', i + 1, paginas.length, fundos[tema])
    }
  }
  const nome = atividades.length === 1 ? nomeArquivo(atividades[0], 'pptx') : `atividades_${new Date().toISOString().slice(0, 10)}.pptx`
  await pptx.writeFile({ fileName: nome })
}
