import { useState } from 'react'
import { planejarSlides } from '../lib/layout'
import SlidePreview from '../components/SlidePreview'
import Downloads from '../components/Downloads'

// Página de demonstração (não precisa de login): mostra os modelos de slide
// com fotos de exemplo e permite testar os downloads.
const f = (n) => `/demo/${n}.jpg`

export const EXEMPLOS = [
  {
    id: 'ex1', tipo: 'Organização de rack', titulo: 'Reorganização do cabeamento óptico no bastidor',
    estacao: 'SPO-GUA', local: 'Sala 1', data_execucao: '2026-11-26', autor_nome: 'Técnico de exemplo',
    bullets: ['Separamos os cordões ópticos soltos em feixes por destino.', 'Instalamos conduítes corrugados na saída superior do bastidor.', 'Amarração com velcro, sem abraçadeira rígida, para preservar a fibra.', 'Acesso frontal às bandejas do DIO liberado para manutenção.'],
    legenda_antes: 'Cordões soltos na frente das bandejas', legenda_depois: 'Feixes guiados por conduíte', destaques: [],
    fotosAntes: [f('A1')], fotosDepois: [f('D1')], tema: 'escuro',
  },
  {
    id: 'ex2', tipo: 'Limpeza e desmobilização', titulo: 'Desocupação e limpeza da sala técnica',
    estacao: 'SPO-GUA', local: 'Sala 3', data_execucao: '2026-11-26', autor_nome: 'Técnico de exemplo',
    bullets: ['Retiramos equipamentos desativados, caixas e sobras de cabos.', 'Descartamos os materiais conforme o procedimento de resíduos.', 'Sala liberada e piso limpo para novas instalações.'],
    legenda_antes: 'Equipamentos e caixas acumulados', legenda_depois: 'Sala limpa e liberada',
    destaques: [{ valor: '2', rotulo: 'ambientes liberados' }],
    fotosAntes: [f('A2a'), f('A2b')], fotosDepois: [f('D2a'), f('D2b')], tema: 'claro',
  },
  {
    id: 'ex3', tipo: 'Melhoria de estação', titulo: 'Retirada de réguas e bastidores sem uso',
    estacao: 'SPO-GUA', local: 'Salas 1 e 3', data_execucao: '2026-11-20', autor_nome: 'Técnico de exemplo',
    bullets: ['Desinstalamos 46 bastidores e 184 réguas na sala 1.', 'Retiramos materiais e sobras de cabos das salas.', 'Espaço liberado para novas instalações.'],
    legenda_antes: 'Salas ocupadas por estruturas sem uso', legenda_depois: 'Salas desocupadas',
    destaques: [{ valor: '46', rotulo: 'bastidores retirados' }, { valor: '184', rotulo: 'réguas retiradas' }],
    fotosAntes: [f('A2a'), f('A2b'), f('A1'), f('A2b'), f('A2a')], fotosDepois: [f('D2a'), f('D2b'), f('D1'), f('D2b'), f('D2a')], tema: 'escuro',
  },
  {
    id: 'ex4', tipo: 'Limpeza e desmobilização', titulo: 'Limpeza e organização da estação',
    estacao: 'SPO-GUA', local: 'Salas 1 e 3', data_execucao: '2026-11-26', autor_nome: 'Técnico de exemplo',
    destaques: [{ valor: '3', rotulo: 'pontos tratados' }], tema: 'escuro',
    itens: [
      { nome: 'Bastidor 12 · Sala 1', bullets: ['Separamos os cordões ópticos por destino.', 'Instalamos conduítes na saída superior.'], legenda_antes: 'Cordões soltos', legenda_depois: 'Feixes organizados', fotosAntes: [f('A1')], fotosDepois: [f('D1')] },
      { nome: 'Sala técnica 3 · lado A', bullets: ['Retiramos equipamentos desativados.', 'Descartamos caixas e sobras de cabos.'], legenda_antes: 'Equipamentos acumulados', legenda_depois: 'Área liberada', fotosAntes: [f('A2a')], fotosDepois: [f('D2a')] },
      { nome: 'Sala técnica 3 · lado B', bullets: ['Limpamos o piso e liberamos a passagem.'], legenda_antes: 'Caixas e cabos no chão', legenda_depois: 'Sala limpa', fotosAntes: [f('A2b')], fotosDepois: [f('D2b')] },
    ],
  },
]

export default function Demo() {
  const [i, setI] = useState(0)
  const [tema, setTema] = useState(EXEMPLOS[0].tema)
  const at = EXEMPLOS[i]
  const paginas = planejarSlides(at)
  return (
    <main className="pagina">
      <div className="cab">
        <div>
          <div className="kicker">Demonstração</div>
          <h1>Modelos de slide<span className="p">.</span></h1>
          <p>Exemplos com fotos reais. Nada aqui é salvo.</p>
        </div>
        <div className="seg seg-3" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
          {['1 + 1 fotos', '2 + 2 fotos', '5 + 5 fotos', '3 itens'].map((r, k) => (
            <button key={k} className={i === k ? 'on' : ''} onClick={() => { setI(k); setTema(EXEMPLOS[k].tema) }}>{r}</button>
          ))}
        </div>
      </div>
      <div className="lado">
        <div className="previas">
          {paginas.map((p, k) => <SlidePreview key={`${i}-${k}`} atividade={at} tema={tema} pagina={p} numero={k + 1} total={paginas.length} />)}
        </div>
        <aside className="painel">
          <div className="vidro">
            <h2>Baixar exemplo</h2>
            <p className="sub">{paginas.length === 1 ? '1 slide' : `${paginas.length} slides`}</p>
            <div className="seg" style={{ marginBottom: 14 }}>
              <button className={tema === 'escuro' ? 'on' : ''} onClick={() => setTema('escuro')}>Fundo escuro</button>
              <button className={tema === 'claro' ? 'on' : ''} onClick={() => setTema('claro')}>Fundo claro</button>
            </div>
            <Downloads atividades={[at]} tema={tema} />
          </div>
        </aside>
      </div>
    </main>
  )
}
