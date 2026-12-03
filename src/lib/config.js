// Configurações editáveis da ferramenta

export const TIPOS_ATIVIDADE = [
  'Melhoria de estação',
  'Organização de rack',
  'Limpeza e desmobilização',
  'Manutenção preventiva',
  'Manutenção corretiva',
  'Instalação',
  'Transporte de material',
  'Retirada de equipamentos',
  'Outros',
]

// Autocadastro de técnicos: só este domínio de e-mail (o servidor também confere).
// Outros e-mails são cadastrados pelo admin na tela Usuários.
export const DOMINIO_AUTOCADASTRO = 'vtal.com'

// Supervisões da gerência. Técnico vê só a sua; admin vê todas.
export const SUPERVISOES = ['SP', 'RJ']
export const NOME_SUPERVISAO = { SP: 'Supervisão SP', RJ: 'Supervisão RJ' }

// Até 2 fotos de antes e 2 de depois cabem em um slide único.
// Acima disso a atividade vira 3 slides: capa + antes + depois.
export const LIMITE_SLIDE_UNICO = 2
export const MAX_FOTOS_POR_LADO = 6

// Cores da marca (Guia de marca V.tal, v2.0)
export const CORES = {
  amarelo: '#FFD919',
  amareloEscuro: '#694A00',
  preto: '#000000',
  branco: '#FFFFFF',
  cinzaEscuro2: '#2E2D39',
  cinzaEscuro1: '#514F66',
  cinzaMedio: '#C2C6D6',
  cinzaClaro: '#F4F5F9',
  cinzaClaro2: '#DCDFE9',
}

export const TEMAS = {
  escuro: {
    bg: CORES.cinzaEscuro2, fg: CORES.branco, sub: CORES.cinzaMedio,
    card: 'rgba(255,255,255,0.06)', cardBorda: 'rgba(255,255,255,0.12)', ponto: 'rgba(194,198,214,0.10)',
    kicker: CORES.amarelo, destaque: CORES.amarelo, pilulaAntes: CORES.cinzaEscuro1, logo: 'branco',
    // valores sólidos usados no PowerPoint
    cardSolido: '3A3946', cardBordaSolida: '4E4D5B',
  },
  claro: {
    bg: CORES.cinzaClaro, fg: CORES.cinzaEscuro2, sub: CORES.cinzaEscuro1,
    card: '#FFFFFF', cardBorda: CORES.cinzaClaro2, ponto: 'rgba(81,79,102,0.10)',
    kicker: CORES.amareloEscuro, destaque: CORES.cinzaEscuro2, pilulaAntes: CORES.cinzaEscuro2, logo: 'preto',
    cardSolido: 'FFFFFF', cardBordaSolida: 'DCDFE9',
  },
}
