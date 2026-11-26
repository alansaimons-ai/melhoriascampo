import { useState } from 'react'
import { exportarPPTX, exportarPDF, exportarPNG } from '../lib/exportar'

export default function Downloads({ atividades, tema, compacto = false }) {
  const [gerando, setGerando] = useState('')
  const [erro, setErro] = useState('')

  async function gerar(tipo, fn) {
    setErro(''); setGerando(tipo)
    try { await fn(atividades, tema) } catch (e) { setErro('Não foi possível gerar o arquivo: ' + e.message) } finally { setGerando('') }
  }
  const b = (tipo, rotulo, desc, fn) => (
    <button className={`btn ${tipo === 'pptx' ? 'pri' : ''} ${compacto ? 'peq' : ''}`} disabled={!!gerando} onClick={() => gerar(tipo, fn)}>
      {gerando === tipo ? <span className="spin" /> : null} {rotulo} {!compacto && <small>{desc}</small>}
    </button>
  )
  return (
    <div className={compacto ? 'acoes' : 'downloads'}>
      {b('pptx', 'PowerPoint', 'editável', exportarPPTX)}
      {b('pdf', 'PDF', 'compartilhar e imprimir', exportarPDF)}
      {b('png', 'Imagem PNG', 'WhatsApp e e-mail', exportarPNG)}
      {erro && <div className="aviso erro">{erro}</div>}
    </div>
  )
}
