import { LIMITE_SLIDE_UNICO } from './config'

// ---------- Itens (equipamentos/segmentos) ----------
// Formato usado pelo slide e pela exportação:
//   at.itens = [{ nome, bullets, legenda_antes, legenda_depois, fotosAntes:[url], fotosDepois:[url] }]
// Atividades antigas (sem itens) viram um item único a partir dos campos do topo.
export function itensDe(at) {
  if (Array.isArray(at.itens) && at.itens.length && at.itens[0].fotosAntes) return at.itens
  return [{
    nome: '', bullets: at.bullets || [], legenda_antes: at.legenda_antes || '', legenda_depois: at.legenda_depois || '',
    fotosAntes: at.fotosAntes || [], fotosDepois: at.fotosDepois || [],
  }]
}

// Visão de um item para o slide: com 1 item, é a própria atividade; com vários, o item ganha título e marcador.
export function visaoItem(at, i) {
  const itens = itensDe(at)
  const it = itens[i] || itens[0]
  const base = { ...at, bullets: it.bullets || [], legenda_antes: it.legenda_antes, legenda_depois: it.legenda_depois, fotosAntes: it.fotosAntes || [], fotosDepois: it.fotosDepois || [] }
  if (itens.length === 1) return base
  return {
    ...base,
    titulo: it.nome || `Item ${i + 1}`,
    kicker: `Item ${i + 1} de ${itens.length}`,
    meta: [at.titulo, linhaMeta(at)].filter(Boolean).join(' · '),
    destaques: [],
  }
}

const cabeNoUnico = (it) => (it.fotosAntes?.length || 0) <= LIMITE_SLIDE_UNICO && (it.fotosDepois?.length || 0) <= LIMITE_SLIDE_UNICO

// Decide os slides. Por item: até 2 fotos antes e 2 depois -> 1 slide; mais -> item + antes + depois.
// Com vários itens, abre com um slide de resumo do trabalho.
export function planejarSlides(atividade) {
  const itens = itensDe(atividade)
  const paginas = itens.length > 1 ? [{ tipo: 'resumo' }] : []
  itens.forEach((it, i) => {
    if (cabeNoUnico(it)) paginas.push({ tipo: 'unico', item: i })
    else paginas.push({ tipo: 'capa', item: i }, { tipo: 'galeria', lado: 'antes', item: i }, { tipo: 'galeria', lado: 'depois', item: i })
  })
  return paginas
}

// Linhas x colunas da galeria conforme a quantidade de fotos.
export function gradeGaleria(n) {
  if (n <= 1) return { cols: 1, rows: 1 }
  if (n === 2) return { cols: 2, rows: 1 }
  if (n === 3) return { cols: 3, rows: 1 }
  if (n === 4) return { cols: 2, rows: 2 }
  return { cols: 3, rows: 2 }
}

export function tamanhoTitulo(titulo = '', base = 66) {
  const n = titulo.length
  if (n > 60) return base - 18
  if (n > 38) return base - 10
  return base
}

export function formatarData(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export function linhaMeta(at) {
  return [at.estacao && `Estação ${at.estacao}`, at.local, formatarData(at.data_execucao)].filter(Boolean).join(' · ')
}

export function nomeArquivo(at, ext) {
  const base = `${at.data_execucao || ''}_${at.estacao || ''}_${at.titulo || 'atividade'}`
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/-+/g, '-').slice(0, 90)
  return `${base}.${ext}`
}
