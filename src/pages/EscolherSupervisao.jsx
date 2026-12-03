import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { SUPERVISOES, NOME_SUPERVISAO } from '../lib/config'

// Primeiro acesso depois da segmentação: o técnico informa a supervisão uma única vez.
export default function EscolherSupervisao() {
  const { perfil, recarregarPerfil, sair } = useAuth()
  const [escolha, setEscolha] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function confirmar() {
    setErro(''); setSalvando(true)
    const { error } = await supabase.rpc('mc_definir_supervisao', { s: escolha })
    if (error) { setErro(error.message); setSalvando(false); return }
    await recarregarPerfil()
  }

  return (
    <div className="login" style={{ gridTemplateColumns: '1fr' }}>
      <section className="login-form">
        <div style={{ width: '100%', maxWidth: 460, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="marca-logo" style={{ fontSize: 34 }}>V<i style={{ width: 7, height: 7, margin: '9px 3px 0' }} />tal</div>
          <div>
            <div className="kicker">Olá, {perfil?.nome?.split(' ')[0] || 'técnico'}</div>
            <h2 style={{ fontSize: 30 }}>De qual supervisão você faz parte?</h2>
            <p className="ajuda" style={{ marginTop: 8, fontSize: 14 }}>Você vai ver e cadastrar as atividades da sua supervisão. Essa escolha é feita uma vez; para mudar depois, fale com o administrador.</p>
          </div>
          <div className="escolha-sup">
            {SUPERVISOES.map((s) => (
              <button key={s} type="button" className={escolha === s ? 'on' : ''} onClick={() => setEscolha(s)}>
                <b>{s}</b><span>{NOME_SUPERVISAO[s]}</span>
              </button>
            ))}
          </div>
          {erro && <div className="aviso erro">{erro}</div>}
          <button className="btn pri" disabled={!escolha || salvando} onClick={confirmar}>
            {salvando ? <span className="spin" /> : escolha ? `Confirmar ${NOME_SUPERVISAO[escolha]}` : 'Escolha uma opção'}
          </button>
          <button className="btn peq" style={{ alignSelf: 'center' }} onClick={sair}>Sair</button>
        </div>
      </section>
    </div>
  )
}
