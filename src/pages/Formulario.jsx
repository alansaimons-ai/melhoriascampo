import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { TIPOS_ATIVIDADE, LIMITE_SLIDE_UNICO } from '../lib/config'
import { planejarSlides } from '../lib/layout'
import { obterAtividade, urlsAssinadas, salvarNovaAtividade, atualizarAtividade, melhorarTexto } from '../lib/atividades'
import FotoUploader from '../components/FotoUploader'
import SlidePreview from '../components/SlidePreview'

const hoje = () => new Date().toISOString().slice(0, 10)

export default function Formulario() {
  const { id } = useParams()
  const editando = Boolean(id)
  const { usuario, perfil } = useAuth()
  const nav = useNavigate()

  const [original, setOriginal] = useState(null)
  const [dados, setDados] = useState({ tipo: TIPOS_ATIVIDADE[0], estacao: '', local: '', data_execucao: hoje() })
  const [antes, setAntes] = useState([])
  const [depois, setDepois] = useState([])
  const [descricao, setDescricao] = useState('')
  const [texto, setTexto] = useState({ titulo: '', bullets: [], legenda_antes: '', legenda_depois: '', destaques: [] })
  const [tema, setTema] = useState('escuro')
  const [ia, setIa] = useState({ carregando: false, erro: '', usada: false })
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!editando) return
    obterAtividade(id).then(async (a) => {
      setOriginal(a)
      setDados({ tipo: a.tipo, estacao: a.estacao, local: a.local, data_execucao: a.data_execucao })
      setDescricao(a.descricao_original || '')
      setTexto({ titulo: a.titulo, bullets: a.bullets || [], legenda_antes: a.legenda_antes, legenda_depois: a.legenda_depois, destaques: a.destaques || [] })
      setTema(a.tema || 'escuro')
      const [ua, ud] = await Promise.all([urlsAssinadas(a.fotos_antes), urlsAssinadas(a.fotos_depois)])
      setAntes(a.fotos_antes.map((p, i) => ({ id: p, path: p, url: ua[i] })))
      setDepois(a.fotos_depois.map((p, i) => ({ id: p, path: p, url: ud[i] })))
      setIa((s) => ({ ...s, usada: true }))
    }).catch((e) => setErro(e.message))
  }, [id, editando])

  const set = (k) => (e) => setDados({ ...dados, [k]: e.target.value })
  const setT = (k, v) => setTexto((t) => ({ ...t, [k]: v }))

  async function chamarIA() {
    setIa({ carregando: true, erro: '', usada: ia.usada })
    try {
      const r = await melhorarTexto({ descricao, ...dados, titulo: texto.titulo })
      setTexto({ titulo: r.titulo, bullets: r.bullets, legenda_antes: r.legenda_antes, legenda_depois: r.legenda_depois, destaques: r.destaques || [] })
      setIa({ carregando: false, erro: '', usada: true })
    } catch (e) {
      setIa({ carregando: false, erro: e.message, usada: ia.usada })
    }
  }

  function usarTextoOriginal() {
    const frases = descricao.replace(/\s+/g, ' ').split(/(?<=[.!?;])\s+|\n+/).map((s) => s.trim()).filter(Boolean)
    setTexto((t) => ({ ...t, titulo: t.titulo || dados.tipo, bullets: frases.slice(0, 5) }))
    setIa({ carregando: false, erro: '', usada: true })
  }

  const previa = useMemo(() => ({
    ...dados, ...texto,
    bullets: texto.bullets.filter((b) => b.trim()),
    autor_nome: original?.autor?.nome || perfil?.nome || '',
    fotosAntes: antes.map((f) => f.url), fotosDepois: depois.map((f) => f.url),
  }), [dados, texto, antes, depois, original, perfil])
  const paginas = planejarSlides(previa)

  const faltando = [
    !dados.estacao.trim() && 'estação',
    !dados.data_execucao && 'data',
    !antes.length && 'foto de antes',
    !depois.length && 'foto de depois',
    !texto.titulo.trim() && 'título',
    !previa.bullets.length && 'texto do que foi feito',
  ].filter(Boolean)

  async function salvar() {
    setErro(''); setSalvando(true)
    const campos = { ...dados, ...texto, bullets: previa.bullets, destaques: texto.destaques.filter((d) => d.valor?.trim()), descricao_original: descricao, tema }
    try {
      if (editando) {
        await atualizarAtividade(usuario.id, original, campos, antes, depois)
        nav(`/atividade/${id}`)
      } else {
        const novoId = await salvarNovaAtividade(usuario.id, campos, antes, depois)
        nav(`/atividade/${novoId}?nova=1`)
      }
    } catch (e) {
      setErro(e.message); setSalvando(false)
    }
  }

  return (
    <main className="pagina">
      <div className="cab">
        <div>
          <div className="kicker">{editando ? 'Editar atividade (admin)' : 'Nova atividade'}</div>
          <h1>{editando ? 'Editar registro' : 'Registrar atividade'}<span className="p">.</span></h1>
          <p>Preencha os passos abaixo. A prévia do slide atualiza enquanto você edita.</p>
        </div>
      </div>

      <div className="lado">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="vidro">
            <div className="passo"><b>1</b><h2>Onde e quando</h2></div>
            <p className="sub">Identificação da atividade.</p>
            <div className="grade2">
              <label className="campo">Tipo de atividade
                <select value={dados.tipo} onChange={set('tipo')}>{TIPOS_ATIVIDADE.map((t) => <option key={t}>{t}</option>)}</select>
              </label>
              <label className="campo">Data da execução
                <input type="date" value={dados.data_execucao} onChange={set('data_execucao')} />
              </label>
              <label className="campo">Estação / site
                <input placeholder="Ex.: SPO-GUA" value={dados.estacao} onChange={set('estacao')} />
              </label>
              <label className="campo">Local na estação <span className="ajuda">(opcional)</span>
                <input placeholder="Ex.: Sala 1, bastidor 12" value={dados.local} onChange={set('local')} />
              </label>
            </div>
          </section>

          <section className="vidro">
            <div className="passo"><b>2</b><h2>Fotos de <span className="pill-a">ANTES</span></h2></div>
            <p className="sub">Como estava antes da atividade. A primeira foto é a principal.</p>
            <FotoUploader lado="antes" itens={antes} onChange={setAntes} />
          </section>

          <section className="vidro">
            <div className="passo"><b>3</b><h2>Fotos de <span className="pill-d">DEPOIS</span></h2></div>
            <p className="sub">Tire do mesmo ângulo das fotos de antes, na mesma ordem: assim a comparação fica clara.</p>
            <FotoUploader lado="depois" itens={depois} onChange={setDepois} />
            {(antes.length > LIMITE_SLIDE_UNICO || depois.length > LIMITE_SLIDE_UNICO) && (
              <div className="aviso info">Com mais de {LIMITE_SLIDE_UNICO} fotos em um dos lados, a apresentação vira 3 slides: capa, antes e depois. Assim nenhuma foto fica pequena demais.</div>
            )}
          </section>

          <section className="vidro">
            <div className="passo"><b>4</b><h2>O que foi feito</h2></div>
            <p className="sub">Escreva do seu jeito: o problema encontrado, o que você fez, materiais usados, quantidades. A IA organiza o texto no padrão V.tal, sem inventar nada.</p>
            <label className="campo">
              <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)}
                placeholder="Ex.: os cordões estavam soltos na frente do DIO e atrapalhavam a manutenção. Separei por destino, coloquei 5 conduítes corrugados na saída de cima e amarrei com velcro..." />
            </label>
            <div className="acoes" style={{ marginTop: 14 }}>
              <button className="btn pri" disabled={descricao.trim().length < 10 || ia.carregando} onClick={chamarIA}>
                {ia.carregando ? <><span className="spin" /> Melhorando o texto...</> : ia.usada ? 'Gerar o texto de novo' : 'Melhorar texto com IA'}
              </button>
              <button className="btn" disabled={descricao.trim().length < 10} onClick={usarTextoOriginal}>Usar meu texto como está</button>
            </div>
            {ia.erro && <div className="aviso erro">{ia.erro}</div>}
          </section>

          {ia.usada && (
            <section className="vidro">
              <div className="passo"><b>5</b><h2>Revise o texto do slide</h2></div>
              <p className="sub">Confira se está correto e ajuste o que precisar.</p>
              <label className="campo">Título
                <input maxLength={70} value={texto.titulo} onChange={(e) => setT('titulo', e.target.value)} />
                <span className="ajuda">{texto.titulo.length}/70 — títulos curtos ficam maiores no slide</span>
              </label>
              <div className="campo" style={{ marginTop: 16 }}>O que foi feito <span className="ajuda">(até 5 frases curtas)</span>
                {texto.bullets.map((b, i) => (
                  <div key={i} className="bullet-ed campo">
                    <textarea rows={2} maxLength={160} value={b} onChange={(e) => setT('bullets', texto.bullets.map((x, k) => (k === i ? e.target.value : x)))} />
                    <button className="btn peq" title="Remover" onClick={() => setT('bullets', texto.bullets.filter((_, k) => k !== i))}>✕</button>
                  </div>
                ))}
                {texto.bullets.length < 5 && <button className="btn peq" style={{ alignSelf: 'flex-start' }} onClick={() => setT('bullets', [...texto.bullets, ''])}>+ Adicionar frase</button>}
              </div>
              <div className="grade2" style={{ marginTop: 16 }}>
                <label className="campo">Legenda do ANTES
                  <input maxLength={60} value={texto.legenda_antes} onChange={(e) => setT('legenda_antes', e.target.value)} />
                </label>
                <label className="campo">Legenda do DEPOIS
                  <input maxLength={60} value={texto.legenda_depois} onChange={(e) => setT('legenda_depois', e.target.value)} />
                </label>
              </div>
              <div className="campo" style={{ marginTop: 16 }}>Números em destaque <span className="ajuda">(opcional, até 3 — ex.: 46 / bastidores retirados)</span>
                {texto.destaques.map((d, i) => (
                  <div key={i} className="acoes" style={{ flexWrap: 'nowrap' }}>
                    <input style={{ maxWidth: 110 }} placeholder="46" maxLength={8} value={d.valor} onChange={(e) => setT('destaques', texto.destaques.map((x, k) => (k === i ? { ...x, valor: e.target.value } : x)))} />
                    <input placeholder="bastidores retirados" maxLength={28} value={d.rotulo} onChange={(e) => setT('destaques', texto.destaques.map((x, k) => (k === i ? { ...x, rotulo: e.target.value } : x)))} />
                    <button className="btn peq" onClick={() => setT('destaques', texto.destaques.filter((_, k) => k !== i))}>✕</button>
                  </div>
                ))}
                {texto.destaques.length < 3 && <button className="btn peq" style={{ alignSelf: 'flex-start' }} onClick={() => setT('destaques', [...texto.destaques, { valor: '', rotulo: '' }])}>+ Adicionar número</button>}
              </div>
            </section>
          )}
        </div>

        <aside className="painel">
          <div className="vidro">
            <div className="passo"><b>{ia.usada ? 6 : 5}</b><h2>Prévia</h2></div>
            <p className="sub">{paginas.length === 1 ? '1 slide' : '3 slides: capa, antes e depois'}</p>
            <div className="seg" style={{ marginBottom: 14 }}>
              <button className={tema === 'escuro' ? 'on' : ''} onClick={() => setTema('escuro')}>Fundo escuro</button>
              <button className={tema === 'claro' ? 'on' : ''} onClick={() => setTema('claro')}>Fundo claro</button>
            </div>
            <div className="previas">
              {paginas.map((p, i) => <SlidePreview key={i} atividade={previa} tema={tema} pagina={p} numero={i + 1} total={paginas.length} />)}
            </div>
          </div>
          {faltando.length > 0 && <div className="aviso info">Falta: {faltando.join(', ')}.</div>}
          {erro && <div className="aviso erro">{erro}</div>}
          <button className="btn pri" disabled={faltando.length > 0 || salvando} onClick={salvar}>
            {salvando ? <><span className="spin" /> Salvando...</> : editando ? 'Salvar alterações' : 'Salvar atividade'}
          </button>
          {!editando && <p className="ajuda">Depois de salvo, só o administrador pode editar ou excluir o registro.</p>}
        </aside>
      </div>
    </main>
  )
}
