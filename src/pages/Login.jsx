import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { DOMINIO_AUTOCADASTRO, SUPERVISOES, NOME_SUPERVISAO } from '../lib/config'

export default function Login() {
  const { entrar } = useAuth()
  const [modo, setModo] = useState('entrar') // 'entrar' | 'cadastrar'
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')
  const [supervisao, setSupervisao] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)

  function trocar(m) { setModo(m); setErro(''); setAviso('') }

  async function enviarLogin(e) {
    e.preventDefault()
    setErro(''); setEnviando(true)
    const { error } = await entrar(email.trim(), senha)
    setEnviando(false)
    if (error) setErro(error.message.includes('Invalid') ? 'E-mail ou senha incorretos.' : error.message)
  }

  async function enviarCadastro(e) {
    e.preventDefault()
    setErro(''); setAviso('')
    const mail = email.trim().toLowerCase()
    if (!mail.endsWith(`@${DOMINIO_AUTOCADASTRO}`)) {
      setErro(`O cadastro aqui é só para e-mails @${DOMINIO_AUTOCADASTRO}. Para outros e-mails, peça acesso ao administrador da ferramenta.`)
      return
    }
    if (senha.length < 8) { setErro('A senha precisa ter no mínimo 8 caracteres.'); return }
    if (senha !== senha2) { setErro('As senhas não conferem.'); return }
    if (!supervisao) { setErro('Escolha sua supervisão: SP ou RJ.'); return }
    setEnviando(true)
    try {
      const { data, error } = await supabase.functions.invoke('cadastro', { body: { nome, email: mail, senha, supervisao } })
      if (error) {
        let msg = error.message
        try { msg = (await error.context.json()).erro || msg } catch { /* sem corpo */ }
        throw new Error(msg)
      }
      if (data?.erro) throw new Error(data.erro)
      if (data?.existente) {
        // Já tinha login em outro sistema: a senha é a antiga
        setAviso(data.aviso); setModo('entrar'); setSenha(''); setSenha2('')
        return
      }
      const { error: e2 } = await entrar(mail, senha)
      if (e2) { setAviso('Conta criada. Entre com seu e-mail e senha.'); setModo('entrar') }
    } catch (err) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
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
        <form onSubmit={modo === 'entrar' ? enviarLogin : enviarCadastro}>
          <div className="login-logo-mobile">
            <div className="marca-logo" style={{ fontSize: 34 }}>V<i style={{ width: 7, height: 7, margin: '9px 3px 0' }} />tal</div>
            <p>Registro de atividades de campo</p>
          </div>

          <div className="seg" role="tablist">
            <button type="button" className={modo === 'entrar' ? 'on' : ''} onClick={() => trocar('entrar')}>Entrar</button>
            <button type="button" className={modo === 'cadastrar' ? 'on' : ''} onClick={() => trocar('cadastrar')}>Criar conta</button>
          </div>

          <div>
            <div className="kicker">{modo === 'entrar' ? 'Acesso' : 'Primeiro acesso'}</div>
            <h2>{modo === 'entrar' ? 'Entrar' : 'Criar minha conta'}</h2>
            {modo === 'cadastrar' && <p className="ajuda" style={{ marginTop: 6 }}>Para técnicos com e-mail @{DOMINIO_AUTOCADASTRO}. A conta é criada na hora, com perfil de técnico.</p>}
          </div>

          {modo === 'cadastrar' && (
            <label className="campo">Nome completo
              <input autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required minLength={3} />
            </label>
          )}
          {modo === 'cadastrar' && (
            <div className="campo">Supervisão
              <div className="escolha-sup compacta">
                {SUPERVISOES.map((s) => (
                  <button key={s} type="button" className={supervisao === s ? 'on' : ''} onClick={() => setSupervisao(s)}>
                    <b>{s}</b><span>{NOME_SUPERVISAO[s]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <label className="campo">E-mail{modo === 'cadastrar' ? ` corporativo (@${DOMINIO_AUTOCADASTRO})` : ''}
            <input type="email" autoComplete={modo === 'entrar' ? 'username' : 'email'} inputMode="email" autoCapitalize="none"
              placeholder={modo === 'cadastrar' ? `nome.sobrenome@${DOMINIO_AUTOCADASTRO}` : ''} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="campo">Senha{modo === 'cadastrar' ? ' (mínimo 8 caracteres)' : ''}
            <input type="password" autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={senha} onChange={(e) => setSenha(e.target.value)} required minLength={modo === 'cadastrar' ? 8 : undefined} />
          </label>
          {modo === 'cadastrar' && (
            <label className="campo">Repita a senha
              <input type="password" autoComplete="new-password" value={senha2} onChange={(e) => setSenha2(e.target.value)} required />
            </label>
          )}

          {aviso && <div className="aviso ok">{aviso}</div>}
          {erro && <div className="aviso erro">{erro}</div>}
          <button className="btn pri" disabled={enviando}>{enviando ? <span className="spin" /> : modo === 'entrar' ? 'Entrar' : 'Criar conta e entrar'}</button>
          <p className="ajuda">
            {modo === 'entrar'
              ? <>Primeiro acesso? Toque em <b>Criar conta</b>. Esqueceu a senha ou não tem e-mail @{DOMINIO_AUTOCADASTRO}? Fale com o administrador da ferramenta.</>
              : <>Não tem e-mail @{DOMINIO_AUTOCADASTRO}? O administrador da ferramenta cadastra você.</>}
          </p>
        </form>
      </section>
    </div>
  )
}
