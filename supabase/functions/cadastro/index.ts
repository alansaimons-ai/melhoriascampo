// Supabase Edge Function: cadastro
// Autocadastro de técnicos. Só aceita e-mail do domínio da V.tal e sempre cria o perfil "tecnico".
// Outros e-mails continuam sendo cadastrados pelo admin (tela Usuários).
// Publicada com verify_jwt = false (quem se cadastra ainda não tem login).
import { createClient } from 'npm:@supabase/supabase-js@2'

const DOMINIOS_PERMITIDOS = ['vtal.com']

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ erro: 'Método não permitido.' }, 405)
  try {
    const { nome, email, senha, supervisao } = await req.json()
    const sup = String(supervisao || '').toUpperCase()
    const mail = String(email || '').trim().toLowerCase()
    const nomeLimpo = String(nome || '').trim().replace(/\s+/g, ' ').slice(0, 80)

    if (nomeLimpo.length < 3) return json({ erro: 'Informe seu nome completo.' }, 400)
    if (!/^[^\s@]+@[^\s@]+$/.test(mail)) return json({ erro: 'E-mail inválido.' }, 400)
    const dominio = mail.split('@')[1]
    if (!DOMINIOS_PERMITIDOS.includes(dominio)) {
      return json({ erro: `O autocadastro é só para e-mails @${DOMINIOS_PERMITIDOS.join(' ou @')}. Para outros e-mails, peça ao administrador da ferramenta.` }, 403)
    }
    if (String(senha || '').length < 8) return json({ erro: 'A senha precisa ter no mínimo 8 caracteres.' }, 400)
    if (!['SP', 'RJ'].includes(sup)) return json({ erro: 'Escolha sua supervisão: SP ou RJ.' }, 400)

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data, error } = await admin.auth.admin.createUser({
      email: mail, password: senha, email_confirm: true,
      user_metadata: { nome: nomeLimpo, role: 'tecnico', app: 'melhorias', supervisao: sup },
    })

    if (error) {
      // E-mail já tem login neste projeto (ex.: outro sistema): libera o acesso, sem trocar a senha.
      const existente = await buscarPorEmail(admin, mail)
      if (!existente) return json({ erro: 'Não foi possível criar a conta: ' + error.message }, 400)
      const { data: perfil } = await admin.from('profiles').select('id').eq('id', existente.id).maybeSingle()
      if (perfil) return json({ erro: 'Este e-mail já tem cadastro. Use “Entrar” com a sua senha.' }, 409)
      await admin.from('profiles').insert({ id: existente.id, email: mail, nome: nomeLimpo, role: 'tecnico', supervisao: sup })
      return json({ ok: true, existente: true, aviso: 'Este e-mail já tinha login na V.tal. Acesso liberado: entre com a senha que você já usa.' })
    }

    // Garante o perfil como técnico (nunca promove a admin por aqui)
    await admin.from('profiles').upsert({ id: data.user.id, email: mail, nome: nomeLimpo, role: 'tecnico', supervisao: sup }, { onConflict: 'id', ignoreDuplicates: true })
    return json({ ok: true })
  } catch (e) {
    return json({ erro: 'Erro ao cadastrar: ' + (e as Error).message }, 500)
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
