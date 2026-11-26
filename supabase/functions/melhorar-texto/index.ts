// Supabase Edge Function: melhorar-texto
// Recebe a descrição escrita pelo técnico e devolve título, bullets e legendas
// reescritos no tom de voz da V.tal, usando a API da Anthropic (Claude).
//
// Segredos necessários (supabase secrets set ...):
//   ANTHROPIC_API_KEY   chave da API da Anthropic
//   ANTHROPIC_MODEL     opcional, padrão "claude-sonnet-5-5"

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const SISTEMA = `Você é redator técnico da V.tal, empresa de infraestrutura de telecomunicações.
Sua tarefa: transformar o relato de um técnico de campo em um texto curto e claro para um slide de "antes e depois".

Tom de voz da V.tal:
- Direto ao ponto: frases curtas, o mais importante primeiro, sem rodeios.
- Usa a primeira pessoa do plural ("retiramos", "organizamos").
- Não omite informação técnica relevante, mas explica de forma simples.
- Profissional, sem gírias, sem exageros, sem emojis.

Regras:
- NUNCA invente números, quantidades, nomes ou fatos que não estejam no relato.
- Corrija ortografia e padronize termos técnicos (ex.: DIO, bastidor, cordão óptico, régua, eletrocalha).
- Escreva em português do Brasil, com acentuação correta e sem caixa alta desnecessária.

Responda SOMENTE com um JSON válido, sem texto antes ou depois, neste formato:
{
  "titulo": "até 55 caracteres, descreve a melhoria (sem ponto final)",
  "bullets": ["3 a 5 frases, cada uma com até 110 caracteres, terminando com ponto"],
  "legenda_antes": "até 45 caracteres, descreve a situação encontrada",
  "legenda_depois": "até 45 caracteres, descreve o resultado",
  "destaques": [{"valor": "número curto", "rotulo": "até 25 caracteres"}]
}
"destaques" só deve ter itens se o relato trouxer números concretos (no máximo 3); caso contrário use [].`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const { descricao, tipo, estacao, local, titulo } = await req.json()
    if (!descricao || String(descricao).trim().length < 10) {
      return json({ erro: 'Descreva a atividade com um pouco mais de detalhe.' }, 400)
    }
    const key = Deno.env.get('ANTHROPIC_API_KEY')
    if (!key) return json({ erro: 'ANTHROPIC_API_KEY não configurada no Supabase.' }, 500)

    const usuario = `Tipo de atividade: ${tipo || '-'}
Estação: ${estacao || '-'}  Local: ${local || '-'}
Título sugerido pelo técnico: ${titulo || '-'}

Relato do técnico:
"""${String(descricao).slice(0, 4000)}"""`

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('ANTHROPIC_MODEL') || 'claude-sonnet-5-5',
        max_tokens: 1200,
        system: SISTEMA,
        messages: [{ role: 'user', content: usuario }],
      }),
    })
    if (!r.ok) return json({ erro: 'Falha ao consultar a IA: ' + (await r.text()).slice(0, 300) }, 502)
    const data = await r.json()
    const texto = (data.content || []).map((c: { text?: string }) => c.text || '').join('')
    const ini = texto.indexOf('{'), fim = texto.lastIndexOf('}')
    const out = JSON.parse(texto.slice(ini, fim + 1))
    return json({
      titulo: String(out.titulo || '').slice(0, 70),
      bullets: (out.bullets || []).slice(0, 5).map((b: string) => String(b).slice(0, 160)),
      legenda_antes: String(out.legenda_antes || '').slice(0, 60),
      legenda_depois: String(out.legenda_depois || '').slice(0, 60),
      destaques: (out.destaques || []).slice(0, 3),
    })
  } catch (e) {
    return json({ erro: 'Erro ao processar: ' + (e as Error).message }, 500)
  }
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } })
}
