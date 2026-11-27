// Organização do texto SEM IA (gratuito, roda no navegador).
// Corrige termos técnicos comuns, acentuação, maiúsculas e pontuação,
// e monta o texto do slide a partir dos campos guiados.

// Correções de termos (minúsculo, sem acento -> forma correta). Edite à vontade.
const TERMOS = [
  [/\bdio(s)?\b/gi, 'DIO$1'], [/\bolt(s)?\b/gi, 'OLT$1'], [/\bdgo(s)?\b/gi, 'DGO$1'], [/\bcto(s)?\b/gi, 'CTO$1'],
  [/\bceo(s)?\b/gi, 'CEO$1'], [/\bpon\b/gi, 'PON'], [/\bgpon\b/gi, 'GPON'], [/\bftth\b/gi, 'FTTH'], [/\bvlan(s)?\b/gi, 'VLAN$1'],
  [/\bqdc\b/gi, 'QDC'], [/\bqgbt\b/gi, 'QGBT'], [/\bnobreak(s)?\b/gi, 'nobreak$1'], [/\bups\b/gi, 'UPS'], [/\bdid(s)?\b/gi, 'DID$1'],
  [/\bfibra(s)? otica(s)?\b/gi, 'fibra$1 óptica$2'], [/\bfibra(s)? ótica(s)?\b/gi, 'fibra$1 óptica$2'],
  [/\bcordao\b/gi, 'cordão'], [/\bcordoes\b/gi, 'cordões'], [/\bcord[aã]o otico\b/gi, 'cordão óptico'], [/\bcord[oõ]es oticos\b/gi, 'cordões ópticos'],
  [/\bregua(s)?\b/gi, 'régua$1'], [/\beletro calha(s)?\b/gi, 'eletrocalha$1'], [/\babracadeira(s)?\b/gi, 'abraçadeira$1'],
  [/\bconduite(s)?\b/gi, 'conduíte$1'], [/\bcabeamento\b/gi, 'cabeamento'], [/\bpatch ?cord(s)?\b/gi, 'patch cord$1'],
  [/\borganizacao\b/gi, 'organização'], [/\bmanutencao\b/gi, 'manutenção'], [/\binstalacao\b/gi, 'instalação'],
  [/\bidentificacao\b/gi, 'identificação'], [/\bretirada\b/gi, 'retirada'], [/\bsubstituicao\b/gi, 'substituição'],
  [/\blimpeza\b/gi, 'limpeza'], [/\bestacao\b/gi, 'estação'], [/\bsala tecnica\b/gi, 'sala técnica'], [/\btecnico(s)?\b/gi, 'técnico$1'],
  [/\bequipamento(s)?\b/gi, 'equipamento$1'], [/\bmaterial(is)?\b/gi, 'material$1'], [/\bnao\b/gi, 'não'], [/\bsaida(s)?\b/gi, 'saída$1'], [/\bpredio(s)?\b/gi, 'prédio$1'], [/\bservico(s)?\b/gi, 'serviço$1'], [/\bvalvula(s)?\b/gi, 'válvula$1'], [/\bbateria(s)?\b/gi, 'bateria$1'], [/\benergia\b/gi, 'energia'], [/\beletrica\b/gi, 'elétrica'], [/\bproximo\b/gi, 'próximo'], [/\barea(s)?\b/gi, 'área$1'], [/\bpadrao\b/gi, 'padrão'], [/\bfixacao\b/gi, 'fixação'], [/\bvedacao\b/gi, 'vedação'], [/\bprotecao\b/gi, 'proteção'], [/\bja\b/gi, 'já'],
  [/\bate\b/gi, 'até'], [/\btambem\b/gi, 'também'], [/\bentao\b/gi, 'então'], [/\bvoce\b/gi, 'você'], [/\bpra\b/gi, 'para'],
  [/\bobs\b\.?/gi, 'Obs.:'], [/\bqtd\b\.?/gi, 'quantidade'], [/\bqtde\b\.?/gi, 'quantidade'], [/\bc\/\s?/gi, 'com '], [/\bs\/\s?/gi, 'sem '],
]


// Siglas que ficam em maiúsculas. Acrescente as da sua área.
const SIGLAS = new Set(['DIO', 'OLT', 'DGO', 'CTO', 'CEO', 'PON', 'GPON', 'FTTH', 'VLAN', 'QDC', 'QGBT', 'UPS', 'DID', 'AC', 'DC', 'TI', 'RJ', 'SP', 'MG', 'BA', 'PE', 'CE', 'RS', 'PR', 'SC', 'DF', 'GO', 'ES', 'PA', 'AM'])

function tudoMaiusculo(s) {
  const letras = s.replace(/[^A-Za-zÀ-ÿ]/g, '')
  return letras.length > 6 && letras === letras.toUpperCase()
}

