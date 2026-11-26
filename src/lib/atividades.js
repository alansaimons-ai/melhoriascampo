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

// Junta os dados do banco com as URLs das fotos, no formato que o Slide usa.
export async function comFotos(at) {
  const [fotosAntes, fotosDepois] = await Promise.all([urlsAssinadas(at.fotos_antes || []), urlsAssinadas(at.fotos_depois || [])])
  return { ...at, autor_nome: at.autor?.nome || '', fotosAntes, fotosDepois }
}

async function enviarFotos(userId, atividadeId, lado, itens) {
  const paths = []
  for (const [i, it] of itens.entries()) {
    if (it.path) { paths.push(it.path); continue }
    const path = `${userId}/${atividadeId}/${lado}-${Date.now()}-${i}.jpg`
    const { error } = await supabase.storage.from(BUCKET).upload(path, it.blob, { contentType: 'image/jpeg', upsert: false })
    if (error) throw new Error('Falha ao enviar foto: ' + error.message)
    paths.push(path)
  }
  return paths
}

const CAMPOS = ['titulo', 'tipo', 'estacao', 'local', 'data_execucao', 'descricao_original', 'bullets', 'legenda_antes', 'legenda_depois', 'destaques', 'tema']
const limpar = (c) => Object.fromEntries(CAMPOS.map((k) => [k, c[k]]))

// itens de foto: { path } para fotos já salvas, { blob } para fotos novas
export async function salvarNovaAtividade(userId, campos, antes, depois) {
  const id = uid()
  let enviados = []
  try {
    const fotos_antes = await enviarFotos(userId, id, 'antes', antes)
    enviados = [...fotos_antes]
    const fotos_depois = await enviarFotos(userId, id, 'depois', depois)
    enviados = [...enviados, ...fotos_depois]
    const { error } = await supabase.from('atividades').insert({ id, autor_id: userId, ...limpar(campos), fotos_antes, fotos_depois })
    if (error) throw error
    return id
  } catch (e) {
    if (enviados.length) await supabase.storage.from(BUCKET).remove(enviados)
    throw e
  }
}

export async function atualizarAtividade(userId, original, campos, antes, depois) {
  const fotos_antes = await enviarFotos(userId, original.id, 'antes', antes)
  const fotos_depois = await enviarFotos(userId, original.id, 'depois', depois)
  const { error } = await supabase.from('atividades').update({ ...limpar(campos), fotos_antes, fotos_depois }).eq('id', original.id)
  if (error) throw error
  const manter = new Set([...fotos_antes, ...fotos_depois])
  const remover = [...(original.fotos_antes || []), ...(original.fotos_depois || [])].filter((p) => !manter.has(p))
  if (remover.length) await supabase.storage.from(BUCKET).remove(remover)
}

export async function excluirAtividade(at) {
  const { error } = await supabase.from('atividades').delete().eq('id', at.id)
  if (error) throw error
  const fotos = [...(at.fotos_antes || []), ...(at.fotos_depois || [])]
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
  const col = ['Data', 'Estação', 'Local', 'Tipo', 'Título', 'O que foi feito', 'Técnico', 'Fotos antes', 'Fotos depois', 'Cadastrado em']
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const linhas = lista.map((a) => [
    a.data_execucao, a.estacao, a.local, a.tipo, a.titulo, (a.bullets || []).join(' '),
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
