// Supabase Edge Function: admin-usuarios
// Permite ao admin listar, criar, editar e excluir usuários pela própria ferramenta.
// Usa a service role key (disponível automaticamente nas Edge Functions).
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // Confere se quem chamou é admin
    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '')
    const { data: u } = await admin.auth.getUser(token)
    if (!u?.user) return json({ erro: 'Sessão inválida.' }, 401)
    const { data: perfil } = await admin.from('profiles').select('role').eq('id', u.user.id).single()
    if (perfil?.role !== 'admin') return json({ erro: 'Apenas administradores.' }, 403)

    const { acao, ...p } = await req.json()

    if (acao === 'listar') {
      const { data, error } = await admin.from('profiles').select('*').order('nome')
      if (error) throw error
      return json({ usuarios: data })
    }

    if (acao === 'criar') {
      if (!p.email || !p.senha || p.senha.length < 8) return json({ erro: 'Informe e-mail e senha (mínimo 8 caracteres).' }, 400)
      const { data, error } = await admin.auth.admin.createUser({
        email: p.email, password: p.senha, email_confirm: true,
        user_metadata: { nome: p.nome || '', role: p.role === 'admin' ? 'admin' : 'tecnico' },
      })
      if (error) throw error
      // garante o perfil mesmo se o trigger já existir com outro papel
      await admin.from('profiles').upsert({ id: data.user.id, email: p.email, nome: p.nome || '', role: p.role === 'admin' ? 'admin' : 'tecnico' })
      return json({ ok: true })
    }

    if (acao === 'atualizar') {
      if (!p.id) return json({ erro: 'Usuário não informado.' }, 400)
      if (p.senha) {
        if (p.senha.length < 8) return json({ erro: 'A senha precisa ter no mínimo 8 caracteres.' }, 400)
        const { error } = await admin.auth.admin.updateUserById(p.id, { password: p.senha })
        if (error) throw error
      }
      const mud: Record<string, string> = {}
      if (p.nome !== undefined) mud.nome = p.nome
      if (p.role) mud.role = p.role === 'admin' ? 'admin' : 'tecnico'
      if (Object.keys(mud).length) {
        if (p.id === u.user.id && mud.role === 'tecnico') return json({ erro: 'Você não pode remover seu próprio acesso de admin.' }, 400)
        const { error } = await admin.from('profiles').update(mud).eq('id', p.id)
        if (error) throw error
      }
      return json({ ok: true })
    }

    if (acao === 'excluir') {
      if (p.id === u.user.id) return json({ erro: 'Você não pode excluir o próprio usuário.' }, 400)
      const { count } = await admin.from('atividades').select('id', { count: 'exact', head: true }).eq('autor_id', p.id)
      if (count && count > 0) return json({ erro: `Este usuário tem ${count} atividade(s) cadastrada(s). Mude o papel ou troque a senha em vez de excluir.` }, 400)
      const { error } = await admin.auth.admin.deleteUser(p.id)
      if (error) throw error
      return json({ ok: true })
    }

    return json({ erro: 'Ação desconhecida.' }, 400)
  } catch (e) {
    return json({ erro: (e as Error).message }, 500)
  }
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } })
}