// Arruma uma frase: espaços, CAIXA ALTA, termos, maiúscula inicial e ponto final.
export function arrumarFrase(frase, { ponto = true } = {}) {
  let s = String(frase || '').replace(/^[\s\-–•*·>]+/, '').replace(/\s+/g, ' ').trim()
  if (!s) return ''
  if (tudoMaiusculo(s)) s = s.toLowerCase()
  else s = s.replace(/(^|[^\wÀ-ÿ-])([A-ZÀ-Ý]{2,})(?=$|[^\wÀ-ÿ-])/g, (t, a, w) => (SIGLAS.has(w) ? t : a + w.toLowerCase())) // palavras GRITADAS
  for (const [re, sub] of TERMOS) s = s.replace(re, sub)
  s = s.replace(/\s+([,.;:!?])/g, '$1').replace(/([,;:])(?=\S)/g, '$1 ')
  s = s.charAt(0).toUpperCase() + s.slice(1)
  if (ponto && !/[.!?]$/.test(s)) s += '.'
  if (!ponto) s = s.replace(/[.;,]+$/, '')
  return s
}

// Quebra um texto livre em frases/itens (por linha, marcador ou ponto final).
export function quebrarEmItens(texto) {
  // (sem lookbehind no regex: compatível com iPhones antigos)
  return String(texto || '')
    .replace(/([.;!?])\s+(?=[A-Za-zÀ-ÿ0-9])/g, '$1\n')
    .split(/\n+/)
    .map((x) => x.trim())
    .filter((x) => x.replace(/[^A-Za-zÀ-ÿ0-9]/g, '').length > 2)
}

// Sugere números em destaque: "46 bastidores", "184 réguas", "120 m de cabo".
export function sugerirDestaques(texto) {
  const achados = []
  const re = /(\d+(?:[.,]\d+)?)\s*(m|km|metros?|un(?:idades?)?)?\s*(?:de\s+)?([A-Za-zÀ-ÿ]{4,}(?:\s+[A-Za-zÀ-ÿ]{3,})?)/g
  let m
  while ((m = re.exec(texto)) && achados.length < 3) {
    const valor = m[1] + (m[2] && /^k?m/i.test(m[2]) ? ` ${m[2].replace(/metros?/i, 'm')}` : '')
    let rotulo = m[3].toLowerCase()
    for (const [r, sub] of TERMOS) rotulo = rotulo.replace(r, sub)
    if (/^(dias?|horas?|anos?|meses|minutos?)\b/.test(rotulo)) continue
    if (!achados.some((a) => a.rotulo === rotulo)) achados.push({ valor, rotulo: rotulo.slice(0, 28) })
  }
  return achados
}

const SOLTAS = /\s+(a|o|as|os|e|ou|de|da|do|das|dos|em|na|no|nas|nos|para|pra|com|sem|por|ao|à|um|uma)$/i
function encurtar(s, max) {
  if (s.length <= max) return s
  let corte = s.slice(0, max + 1).replace(/\s+\S*$/, '')
  // não termina em palavra solta ("... instalação da")
  while (SOLTAS.test(corte)) corte = corte.replace(SOLTAS, '')
  return corte.replace(/[,;:\s]+$/, '')
}

// Monta título, bullets, legendas e destaques a partir dos campos guiados.
export function montarTexto({ titulo, problema, feito, resultado, tipo }) {
  const itensFeito = quebrarEmItens(feito).map((x) => arrumarFrase(x))
  const itensProblema = quebrarEmItens(problema).map((x) => arrumarFrase(x))
  const itensResultado = quebrarEmItens(resultado).map((x) => arrumarFrase(x))

  const bullets = [...itensFeito]
  if (itensResultado[0] && bullets.length < 5) bullets.push(itensResultado[0])
  const finais = bullets.slice(0, 5).map((b) => encurtar(b, 150))

  const tituloFinal = arrumarFrase(titulo, { ponto: false })
    || encurtar(arrumarFrase(itensFeito[0] || tipo || 'Atividade', { ponto: false }), 60)

  return {
    titulo: encurtar(tituloFinal, 70),
    bullets: finais,
    legenda_antes: encurtar(arrumarFrase(itensProblema[0] || '', { ponto: false }), 60),
    legenda_depois: encurtar(arrumarFrase(itensResultado[0] || '', { ponto: false }), 60),
    destaques: sugerirDestaques([feito, resultado].join(' ')),
  }
}

export function juntarRelato({ problema, feito, resultado }) {
  return [
    problema && `Situação encontrada: ${problema.trim()}`,
    feito && `O que foi feito: ${feito.trim()}`,
    resultado && `Resultado: ${resultado.trim()}`,
  ].filter(Boolean).join('\n\n')
}

// Recupera os três campos de um relato salvo (para edição pelo admin).
export function separarRelato(texto = '') {
  const pega = (rotulo) => {
    const m = texto.match(new RegExp(`${rotulo}:\\s*([\\s\\S]*?)(?=\\n\\n(?:Situação encontrada|O que foi feito|Resultado):|$)`))
    return m ? m[1].trim() : ''
  }
  const r = { problema: pega('Situação encontrada'), feito: pega('O que foi feito'), resultado: pega('Resultado') }
  if (!r.problema && !r.feito && !r.resultado) r.feito = texto
  return r
}

