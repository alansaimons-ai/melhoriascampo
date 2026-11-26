import { useState } from 'react'
import { useAuth } from '../lib/auth'

export default function Login() {
  const { entrar } = useAuth()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setErro(''); setEnviando(true)
    const { error } = await entrar(email.trim(), senha)
    setEnviando(false)
    if (error) setErro(error.message.includes('Invalid') ? 'E-mail ou senha incorretos.' : error.message)
  }

  return (
    <div className="login">
      <section className="login-arte">
        <div className="marca-logo" style={{ fontSize: 40 }}>V<i style={{ width: 8, height: 8, margin: '11px 3px 0' }} />tal</div>
        <div>
          <div className="kicker">Registro de atividades de campo</div>
          <h1>Cada melhoria merece ser vista<span>.</span></h1>
          <p style={{ marginTop: 20 }}>Envie as fotos de antes e depois, conte o que foi feito e receba o slide pronto no padrão V.tal.</p>
        </div>
        <div className="dados"><i /><i /><i className="l" /></div>
      </section>
      <section className="login-form">
        <form onSubmit={enviar}>
          <div className="login-logo-mobile">
            <div className="marca-logo" style={{ fontSize: 34 }}>V<i style={{ width: 7, height: 7, margin: '9px 3px 0' }} />tal</div>
            <p>Registro de atividades de campo</p>
          </div>
          <div>
            <div className="kicker">Acesso</div>
            <h2>Entrar</h2>
          </div>
          <label className="campo">E-mail
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="campo">Senha
            <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
          </label>
          {erro && <div className="aviso erro">{erro}</div>}
          <button className="btn pri" disabled={enviando}>{enviando ? <span className="spin" /> : 'Entrar'}</button>
          <p className="ajuda">Não tem acesso ou esqueceu a senha? Fale com o administrador da ferramenta.</p>
        </form>
      </section>
    </div>
  )
}
