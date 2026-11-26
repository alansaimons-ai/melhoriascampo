import { useRef, useState } from 'react'
import { comprimirFoto } from '../lib/imagens'
import { MAX_FOTOS_POR_LADO } from '../lib/config'
import { uid } from '../lib/uid'

// itens: [{ id, url, path?, blob? }]
export default function FotoUploader({ lado, itens, onChange }) {
  const input = useRef(null)
  const [arrastando, setArrastando] = useState(false)
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState('')
  const cheio = itens.length >= MAX_FOTOS_POR_LADO

  async function adicionar(files) {
    setErro('')
    const imgs = [...files].filter((f) => f.type.startsWith('image/'))
    const espaco = MAX_FOTOS_POR_LADO - itens.length
    if (imgs.length > espaco) setErro(`Máximo de ${MAX_FOTOS_POR_LADO} fotos por lado. ${imgs.length - espaco} foto(s) ficaram de fora.`)
    setProcessando(true)
    try {
      const novos = []
      for (const f of imgs.slice(0, espaco)) {
        const blob = await comprimirFoto(f)
        novos.push({ id: uid(), blob, url: URL.createObjectURL(blob) })
      }
      onChange([...itens, ...novos])
    } catch (e) {
      setErro(e.message)
    } finally {
      setProcessando(false)
    }
  }

  const mover = (i, d) => {
    const n = [...itens]; const j = i + d
    if (j < 0 || j >= n.length) return
    ;[n[i], n[j]] = [n[j], n[i]]
    onChange(n)
  }
  const remover = (i) => onChange(itens.filter((_, k) => k !== i))

  return (
    <div>
      {!cheio && (
        <div
          className={`drop ${arrastando ? 'on' : ''}`}
          onClick={() => input.current.click()}
          onDragOver={(e) => { e.preventDefault(); setArrastando(true) }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => { e.preventDefault(); setArrastando(false); adicionar(e.dataTransfer.files) }}
        >
          {processando ? <span className="spin" /> : <>
            <strong>Toque para escolher</strong> ou arraste as fotos de <b>{lado}</b> aqui
            <div className="ajuda" style={{ marginTop: 6 }}>Até {MAX_FOTOS_POR_LADO} fotos · JPG ou PNG · tiradas na vertical ou horizontal</div>
          </>}
          <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { adicionar(e.target.files); e.target.value = '' }} />
        </div>
      )}
      {erro && <div className="aviso erro">{erro}</div>}
      {itens.length > 0 && (
        <div className="thumbs">
          {itens.map((it, i) => (
            <div key={it.id} className="thumb">
              <img src={it.url} alt="" />
              <span className="ord">{i + 1}</span>
              <div className="ctl">
                <button type="button" title="Mover para a esquerda" onClick={() => mover(i, -1)}>‹</button>
                <button type="button" title="Mover para a direita" onClick={() => mover(i, 1)}>›</button>
                <button type="button" title="Remover" onClick={() => remover(i)}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
