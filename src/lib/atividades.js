import { supabase } from './supabase'
import { uid } from './uid'

const BUCKET = 'fotos'
const SELECT = '*, autor:profiles!atividades_autor_id_fkey(nome, email)'

export async function listarAtividades() {
  const { data, error } = await supabase.from('atividades').select(SELECT).order('data_execucao', { ascending: false }).order('criado_em', { ascending: false })
  if (error) throw error
  return data
}

export async function obterAtividade(id) {
  const { data, error } = await supabase.from('atividades').select(SELECT).eq('id', id).single()
  if (error) throw error
  return data
}

const cacheUrls = new Map()
export async function urlsAssinadas(paths) {
  const faltam = paths.filter((p) => !cacheUrls.has(p))
  if (faltam.length) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(faltam, 60 * 60 * 6)
    if (error) throw error
    data.forEach((d) => d.signedUrl && cacheUrls.set(d.path, d.signedUrl))
  }
  return paths.map((p) => cacheUrls.get(p)).filter(Boolean)
}

// Itens salvos no banco (com caminhos das fotos). Atividades antigas viram um item único.
export function itensSalvos(at) {
  if (Array.isArray(at.itens) && at.itens.length) return at.itens
  return [{
    nome: '', relato: null, bullets: at.bullets || [], legenda_antes: at.legenda_antes || '', legenda_depois: at.legenda_depois || '',
    fotos_antes: at.fotos_antes || [], fotos_depois: at.fotos_depois || [],
  }]
}

// Junta os dados do banco com as URLs das fotos, no formato que o Slide usa.
export async function comFotos(at) {
  const salvos = itensSalvos(at)
  const itens = await Promise.all(salvos.map(async (it) => ({
    ...it,
    fotosAntes: await urlsAssinadas(it.fotos_antes || []),
    fotosDepois: await urlsAssinadas(it.fotos_depois || []),
  })))
  return { ...at, autor_nome: at.autor?.nome || '', itens, fotosAntes: itens[0].fotosAntes, fotosDepois: itens[0].fotosDepois }
}

async function enviarFotos(userId, atividadeId, lado, itens) {
  const paths = []
  for (const [i, it] of itens.entries()) {
    if (it.path) { paths.push(it.path); continue }
    const path = `${userId}/${atividadeId}/${lado}-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}.jpg`
    const { error } = await supabase.storage.from(BUCKET).upload(path, it.blob, { contentType: 'image/jpeg', upsert: false })
    if (error) throw new Error('Falha ao enviar foto: ' + error.message)
    paths.push(path)
  }
  return paths
}

const CAMPOS = ['titulo', 'tipo', 'estacao', 'local', 'data_execucao', 'descricao_original', 'destaques', 'tema', 'supervisao']
const limpar = (c) => Object.fromEntries(CAMPOS.map((k) => [k, c[k]]))

// itensForm: [{ nome, relato, bullets, legenda_antes, legenda_depois, antes:[{path}|{blob}], depois:[...] }]
// Envia as fotos de cada item e monta a linha do banco. Os campos do topo espelham o 1º item
// (e juntam todas as fotos) para a biblioteca, a planilha e versões antigas continuarem funcionando.
async function montarLinha(userId, id, campos, itensForm, enviados) {
  const itens = []
  for (const it of itensForm) {
    const fotos_antes = await enviarFotos(userId, id, 'antes', it.antes)
    enviados.push(...fotos_antes.filter((p) => !it.antes.some((x) => x.path === p)))
    const fotos_depois = await enviarFotos(userId, id, 'depois', it.depois)
    enviados.push(...fotos_depois.filter((p) => !it.depois.some((x) => x.path === p)))
    itens.push({
      nome: (it.nome || '').trim(), relato: it.relato || null, bullets: it.bullets || [],
      legenda_antes: it.legenda_antes || '', legenda_depois: it.legenda_depois || '', fotos_antes, fotos_depois,
    })
  }
  const primeiro = itens[0]
  const varios = itens.length > 1
  return {
    ...limpar(campos),
    itens,
    bullets: varios ? itens.map((it, i) => `${it.nome || `Item ${i + 1}`}: ${it.bullets[0] || ''}`.trim()) : primeiro.bullets,
    legenda_antes: varios ? '' : primeiro.legenda_antes,
    legenda_depois: varios ? '' : primeiro.legenda_depois,
    fotos_antes: itens.flatMap((it) => it.fotos_antes),
    fotos_depois: itens.flatMap((it) => it.fotos_depois),
  }
}

