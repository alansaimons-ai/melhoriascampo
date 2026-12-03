import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { listarAtividades, urlsAssinadas, comFotos, gerarCSV, baixarArquivo, itensSalvos } from '../lib/atividades'
import { TIPOS_ATIVIDADE, SUPERVISOES, NOME_SUPERVISAO } from '../lib/config'
import { formatarData } from '../lib/layout'
import { useAuth } from '../lib/auth'
import Downloads from '../components/Downloads'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const nomeMes = (chave) => { const [y, m] = chave.split('-'); return `${MESES[Number(m) - 1]} de ${y}` }

export default function Biblioteca() {
  const { usuario, isAdmin, supervisao: minhaSup } = useAuth()
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  const [capas, setCapas] = useState({})
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState('')
  const [autor, setAutor] = useState('')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [mes, setMes] = useState('')
  const [sup, setSup] = useState('')
  const [fechados, setFechados] = useState(new Set())
  const [sel, setSel] = useState(new Set())
  const [selCompleta, setSelCompleta] = useState(null)

  useEffect(() => {
    listarAtividades().then(setLista).catch((e) => setErro(e.message))
  }, [])

  // Miniaturas: primeira foto de antes e de depois
  useEffect(() => {
    if (!lista?.length) return
    const paths = lista.flatMap((a) => [a.fotos_antes?.[0], a.fotos_depois?.[0]]).filter(Boolean)
    urlsAssinadas(paths).then((urls) => {
      const m = {}; paths.forEach((p, i) => { m[p] = urls[i] }); setCapas(m)
    }).catch(() => {})
  }, [lista])

  const mesesDisponiveis = useMemo(() => [...new Set((lista || []).map((a) => (a.data_execucao || '').slice(0, 7)).filter(Boolean))].sort().reverse(), [lista])
  const autores = useMemo(() => [...new Map((lista || []).map((a) => [a.autor_id, a.autor?.nome || a.autor?.email])).entries()], [lista])

  const filtrada = useMemo(() => (lista || []).filter((a) => {
    const txt = `${a.titulo} ${a.estacao} ${a.local} ${a.autor?.nome || ''} ${(a.bullets || []).join(' ')} ${itensSalvos(a).map((it) => it.nome).join(' ')}`.toLowerCase()
    if (busca && !txt.includes(busca.toLowerCase())) return false
    if (tipo && a.tipo !== tipo) return false
    if (autor === 'eu' && a.autor_id !== usuario.id) return false
    if (autor && autor !== 'eu' && a.autor_id !== autor) return false
    if (de && a.data_execucao < de) return false
    if (ate && a.data_execucao > ate) return false
    if (mes && !(a.data_execucao || '').startsWith(mes)) return false
    if (sup && (a.supervisao || 'SP') !== sup) return false
    return true
  }), [lista, busca, tipo, autor, de, ate, mes, sup, usuario.id])

  // Classificação mensal: grupos por mês de execução, do mais recente para o mais antigo
  const grupos = useMemo(() => {
    const m = new Map()
    for (const a of filtrada) {
      const k = (a.data_execucao || '').slice(0, 7) || 'sem-data'
      if (!m.has(k)) m.set(k, [])
      m.get(k).push(a)
    }
    return [...m.entries()].sort((x, y) => (x[0] < y[0] ? 1 : -1)).map(([chave, itens]) => {
      const porTipo = {}
      itens.forEach((a) => { porTipo[a.tipo] = (porTipo[a.tipo] || 0) + 1 })
      const tecnicos = new Set(itens.map((a) => a.autor_id)).size
      const porSup = SUPERVISOES.map((s) => [s, itens.filter((a) => (a.supervisao || 'SP') === s).length]).filter(([, n]) => n)
      return { chave, itens, porTipo: Object.entries(porTipo).sort((x, y) => y[1] - x[1]), tecnicos, porSup }
    })
  }, [filtrada])
  const alternarMes = (k) => setFechados((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })
  const selecionarMes = (itens) => setSel((s) => {
    const n = new Set(s)
    const todos = itens.every((a) => n.has(a.id))
    itens.forEach((a) => (todos ? n.delete(a.id) : n.add(a.id)))
    return n
  })

  // Carrega as fotos das selecionadas para exportação em lote
  useEffect(() => {
    setSelCompleta(null)
    if (!sel.size) return
    const escolhidas = (lista || []).filter((a) => sel.has(a.id))
    Promise.all(escolhidas.map(comFotos)).then(setSelCompleta).catch((e) => setErro(e.message))
  }, [sel, lista])

  const alternar = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

  return (
    <main className="pagina">
      <div className="cab">
        <div>
          <div className="kicker">Biblioteca</div>
          <h1>Atividades registradas<span className="p">.</span></h1>
          <p>{isAdmin ? 'Todas as supervisões' : NOME_SUPERVISAO[minhaSup]} · {lista ? `${filtrada.length} de ${lista.length} atividade(s)` : 'Carregando...'}</p>
        </div>
        <div className="acoes">
          <button className="btn" disabled={!filtrada.length} onClick={() => baixarArquivo(gerarCSV(filtrada), `atividades_${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')}>Baixar planilha (CSV)</button>
          <Link to="/nova" className="btn pri">+ Nova atividade</Link>
        </div>
      </div>

      <div className="filtros">
        <label className="campo campo-busca"><input type="search" placeholder="Buscar por título, estação, técnico..." value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        <label className="campo"><select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos os tipos</option>{TIPOS_ATIVIDADE.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="campo"><select value={autor} onChange={(e) => setAutor(e.target.value)}><option value="">Todos os técnicos</option><option value="eu">Minhas atividades</option>{autores.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        {isAdmin && (
          <label className="campo"><select value={sup} onChange={(e) => setSup(e.target.value)}><option value="">SP e RJ</option>{SUPERVISOES.map((s) => <option key={s} value={s}>{NOME_SUPERVISAO[s]}</option>)}</select></label>
        )}
        <label className="campo"><select value={mes} onChange={(e) => setMes(e.target.value)}><option value="">Todos os meses</option>{mesesDisponiveis.map((k) => <option key={k} value={k}>{nomeMes(k)}</option>)}</select></label>
        <label className="campo campo-data"><span>De</span><input type="date" value={de} onChange={(e) => setDe(e.target.value)} /></label>
        <label className="campo campo-data"><span>Até</span><input type="date" value={ate} onChange={(e) => setAte(e.target.value)} /></label>
      </div>

      {erro && <div className="aviso erro">{erro}</div>}
      {lista && !filtrada.length && (
        <div className="vazio vidro">
          <h2 style={{ marginBottom: 8 }}>Nenhuma atividade encontrada</h2>
          <p>{lista.length ? 'Ajuste os filtros acima.' : 'Cadastre a primeira atividade para começar a biblioteca.'}</p>
        </div>
      )}

      {grupos.map((g) => (
        <section key={g.chave} className="grupo-mes">
          <div className="grupo-cab">
            <button className="grupo-titulo" onClick={() => alternarMes(g.chave)} aria-expanded={!fechados.has(g.chave)}>
              <span className={`seta ${fechados.has(g.chave) ? '' : 'aberta'}`}>›</span>
              <h2>{g.chave === 'sem-data' ? 'Sem data' : nomeMes(g.chave)}</h2>
            </button>
            <div className="grupo-resumo">
              <b>{g.itens.length}</b> atividade(s) · {g.tecnicos} técnico(s)
              {isAdmin && <span className="grupo-tipos">{g.porSup.map(([s, n]) => <span key={s} className="chip-sup">{s} <b>{n}</b></span>)}</span>}
              <span className="grupo-tipos">{g.porTipo.map(([t, n]) => <span key={t} className="chip-tipo">{t} <b>{n}</b></span>)}</span>
            </div>
            <button className="btn peq" onClick={() => selecionarMes(g.itens)}>
              {g.itens.every((a) => sel.has(a.id)) ? 'Desmarcar o mês' : 'Selecionar o mês'}
            </button>
          </div>
          {!fechados.has(g.chave) && (
      <div className="cards">
        {g.itens.map((a) => (
          <Link key={a.id} to={`/atividade/${a.id}`} className={`card-at ${sel.has(a.id) ? 'sel' : ''}`}>
            <div className="fotos">
              <div>{capas[a.fotos_antes?.[0]] && <img src={capas[a.fotos_antes[0]]} alt="" />}<span className="pill-a">ANTES</span></div>
              <div>{capas[a.fotos_depois?.[0]] && <img src={capas[a.fotos_depois[0]]} alt="" />}<span className="pill-d">DEPOIS</span></div>
            </div>
            <div className="info">
              <div className="tipo">{isAdmin && <span className="chip-sup mini">{a.supervisao || 'SP'}</span>}{a.tipo}{itensSalvos(a).length > 1 && <span className="badge-itens">{itensSalvos(a).length} itens</span>}</div>
              <h3>{a.titulo}</h3>
              <div className="meta">{a.estacao}{a.local ? ` · ${a.local}` : ''} · {formatarData(a.data_execucao)}</div>
              <div className="meta" style={{ marginTop: 4 }}>{a.autor?.nome}</div>
            </div>
            <span className="chk" title="Selecionar para baixar junto" onClick={(e) => { e.preventDefault(); alternar(a.id) }}>{sel.has(a.id) ? '✓' : ''}</span>
          </Link>
        ))}
      </div>
          )}
        </section>
      ))}

      {sel.size > 0 && (
        <div className="barra-sel">
          <div><b>{sel.size}</b> selecionada(s) · baixar tudo em um único arquivo</div>
          <div className="acoes">
            {selCompleta ? <Downloads atividades={selCompleta} compacto /> : <span className="spin" />}
            <button className="btn peq" onClick={() => setSel(new Set())}>Limpar</button>
          </div>
        </div>
      )}
    </main>
  )
}
