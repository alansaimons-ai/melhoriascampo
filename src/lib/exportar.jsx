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
      const opc = { width: 1920, height: 1080, pixelRatio: 2, quality: 0.9, cacheBust: false } // 3840x2160: fotos nítidas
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

// ---- Medição real do texto (mesma fonte do PowerPoint), para nada sobrepor ----
// 1px do slide = 1/144 pol. e fonte em px/2 pt, então medir em px no canvas equivale ao PowerPoint.
let ctxMedida = null
function largura(texto, px, negrito = false) {
  if (!ctxMedida) ctxMedida = document.createElement('canvas').getContext('2d')
  ctxMedida.font = `${negrito ? 'bold ' : ''}${px}px ${PPT_FONTE_TEXTO}, Arial, Helvetica, sans-serif`
  return ctxMedida.measureText(String(texto || '')).width * 1.05 // 5% de folga
}
function contarLinhas(texto, px, larg, negrito = false) {
  let total = 0
  for (const par of String(texto || '').split('\n')) {
    let atual = ''
    const linhas = []
    for (const pal of par.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${pal}` : pal
      if (!atual || largura(tentativa, px, negrito) <= larg) atual = tentativa
      else { linhas.push(atual); atual = pal }
    }
    linhas.push(atual)
    total += linhas.reduce((n, l) => n + Math.max(1, Math.ceil(largura(l, px, negrito) / larg)), 0)
  }
  return total
}
function truncar(texto, px, larg, maxLinhas, negrito = false) {
  let t = String(texto || '').trim()
  if (contarLinhas(t, px, larg, negrito) <= maxLinhas) return t
  const pal = t.split(/\s+/)
  while (pal.length > 1 && contarLinhas(`${pal.join(' ')}…`, px, larg, negrito) > maxLinhas) pal.pop()
  return `${pal.join(' ').replace(/[,;:.\-–—\s]+$/, '')}…`
}
// Maior fonte (entre max e min) em que os parágrafos cabem na altura disponível.
function fonteQueCabe(paragrafos, larg, altura, max, min, alturaLinha = 1.3, espacoPar = 0.45) {
  for (let f = max; f >= min; f--) {
    const linhas = paragrafos.reduce((n, p) => n + contarLinhas(p, f, larg), 0)
    const h = linhas * f * alturaLinha + Math.max(0, paragrafos.length - 1) * f * espacoPar
    if (h <= altura) return f
  }
  return min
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

// Legenda ao lado da pílula: 1 linha em 17px; se não couber, até 2 linhas em 14px.
function legendaAoLado(s, texto, x, y, larg, t) {
  if (!texto) return
  let f = 17
  let txt = texto
  if (contarLinhas(txt, 17, larg) > 1) { f = 14; txt = truncar(txt, 14, larg, 2) }
  s.addText(txt, { x: IN(x), y: IN(y), w: IN(larg), h: IN(42), fontFace: PPT_FONTE_TEXTO, fontSize: PT(f), color: hex(t.sub), margin: 0, valign: 'middle', lineSpacing: PT(f * 1.2) })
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

// Foto recortada na resolução original (sem perder qualidade), com cantos arredondados.
async function fotoNaCaixa(s, src, x, y, w, h, t) {
  const data = await recortarCover(src, w, h, { raio: 18, fundo: t.bg, escala: 'nativa' })
  s.addImage({ data, x: IN(x), y: IN(y), w: IN(w), h: IN(h) })
}

async function slidePrincipal(pptx, at, t, tema, capa, numero, total, fundo, resumo = false) {
  const s = pptx.addSlide()
  s.background = { data: fundo }
  const X = 96, W = 560, BASE = 952, H_FATOS = 150

  // Marcador
  let y = 64
  s.addText(String(at.kicker || at.tipo || '').toUpperCase(), { x: IN(X), y: IN(y), w: IN(W), h: IN(28), fontFace: PPT_FONTE_TEXTO, fontSize: PT(20), bold: true, charSpacing: 3, color: hex(t.kicker), margin: 0, fit: 'shrink' })
  y += 28 + 14

  // Título: maior fonte em que cabe em até 3 linhas (medido de verdade, inclusive TUDO EM MAIÚSCULAS)
  const tit = `${at.titulo || ''}.`
  let ft = 66
  let lt = contarLinhas(tit, ft, W)
  for (const f of [66, 58, 50, 44, 38, 34]) { ft = f; lt = contarLinhas(tit, f, W); if (lt <= 3) break }
  const hT = Math.ceil(lt * ft * 1.1) + 4
  s.addText([
    { text: at.titulo || '', options: { color: hex(t.fg) } },
    { text: '.', options: { color: 'FFD919' } },
  ], { x: IN(X), y: IN(y), w: IN(W), h: IN(hT), fontFace: PPT_FONTE_TITULO, fontSize: PT(ft), margin: 0, valign: 'top', lineSpacing: PT(ft * 1.08) })
  y += hT + 12

  // Linha de local e data (até 2 linhas)
  const meta = at.meta || linhaMeta(at)
  let fm = 22
  let lm = contarLinhas(meta, fm, W)
  if (lm > 2) { fm = 18; lm = Math.min(3, contarLinhas(meta, fm, W)) }
  const hM = Math.ceil(lm * fm * 1.25) + 2
  s.addText(meta, { x: IN(X), y: IN(y), w: IN(W), h: IN(hM), fontFace: PPT_FONTE_TITULO, fontSize: PT(fm), color: hex(t.sub), margin: 0, valign: 'top', lineSpacing: PT(fm * 1.25) })
  y += hM + 22

  const card = (cy, ch) => s.addShape('roundRect', { x: IN(X), y: IN(cy), w: IN(W), h: IN(ch), rectRadius: IN(20), fill: { color: t.cardSolido }, line: { color: t.cardBordaSolida, width: 0.75 } })
  const yFatos = BASE - H_FATOS
  const hCard = Math.max(160, yFatos - 22 - y)
  card(y, hCard)

  const itensResumo = resumo ? itensDe(at) : []
  s.addText(resumo ? `${itensResumo.length} ITENS NESTE TRABALHO` : 'O QUE FOI FEITO', { x: IN(X + 32), y: IN(y + 26), w: IN(W - 64), h: IN(24), fontFace: PPT_FONTE_TEXTO, fontSize: PT(17), bold: true, charSpacing: 3, color: hex(t.sub), margin: 0 })

  const destaques = (at.destaques || []).filter((d) => d?.valor)
  const hNums = destaques.length ? 100 : 0
  const yTexto = y + 62
  const hTexto = hCard - 62 - 22 - hNums
  const LT = W - 64

  if (resumo) {
    const linhas = itensResumo.map((it, i) => `${String(i + 1).padStart(2, '0')}   ${it.nome || `Item ${i + 1}`}${it.legenda_depois ? ` — ${it.legenda_depois}` : ''}`)
    const f = fonteQueCabe(linhas, LT, hTexto, 21, 12, 1.25, 0.5)
    s.addText(linhas.map((l) => ({ text: l, options: { breakLine: true, paraSpaceAfter: PT(f * 0.5) } })), {
      x: IN(X + 32), y: IN(yTexto), w: IN(LT), h: IN(hTexto), fontFace: PPT_FONTE_TEXTO, fontSize: PT(f),
      color: hex(t.fg), margin: 0, valign: 'top', lineSpacing: PT(f * 1.25),
    })
  } else {
    const bullets = at.bullets || []
    if (bullets.length) {
      const f = fonteQueCabe(bullets, LT - 24, hTexto, 21, 12, 1.3, 0.45)
      s.addText(bullets.map((b) => ({ text: b, options: { bullet: { characterCode: '25A0', indent: 18 }, paraSpaceAfter: PT(f * 0.45) } })), {
        x: IN(X + 32), y: IN(yTexto), w: IN(LT), h: IN(hTexto), fontFace: PPT_FONTE_TEXTO, fontSize: PT(f),
        color: hex(t.fg), margin: 0, valign: 'top', lineSpacing: PT(f * 1.3),
      })
    }
  }
  destaques.forEach((d, i) => {
    const dx = X + 32 + i * 170
    const yb = y + hCard - 22 - hNums
    s.addText(String(d.valor), { x: IN(dx), y: IN(yb), w: IN(160), h: IN(54), fontFace: PPT_FONTE_TITULO, fontSize: PT(Math.min(50, fonteQueCabe([String(d.valor)], 160, 54, 50, 24, 1.05, 0))), color: hex(t.destaque), margin: 0, valign: 'bottom' })
    s.addText(truncar(d.rotulo || '', 16, 160, 2), { x: IN(dx), y: IN(yb + 58), w: IN(160), h: IN(40), fontFace: PPT_FONTE_TEXTO, fontSize: PT(16), color: hex(t.sub), margin: 0, valign: 'top', lineSpacing: PT(19) })
  })

  // Cartão de dados (valor reduz a fonte para caber numa linha)
  card(yFatos, H_FATOS)
  const fatos = [['TÉCNICO', at.autor_nome || '—'], ['DATA', formatarData(at.data_execucao)], ['ESTAÇÃO', at.estacao || '—'], ['LOCAL', at.local || '—']]
  fatos.forEach(([k, v], i) => {
    const fx = X + 32 + (i % 2) * 260, fy = yFatos + 22 + Math.floor(i / 2) * 58
    let fv = 20
    while (fv > 12 && largura(v, fv) > 236) fv--
    s.addText(k, { x: IN(fx), y: IN(fy), w: IN(240), h: IN(20), fontFace: PPT_FONTE_TEXTO, fontSize: PT(14), charSpacing: 2, color: hex(t.sub), margin: 0 })
    s.addText(truncar(String(v), fv, 236, 1), { x: IN(fx), y: IN(fy + 20), w: IN(240), h: IN(28), fontFace: PPT_FONTE_TITULO, fontSize: PT(fv), color: hex(t.fg), margin: 0, valign: 'middle' })
  })

  if (resumo) {
    // Mosaico com a foto principal de cada item
    const vis = itensResumo.slice(0, 6)
    const { cols, rows } = gradeGaleria(vis.length)
    const gx = 712, gy = 64, gw = 1112, gh = 888, gg = 18
    const cw = (gw - gg * (cols - 1)) / cols, ch = (gh - gg * (rows - 1)) / rows
    for (const [i, it] of vis.entries()) {
      const tx = gx + (i % cols) * (cw + gg), ty = gy + Math.floor(i / cols) * (ch + gg)
      const src = (it.fotosDepois || [])[0] || (it.fotosAntes || [])[0]
      if (src) await fotoNaCaixa(s, src, tx, ty, cw, ch, t)
      s.addText(String(i + 1), { shape: 'ellipse', x: IN(tx + 14), y: IN(ty + ch - 52), w: IN(38), h: IN(38), fill: { color: 'FFD919' }, color: '000000', fontFace: PPT_FONTE_TITULO, fontSize: PT(18), bold: true, align: 'center', valign: 'middle', margin: 0 })
      const larg = Math.max(80, cw - 90)
      const nome = truncar(it.nome || `Item ${i + 1}`, 17, larg - 16, 1, true)
      s.addText(nome, { shape: 'roundRect', rectRadius: IN(10), x: IN(tx + 62), y: IN(ty + ch - 52), w: IN(Math.min(larg, largura(nome, 17, true) + 24)), h: IN(38), fill: { color: '14141C', transparency: 28 }, color: 'FFFFFF', fontFace: PPT_FONTE_TEXTO, fontSize: PT(17), bold: true, valign: 'middle', margin: [0, 8, 0, 8] })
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
    legendaAoLado(s, legenda, cx + pw + 14, 64, colW - pw - 14, t)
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

  // Cabeçalho em uma linha: reduz a fonte e, se preciso, tira a linha de local/data
  const disp = 1728 - pw - 28
  const t1 = `${at.titulo || ''}${legenda ? ` — ${legenda}` : ''}`
  const t2 = `  ·  ${at.meta || linhaMeta(at)}`
  let partes
  if (largura(t1, 26) + largura(t2, 20) <= disp) partes = [[t1, 26, t.fg], [t2, 20, t.sub]]
  else if (largura(t1, 22) + largura(t2, 16) <= disp) partes = [[t1, 22, t.fg], [t2, 16, t.sub]]
  else partes = [[truncar(t1, 22, disp, 1), 22, t.fg]]
  s.addText(partes.map(([txt, f, cor]) => ({ text: txt, options: { color: hex(cor), fontSize: PT(f) } })),
    { x: IN(96 + pw + 28), y: IN(64), w: IN(disp), h: IN(42), fontFace: PPT_FONTE_TITULO, margin: 0, valign: 'middle' })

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