export async function salvarNovaAtividade(userId, campos, itensForm) {
  const id = uid()
  const enviados = []
  try {
    const linha = await montarLinha(userId, id, campos, itensForm, enviados)
    const { error } = await supabase.from('atividades').insert({ id, autor_id: userId, ...linha })
    if (error) throw error
    return id
  } catch (e) {
    if (enviados.length) await supabase.storage.from(BUCKET).remove(enviados)
    throw e
  }
}

export async function atualizarAtividade(userId, original, campos, itensForm) {
  const enviados = []
  const linha = await montarLinha(userId, original.id, campos, itensForm, enviados)
  const { error } = await supabase.from('atividades').update(linha).eq('id', original.id)
  if (error) { if (enviados.length) await supabase.storage.from(BUCKET).remove(enviados); throw error }
  const manter = new Set([...linha.fotos_antes, ...linha.fotos_depois])
  const antigos = itensSalvos(original).flatMap((it) => [...(it.fotos_antes || []), ...(it.fotos_depois || [])])
  const remover = [...new Set([...antigos, ...(original.fotos_antes || []), ...(original.fotos_depois || [])])].filter((p) => !manter.has(p))
  if (remover.length) await supabase.storage.from(BUCKET).remove(remover)
}

export async function excluirAtividade(at) {
  const { error } = await supabase.from('atividades').delete().eq('id', at.id)
  if (error) throw error
  const fotos = [...new Set([...(at.fotos_antes || []), ...(at.fotos_depois || []), ...itensSalvos(at).flatMap((it) => [...(it.fotos_antes || []), ...(it.fotos_depois || [])])])]
  if (fotos.length) await supabase.storage.from(BUCKET).remove(fotos)
}

export async function melhorarTexto(payload) {
  const { data, error } = await supabase.functions.invoke('melhorar-texto', { body: payload })
  if (error) {
    let msg = error.message
    try { msg = (await error.context.json()).erro || msg } catch { /* sem corpo */ }
    throw new Error(msg)
  }
  if (data?.erro) throw new Error(data.erro)
  return data
}

export async function adminUsuarios(acao, params = {}) {
  const { data, error } = await supabase.functions.invoke('admin-usuarios', { body: { acao, ...params } })
  if (error) {
    let msg = error.message
    try { msg = (await error.context.json()).erro || msg } catch { /* sem corpo */ }
    throw new Error(msg)
  }
  if (data?.erro) throw new Error(data.erro)
  return data
}

// Planilha com todas as atividades (abre no Excel; separador ";" e BOM para acentos)
export function gerarCSV(lista) {
  const col = ['Data', 'Supervisão', 'Estação', 'Local', 'Tipo', 'Título', 'Itens', 'O que foi feito', 'Técnico', 'Fotos antes', 'Fotos depois', 'Cadastrado em']
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const linhas = lista.map((a) => [
    a.data_execucao, a.supervisao || '', a.estacao, a.local, a.tipo, a.titulo,
    itensSalvos(a).map((it, i) => it.nome || `Item ${i + 1}`).join(' | '),
    itensSalvos(a).flatMap((it) => it.bullets || []).join(' '),
    a.autor?.nome || '', (a.fotos_antes || []).length, (a.fotos_depois || []).length, (a.criado_em || '').slice(0, 10),
  ].map(esc).join(';'))
  return '﻿' + [col.map(esc).join(';'), ...linhas].join('\r\n')
}

export function baixarArquivo(conteudo, nome, tipo = 'application/octet-stream') {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = nome
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
