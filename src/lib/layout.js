import { LIMITE_SLIDE_UNICO } from './config'

// Decide quantos slides a atividade terá.
// Até 2 fotos antes e 2 depois -> 1 slide. Mais que isso -> capa + antes + depois.
export function planejarSlides(atividade) {
  const a = atividade.fotosAntes?.length || 0
  const d = atividade.fotosDepois?.length || 0
  if (a <= LIMITE_SLIDE_UNICO && d <= LIMITE_SLIDE_UNICO) return [{ tipo: 'unico' }]
  return [{ tipo: 'capa' }, { tipo: 'galeria', lado: 'antes' }, { tipo: 'galeria', lado: 'depois' }]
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
