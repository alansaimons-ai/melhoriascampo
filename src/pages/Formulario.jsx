import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { TIPOS_ATIVIDADE, LIMITE_SLIDE_UNICO, SUPERVISOES, NOME_SUPERVISAO } from '../lib/config'
import { planejarSlides } from '../lib/layout'
import { obterAtividade, urlsAssinadas, salvarNovaAtividade, atualizarAtividade, melhorarTexto, itensSalvos } from '../lib/atividades'
import { montarTexto, juntarRelato, separarRelato } from '../lib/texto'
import { uid } from '../lib/uid'
import FotoUploader from '../components/FotoUploader'
import SlidePreview from '../components/SlidePreview'

// IA opcional (paga). Para ligar: variável VITE_IA_ATIVA=true na Vercel + chave da Anthropic no Supabase.
const IA_ATIVA = import.meta.env.VITE_IA_ATIVA === 'true'
const MAX_ITENS = 12

const hoje = () => new Date().toISOString().slice(0, 10)
const novoItem = () => ({
  id: uid(), nome: '', antes: [], depois: [], relato: { problema: '', feito: '', resultado: '' },
  bullets: [], legenda_antes: '', legenda_depois: '', organizado: false, aberto: true,
})

export default function Formulario() {
  const { id } = useParams()
  const editando = Boolean(id)
  const { usuario, perfil, isAdmin } = useAuth()
  const nav = useNavigate()

  const [original, setOriginal] = useState(null)
  const [dados, setDados] = useState({ tipo: TIPOS_ATIVIDADE[0], estacao: '', local: '', data_execucao: hoje() })
  const [titulo, setTitulo] = useState('')
  const [itens, setItens] = useState([novoItem()])
  const [destaques, setDestaques] = useState([])
  const [tema, setTema] = useState('escuro')
  const [supervisao, setSupervisao] = useState(perfil?.supervisao || 'SP')
  const [iaCarregando, setIaCarregando] = useState(null)
  const [erroIa, setErroIa] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  // Edição (admin): carrega a atividade e os itens salvos
  useEffect(() => {
    if (!editando) return
    obterAtividade(id).then(async (a) => {
      setOriginal(a)
      setDados({ tipo: a.tipo, estacao: a.estacao, local: a.local, data_execucao: a.data_execucao })
      setTitulo(a.titulo)
      setDestaques(a.destaques || [])
      setTema(a.tema || 'escuro')
      setSupervisao(a.supervisao || 'SP')
      const salvos = itensSalvos(a)
      const carregados = await Promise.all(salvos.map(async (it) => {
        const [ua, ud] = await Promise.all([urlsAssinadas(it.fotos_antes || []), urlsAssinadas(it.fotos_depois || [])])
        const relato = it.relato || (salvos.length === 1 ? separarRelato(a.descricao_original || '') : { problema: '', feito: (it.bullets || []).join('\n'), resultado: '' })
        return {
          ...novoItem(), nome: it.nome || '', relato, bullets: it.bullets || [],
          legenda_antes: it.legenda_antes || '', legenda_depois: it.legenda_depois || '', organizado: true, aberto: salvos.length === 1,
          antes: (it.fotos_antes || []).map((p, i) => ({ id: p, path: p, url: ua[i] })),
          depois: (it.fotos_depois || []).map((p, i) => ({ id: p, path: p, url: ud[i] })),
        }
      }))
      setItens(carregados)
    }).catch((e) => setErro(e.message))
  }, [id, editando])

  const set = (k) => (e) => setDados({ ...dados, [k]: e.target.value })
  const mudarItem = (i, mud) => setItens((lista) => lista.map((it, k) => (k === i ? { ...it, ...mud } : it)))
  const varios = itens.length > 1

  function adicionarItem() {
    setItens((lista) => [...lista.map((it) => (it.organizado ? { ...it, aberto: false } : it)), novoItem()])
    setTimeout(() => document.querySelector('.itens-ed > .item-ed:last-child')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
  }
  function removerItem(i) {
    setItens((lista) => lista.filter((_, k) => k !== i))
  }
  function moverItem(i, d) {
    setItens((lista) => {
      const n = [...lista]; const j = i + d
      if (j < 0 || j >= n.length) return lista
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })
  }

  function organizar(i) {
    const it = itens[i]
    const r = montarTexto({ ...it.relato, titulo: '', tipo: dados.tipo })
    mudarItem(i, { bullets: r.bullets, legenda_antes: r.legenda_antes, legenda_depois: r.legenda_depois, organizado: true })
    if (!varios && !titulo.trim()) setTitulo(r.titulo)
    if (r.destaques.length) {
      setDestaques((atual) => {
        const juntos = [...atual]
        for (const d of r.destaques) if (juntos.length < 3 && !juntos.some((x) => x.rotulo === d.rotulo)) juntos.push(d)
        return juntos
      })
    }
  }

  async function chamarIA(i) {
    const it = itens[i]
    setErroIa(''); setIaCarregando(i)
    try {
      const r = await melhorarTexto({ descricao: juntarRelato(it.relato), ...dados, titulo: varios ? it.nome : titulo })
      mudarItem(i, { bullets: r.bullets, legenda_antes: r.legenda_antes, legenda_depois: r.legenda_depois, organizado: true })
      if (!varios && !titulo.trim()) setTitulo(r.titulo)
    } catch (e) {
      setErroIa(e.message)
    } finally {
      setIaCarregando(null)
    }
  }

  const previa = useMemo(() => ({
    ...dados, titulo, destaques,
    autor_nome: original?.autor?.nome || perfil?.nome || '',
    itens: itens.map((it) => ({
      nome: it.nome, bullets: it.bullets.filter((b) => b.trim()), legenda_antes: it.legenda_antes, legenda_depois: it.legenda_depois,
      fotosAntes: it.antes.map((f) => f.url), fotosDepois: it.depois.map((f) => f.url),
    })),
  }), [dados, titulo, destaques, itens, original, perfil])
  const paginas = planejarSlides(previa)

  const faltando = [
    !dados.estacao.trim() && 'estação',
    !dados.data_execucao && 'data',
    !titulo.trim() && 'título do trabalho',
    ...itens.flatMap((it, i) => {
      const r = varios ? ` (item ${i + 1})` : ''
      return [
        varios && !it.nome.trim() && `nome do item ${i + 1}`,
        !it.antes.length && `foto de antes${r}`,
        !it.depois.length && `foto de depois${r}`,
        !it.bullets.some((b) => b.trim()) && `texto do que foi feito${r}`,
      ]
    }),
  ].filter(Boolean)

  async function salvar() {
    setErro(''); setSalvando(true)
    const descricao_original = varios
      ? itens.map((it, i) => `Item ${i + 1} · ${it.nome}\n${juntarRelato(it.relato)}`).join('\n\n———\n\n')
      : juntarRelato(itens[0].relato)
    const campos = { ...dados, titulo, destaques: destaques.filter((d) => d.valor?.trim()), descricao_original, tema, supervisao: isAdmin ? supervisao : perfil?.supervisao }
    const itensForm = itens.map((it) => ({
      nome: it.nome, relato: it.relato, bullets: it.bullets.filter((b) => b.trim()),
      legenda_antes: it.legenda_antes, legenda_depois: it.legenda_depois, antes: it.antes, depois: it.depois,
    }))
    try {
      if (editando) {
        await atualizarAtividade(usuario.id, original, campos, itensForm)
        nav(`/atividade/${id}`)
      } else {
        const novoId = await salvarNovaAtividade(usuario.id, campos, itensForm)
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
          <section className="vidro">
            <div className="passo"><b>1</b><h2>O trabalho</h2></div>
            <p className="sub">Dados gerais, que valem para todo o trabalho.</p>
            <label className="campo">Título do trabalho
              <input maxLength={70} placeholder="Ex.: Limpeza e organização da sala técnica 3" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
              <span className="ajuda">Diga a melhoria em poucas palavras. Títulos curtos ficam maiores no slide.</span>
            </label>
            <div className="grade2" style={{ marginTop: 16 }}>
              <label className="campo">Tipo de atividade
                <select value={dados.tipo} onChange={set('tipo')}>{TIPOS_ATIVIDADE.map((t) => <option key={t}>{t}</option>)}</select>
              </label>
              <label className="campo">Data da execução
                <input type="date" value={dados.data_execucao} onChange={set('data_execucao')} />
              </label>
              <label className="campo">Estação / site
                <input placeholder="Ex.: SPO-GUA" value={dados.estacao} onChange={set('estacao')} />
              </label>
              <label className="campo">Local na estação (opcional)
                <input placeholder="Ex.: Sala 3" value={dados.local} onChange={set('local')} />
              </label>
              {isAdmin ? (
                <label className="campo">Supervisão
                  <select value={supervisao} onChange={(e) => setSupervisao(e.target.value)}>{SUPERVISOES.map((s) => <option key={s} value={s}>{NOME_SUPERVISAO[s]}</option>)}</select>
                </label>
              ) : (
                <div className="campo">Supervisão
                  <div className="valor-fixo">{NOME_SUPERVISAO[perfil?.supervisao] || '—'}</div>
                </div>
              )}
            </div>
          </section>

          <section className="vidro">
            <div className="passo"><b>2</b><h2>{varios ? `Equipamentos e segmentos (${itens.length})` : 'Antes, depois e o que foi feito'}</h2></div>
            <p className="sub">
              {varios
                ? 'Cada item vira um slide próprio, e o trabalho abre com um slide de resumo.'
                : 'Trabalhou em mais de um equipamento ou segmento? Use “Adicionar equipamento/segmento” no fim deste passo.'}
            </p>
            <div className="itens-ed">
              {itens.map((it, i) => (
                <ItemEditor
                  key={it.id} item={it} indice={i} total={itens.length}
                  onChange={(mud) => mudarItem(i, mud)}
                  onRemover={() => removerItem(i)}
                  onMover={(d) => moverItem(i, d)}
                  onOrganizar={() => organizar(i)}
                  onIA={() => chamarIA(i)} iaCarregando={iaCarregando === i}
                />
              ))}
            </div>
            {erroIa && <div className="aviso erro">{erroIa}</div>}
            {itens.length < MAX_ITENS && (
              <button className="btn btn-add" onClick={adicionarItem}>+ Adicionar equipamento/segmento</button>
            )}
          </section>

          <section className="vidro">
            <div className="passo"><b>3</b><h2>Números em destaque <span className="ajuda">(opcional)</span></h2></div>
            <p className="sub">Até 3 números do trabalho todo, como “46 bastidores retirados”. Aparecem em destaque no slide.</p>
            <div className="campo">
              {destaques.map((d, i) => (
                <div key={i} className="acoes" style={{ flexWrap: 'nowrap' }}>
                  <input style={{ maxWidth: 110 }} placeholder="46" maxLength={8} value={d.valor} onChange={(e) => setDestaques(destaques.map((x, k) => (k === i ? { ...x, valor: e.target.value } : x)))} />
                  <input placeholder="bastidores retirados" maxLength={28} value={d.rotulo} onChange={(e) => setDestaques(destaques.map((x, k) => (k === i ? { ...x, rotulo: e.target.value } : x)))} />
                  <button className="btn peq" onClick={() => setDestaques(destaques.filter((_, k) => k !== i))}>✕</button>
                </div>
              ))}
              {destaques.length < 3 && <button className="btn peq" style={{ alignSelf: 'flex-start' }} onClick={() => setDestaques([...destaques, { valor: '', rotulo: '' }])}>+ Adicionar número</button>}
            </div>
          </section>
        </div>

        <aside className="painel">
          <div className="vidro">
            <div className="passo"><b>4</b><h2>Prévia</h2></div>
            <p className="sub">{paginas.length === 1 ? '1 slide' : `${paginas.length} slides`}{varios ? ` · resumo + ${itens.length} itens` : ''}</p>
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

function ItemEditor({ item: it, indice: i, total, onChange, onRemover, onMover, onOrganizar, onIA, iaCarregando }) {
  const varios = total > 1
  const setR = (k) => (e) => onChange({ relato: { ...it.relato, [k]: e.target.value } })
  const setB = (bullets) => onChange({ bullets })
  const muitas = it.antes.length > LIMITE_SLIDE_UNICO || it.depois.length > LIMITE_SLIDE_UNICO

  // Item recolhido: resumo de uma linha
  if (varios && !it.aberto) {
    const capa = it.depois[0]?.url || it.antes[0]?.url
    return (
      <div className="item-ed item-fechado">
        <div className="item-mini">{capa ? <img src={capa} alt="" /> : null}</div>
        <div className="item-info">
          <b>{i + 1}. {it.nome || 'Sem nome'}</b>
          <span>{it.antes.length} antes · {it.depois.length} depois · {it.bullets.filter((b) => b.trim()).length} frase(s)</span>
        </div>
        <button className="btn peq" onClick={() => onChange({ aberto: true })}>Editar</button>
      </div>
    )
  }

  return (
    <div className={`item-ed ${varios ? 'item-varios' : ''}`}>
      {varios && (
        <div className="item-cab">
          <span className="item-num">{i + 1}</span>
          <b>Item {i + 1} de {total}</b>
          <div className="acoes" style={{ marginLeft: 'auto', gap: 6 }}>
            <button className="btn peq" title="Subir" disabled={i === 0} onClick={() => onMover(-1)}>↑</button>
            <button className="btn peq" title="Descer" disabled={i === total - 1} onClick={() => onMover(1)}>↓</button>
            {it.organizado && <button className="btn peq" onClick={() => onChange({ aberto: false })}>Recolher</button>}
            <button className="btn peq perigo" onClick={onRemover}>Remover</button>
          </div>
        </div>
      )}

      <label className="campo">{varios ? 'Equipamento ou segmento' : 'Equipamento ou segmento (opcional)'}
        <input maxLength={50} placeholder="Ex.: Rack 12, DIO 3, Eletrocalha do corredor B" value={it.nome} onChange={(e) => onChange({ nome: e.target.value })} />
      </label>

      <div className="item-fotos">
        <div>
          <div className="item-rot"><span className="pill-a">ANTES</span> como estava</div>
          <FotoUploader lado="antes" itens={it.antes} onChange={(antes) => onChange({ antes })} />
        </div>
        <div>
          <div className="item-rot"><span className="pill-d">DEPOIS</span> mesmo ângulo e ordem</div>
          <FotoUploader lado="depois" itens={it.depois} onChange={(depois) => onChange({ depois })} />
        </div>
      </div>
      {muitas && <div className="aviso info">Com mais de {LIMITE_SLIDE_UNICO} fotos em um dos lados, este item ganha slides extras de antes e de depois, para nenhuma foto ficar pequena demais.</div>}

      <div style={{ display: 'grid', gap: 14, marginTop: 16 }}>
        <label className="campo">Como estava (problema encontrado)
          <textarea style={{ minHeight: 70 }} value={it.relato.problema} onChange={setR('problema')} placeholder="Ex.: cordões soltos na frente do DIO, atrapalhando a manutenção" />
        </label>
        <label className="campo">O que você fez <span className="ajuda">(uma ação por linha, com quantidades se tiver)</span>
          <textarea style={{ minHeight: 100 }} value={it.relato.feito} onChange={setR('feito')} placeholder={'Ex.:\nseparei os cordões por destino\ninstalei 5 conduítes corrugados na saída de cima'} />
        </label>
        <label className="campo">Como ficou (resultado)
          <textarea style={{ minHeight: 70 }} value={it.relato.resultado} onChange={setR('resultado')} placeholder="Ex.: acesso às bandejas liberado e rack organizado" />
        </label>
      </div>
      <div className="acoes" style={{ marginTop: 12 }}>
        <button className="btn pri" disabled={it.relato.feito.trim().length < 5} onClick={onOrganizar}>
          {it.organizado ? 'Organizar o texto de novo' : 'Organizar texto do slide'}
        </button>
        {IA_ATIVA && (
          <button className="btn" disabled={juntarRelato(it.relato).trim().length < 10 || iaCarregando} onClick={onIA}>
            {iaCarregando ? <><span className="spin" /> Reescrevendo...</> : 'Reescrever com IA'}
          </button>
        )}
      </div>

      {it.organizado && (
        <div className="item-revisao">
          <div className="item-rot" style={{ marginBottom: 8 }}>Revise como vai aparecer no slide</div>
          {it.bullets.map((b, k) => (
            <div key={k} className="bullet-ed campo">
              <textarea rows={2} maxLength={160} value={b} onChange={(e) => setB(it.bullets.map((x, j) => (j === k ? e.target.value : x)))} />
              <button className="btn peq" title="Remover" onClick={() => setB(it.bullets.filter((_, j) => j !== k))}>✕</button>
            </div>
          ))}
          {it.bullets.length < 5 && <button className="btn peq" onClick={() => setB([...it.bullets, ''])}>+ Adicionar frase</button>}
          <div className="grade2" style={{ marginTop: 14 }}>
            <label className="campo">Legenda do ANTES
              <input maxLength={60} value={it.legenda_antes} onChange={(e) => onChange({ legenda_antes: e.target.value })} />
            </label>
            <label className="campo">Legenda do DEPOIS
              <input maxLength={60} value={it.legenda_depois} onChange={(e) => onChange({ legenda_depois: e.target.value })} />
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
