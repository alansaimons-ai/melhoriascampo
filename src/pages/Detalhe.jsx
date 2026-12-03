import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { obterAtividade, comFotos, excluirAtividade } from '../lib/atividades'
import { planejarSlides, formatarData, itensDe } from '../lib/layout'
import { useAuth } from '../lib/auth'
import SlidePreview from '../components/SlidePreview'
import Downloads from '../components/Downloads'

export default function Detalhe() {
  const { id } = useParams()
  const [q] = useSearchParams()
  const { isAdmin } = useAuth()
  const nav = useNavigate()
  const [at, setAt] = useState(null)
  const [tema, setTema] = useState('escuro')
  const [erro, setErro] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const [excluindo, setExcluindo] = useState(false)

  useEffect(() => {
    obterAtividade(id).then(comFotos).then((a) => { setAt(a); setTema(a.tema || 'escuro') }).catch((e) => setErro(e.message))
  }, [id])

  async function excluir() {
    setExcluindo(true)
    try { await excluirAtividade(at); nav('/') } catch (e) { setErro(e.message); setExcluindo(false); setConfirmar(false) }
  }

  if (erro) return <main className="pagina"><div className="aviso erro">{erro}</div></main>
  if (!at) return <div className="carregando"><span className="spin" /></div>
  const paginas = planejarSlides(at)

  return (
    <main className="pagina">
      <div className="cab">
        <div>
          <div className="kicker">{at.tipo}</div>
          <h1>{at.titulo}<span className="p">.</span></h1>
          <p><span className="chip-sup">{at.supervisao || 'SP'}</span> {at.estacao}{at.local ? ` · ${at.local}` : ''} · {formatarData(at.data_execucao)} · por {at.autor_nome}</p>
        </div>
        <Link to="/" className="btn">← Biblioteca</Link>
      </div>

      {q.get('nova') && <div className="aviso ok" style={{ marginBottom: 20 }}>Atividade salva na biblioteca. Escolha o formato ao lado para baixar.</div>}

      <div className="lado">
        <div className="previas">
          {paginas.map((p, i) => <SlidePreview key={i} atividade={at} tema={tema} pagina={p} numero={i + 1} total={paginas.length} />)}
        </div>
        <aside className="painel">
          <div className="vidro">
            <h2>Baixar</h2>
            <p className="sub">{paginas.length === 1 ? '1 slide' : `${paginas.length} slides`}{itensDe(at).length > 1 ? ` · ${itensDe(at).length} itens` : ''} · baixe de novo quando quiser</p>
            <div className="seg" style={{ marginBottom: 14 }}>
              <button className={tema === 'escuro' ? 'on' : ''} onClick={() => setTema('escuro')}>Fundo escuro</button>
              <button className={tema === 'claro' ? 'on' : ''} onClick={() => setTema('claro')}>Fundo claro</button>
            </div>
            <Downloads atividades={[at]} tema={tema} />
          </div>
          {at.descricao_original && (
            <div className="vidro">
              <h2 style={{ fontSize: 16 }}>Relato original do técnico</h2>
              <p className="sub" style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{at.descricao_original}</p>
            </div>
          )}
          {isAdmin && (
            <div className="vidro">
              <h2 style={{ fontSize: 16, marginBottom: 12 }}>Administração</h2>
              <div className="acoes">
                <Link className="btn" to={`/atividade/${at.id}/editar`}>Editar</Link>
                <button className="btn perigo" onClick={() => setConfirmar(true)}>Excluir</button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {confirmar && (
        <div className="modal-fundo" onClick={() => !excluindo && setConfirmar(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Excluir atividade?</h2>
            <p>“{at.titulo}” e suas {itensDe(at).reduce((n, it) => n + it.fotosAntes.length + it.fotosDepois.length, 0)} fotos serão apagadas de forma permanente. Não é possível desfazer.</p>
            <div className="acoes" style={{ marginTop: 18, justifyContent: 'flex-end' }}>
              <button className="btn" disabled={excluindo} onClick={() => setConfirmar(false)}>Cancelar</button>
              <button className="btn perigo" disabled={excluindo} onClick={excluir}>{excluindo ? <span className="spin" /> : 'Excluir definitivamente'}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
