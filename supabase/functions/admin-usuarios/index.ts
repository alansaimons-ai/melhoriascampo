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
      const role = p.role === 'admin' ? 'admin' : 'tecnico'
      const supervisao = ['SP', 'RJ'].includes(p.supervisao) ? p.supervisao : null
      if (role === 'tecnico' && !supervisao) return json({ erro: 'Escolha a supervisão do técnico (SP ou RJ).' }, 400)
      const email = String(p.email).trim().toLowerCase()
      const { data, error } = await admin.auth.admin.createUser({
        email, password: p.senha, email_confirm: true,
        user_metadata: { nome: p.nome || '', role, app: 'melhorias', supervisao },
      })
      let userId = data?.user?.id
      let aviso = ''
      if (error) {
        // O e-mail já tem login neste projeto (ex.: outro sistema). Só libera o acesso a esta ferramenta.
        const existente = await buscarPorEmail(admin, email)
        if (!existente) throw error
        userId = existente.id
        aviso = 'Este e-mail já tinha login neste projeto. O acesso foi liberado e a pessoa entra com a senha que já usa (a senha informada não foi aplicada).'
      }
      await admin.from('profiles').upsert({ id: userId, email, nome: p.nome || '', role, supervisao })
      return json({ ok: true, aviso })
    }

    if (acao === 'atualizar') {
      if (!p.id) return json({ erro: 'Usuário não informado.' }, 400)
      if (p.senha) {
        if (p.senha.length < 8) return json({ erro: 'A senha precisa ter no mínimo 8 caracteres.' }, 400)
        const { error } = await admin.auth.admin.updateUserById(p.id, { password: p.senha })
        if (error) throw error
      }
      const mud: Record<string, string | null> = {}
      if (p.nome !== undefined) mud.nome = p.nome
      if (p.role) mud.role = p.role === 'admin' ? 'admin' : 'tecnico'
      if (p.supervisao !== undefined) {
        if (p.supervisao !== null && !['SP', 'RJ'].includes(p.supervisao)) return json({ erro: 'Supervisão inválida.' }, 400)
        mud.supervisao = p.supervisao
      }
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
      // Remove o acesso a esta ferramenta. O login só é apagado se foi criado por ela
      // (assim não afeta quem também usa outro sistema no mesmo projeto).
      const { error: e1 } = await admin.from('profiles').delete().eq('id', p.id)
      if (e1) throw e1
      const { data: alvo } = await admin.auth.admin.getUserById(p.id)
      if (alvo?.user?.user_metadata?.app === 'melhorias') {
        const { error } = await admin.auth.admin.deleteUser(p.id)
        if (error) throw error
      }
      return json({ ok: true })
    }

    return json({ erro: 'Ação desconhecida.' }, 400)
  } catch (e) {
    return json({ erro: (e as Error).message }, 500)
  }
})

async function buscarPorEmail(admin: ReturnType<typeof createClient>, email: string) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error || !data?.users?.length) return null
    const achou = data.users.find((x) => (x.email || '').toLowerCase() === email)
    if (achou) return achou
    if (data.users.length < 200) return null
  }
  return null
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } })
}
