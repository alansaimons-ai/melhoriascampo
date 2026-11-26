import { TEMAS } from '../lib/config'
import { gradeGaleria, linhaMeta, tamanhoTitulo, formatarData } from '../lib/layout'
import { logoOficial } from '../lib/logo'
import './slide.css'

// Slide 16:9 desenhado em 1920x1080. Para exibir menor, use <SlidePreview>.
export default function Slide({ atividade: at, tema = 'escuro', pagina = { tipo: 'unico' }, numero, total }) {
  const t = TEMAS[tema] || TEMAS.escuro
  const vars = {
    '--bg': t.bg, '--fg': t.fg, '--sub': t.sub, '--card': t.card, '--cardb': t.cardBorda,
    '--dot': t.ponto, '--kicker': t.kicker, '--num': t.destaque, '--pill-a': t.pilulaAntes,
  }
  const pag = total > 1 ? `${numero} / ${total}` : null

  return (
    <div className={`sl sl-${tema}`} style={vars}>
      <div className="sl-dots" />
      {pagina.tipo === 'galeria'
        ? <Galeria at={at} lado={pagina.lado} />
        : <Principal at={at} capa={pagina.tipo === 'capa'} />}
      <div className="sl-foot">
        <div className="sl-data"><i /><i /><i className="l" />{pag && <b>{pag}</b>}</div>
        <Logo cor={t.logo} />
      </div>
    </div>
  )
}

function Logo({ cor }) {
  const src = logoOficial[cor]
  if (src) return <img className="sl-logo-img" src={src} alt="V.tal" />
  return <div className="sl-logo" style={{ color: cor === 'branco' ? '#fff' : '#000' }}>V<span className="sl-logo-q" />tal</div>
}

function Principal({ at, capa }) {
  const bullets = at.bullets || []
  const destaques = (at.destaques || []).filter((d) => d?.valor)
  const longo = bullets.join(' ').length > 360 || bullets.length > 4
  const antes = capa ? (at.fotosAntes || []).slice(0, 1) : at.fotosAntes || []
  const depois = capa ? (at.fotosDepois || []).slice(0, 1) : at.fotosDepois || []

  return (
    <div className="sl-wrap">
      <div className="sl-left">
        <div className="sl-kicker">{at.tipo}</div>
        <h1 style={{ fontSize: tamanhoTitulo(at.titulo) }}>{at.titulo}<span className="sl-ponto">.</span></h1>
        <div className="sl-meta">{linhaMeta(at)}</div>

        <div className="sl-card sl-card-feito">
          <h3>O que foi feito</h3>
          <ul style={longo ? { fontSize: 19 } : undefined}>
            {bullets.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
          {destaques.length > 0 && (
            <div className="sl-nums">
              {destaques.map((d, i) => <div key={i} className="sl-num"><b>{d.valor}</b><small>{d.rotulo}</small></div>)}
            </div>
          )}
        </div>

        <div className="sl-card sl-facts">
          <div><small>Técnico</small><span>{at.autor_nome || '—'}</span></div>
          <div><small>Data</small><span>{formatarData(at.data_execucao)}</span></div>
          <div><small>Estação</small><span>{at.estacao || '—'}</span></div>
          <div><small>Local</small><span>{at.local || '—'}</span></div>
        </div>
      </div>

      <div className="sl-photos">
        <Coluna tipo="antes" legenda={at.legenda_antes} fotos={antes} />
        <Coluna tipo="depois" legenda={at.legenda_depois} fotos={depois} />
        <div className="sl-arrow">
          <svg viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.6" strokeLinecap="square"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
        </div>
      </div>
    </div>
  )
}

function Coluna({ tipo, legenda, fotos }) {
  return (
    <div className="sl-col">
      <Tag tipo={tipo} texto={legenda} />
      <div className="sl-stack" style={{ gridTemplateRows: `repeat(${Math.max(1, fotos.length)}, 1fr)` }}>
        {fotos.map((src, i) => <div key={i} className="sl-ph"><img src={src} alt="" /></div>)}
      </div>
    </div>
  )
}

function Tag({ tipo, texto }) {
  return (
    <div className={`sl-tag sl-tag-${tipo}`}>
      <em>{tipo === 'antes' ? 'ANTES' : 'DEPOIS'}</em>
      {texto && <span>{texto}</span>}
    </div>
  )
}

function Galeria({ at, lado }) {
  const fotos = lado === 'antes' ? at.fotosAntes || [] : at.fotosDepois || []
  const { cols, rows } = gradeGaleria(fotos.length)
  return (
    <div className="sl-full">
      <div className="sl-full-head">
        <Tag tipo={lado} texto={lado === 'antes' ? at.legenda_antes : at.legenda_depois} />
        <div className="sl-full-tit">{at.titulo} <span>· {linhaMeta(at)}</span></div>
      </div>
      <div className="sl-grid">
        {fotos.map((src, i) => (
          <div key={i} className="sl-ph" style={{ width: `calc((100% - ${(cols - 1) * 22}px) / ${cols})`, height: `calc((100% - ${(rows - 1) * 22}px) / ${rows})` }}><img src={src} alt="" /></div>
        ))}
      </div>
    </div>
  )
}
