import { useEffect, useState } from 'react'
import { adminUsuarios } from '../lib/atividades'
import { useAuth } from '../lib/auth'
import { SUPERVISOES, NOME_SUPERVISAO } from '../lib/config'

const vazio = { email: '', nome: '', senha: '', role: 'tecnico', supervisao: '' }

export default function Usuarios() {
  const { usuario } = useAuth()
  const [lista, setLista] = useState(null)
  const [novo, setNovo] = useState(vazio)
  const [msg, setMsg] = useState({ tipo: '', texto: '' })
  const [ocupado, setOcupado] = useState(false)
  const [senhaDe, setSenhaDe] = useState(null)
  const [novaSenha, setNovaSenha] = useState('')
  const [excluirU, setExcluirU] = useState(null)

  const carregar = () => adminUsuarios('listar').then((r) => setLista(r.usuarios)).catch((e) => setMsg({ tipo: 'erro', texto: e.message }))
  useEffect(() => { carregar() }, [])

  async function acao(fn, ok) {
    setOcupado(true); setMsg({ tipo: '', texto: '' })
    try { const r = await fn(); setMsg({ tipo: 'ok', texto: r?.aviso || ok }); await carregar(); return true } catch (e) { setMsg({ tipo: 'erro', texto: e.message }); return false } finally { setOcupado(false) }
  }

  async function criar(e) {
    e.preventDefault()
    if (await acao(() => adminUsuarios('criar', novo), `Usuário ${novo.email} criado. Envie o e-mail e a senha para a pessoa.`)) setNovo(vazio)
  }

  return (
    <main className="pagina">
      <div className="cab">
        <div>
          <div className="kicker">Administração</div>
          <h1>Usuários<span className="p">.</span></h1>
          <p>Técnicos cadastram e veem as atividades da própria supervisão (SP ou RJ). Admins veem tudo, editam, excluem e gerenciam usuários.</p>
        </div>
      </div>

      {msg.texto && <div className={`aviso ${msg.tipo}`}>{msg.texto}</div>}

      <div className="lado">
        <section className="vidro">
          <h2 style={{ marginBottom: 14 }}>Pessoas com acesso</h2>
          {!lista ? <span className="spin" /> : (
            <table className="tab tab-cartoes">
              <thead><tr><th>Nome</th><th>E-mail</th><th>Supervisão</th><th>Papel</th><th /></tr></thead>
              <tbody>
                {lista.map((u) => (
                  <tr key={u.id}>
                    <td data-rotulo="Nome"><b>{u.nome || '—'}</b></td>
                    <td data-rotulo="E-mail" style={{ color: 'var(--txt2)', wordBreak: 'break-all' }}>{u.email}</td>
                    <td data-rotulo="Supervisão">
                      <select className={`btn peq ${!u.supervisao && u.role !== 'admin' ? 'pendente' : ''}`} disabled={ocupado} value={u.supervisao || ''}
                        onChange={(e) => acao(() => adminUsuarios('atualizar', { id: u.id, supervisao: e.target.value || null }), 'Supervisão atualizada.')}>
                        <option value="">{u.role === 'admin' ? 'Todas' : 'A definir'}</option>
                        {SUPERVISOES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td data-rotulo="Papel">
                      <select className="btn peq" disabled={ocupado || u.id === usuario.id} value={u.role}
                        onChange={(e) => acao(() => adminUsuarios('atualizar', { id: u.id, role: e.target.value }), 'Papel atualizado.')}>
                        <option value="tecnico">Técnico</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="td-acoes">
                      <div className="acoes" style={{ justifyContent: 'flex-end' }}>
                        <button className="btn peq" onClick={() => { setSenhaDe(u); setNovaSenha('') }}>Trocar senha</button>
                        {u.id !== usuario.id && <button className="btn peq perigo" onClick={() => setExcluirU(u)}>Excluir</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <aside className="painel">
          <form className="vidro" onSubmit={criar} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2>Novo usuário</h2>
            <label className="campo">Nome<input required value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} /></label>
            <label className="campo">E-mail<input required type="email" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} /></label>
            <label className="campo">Senha inicial<input required minLength={8} value={novo.senha} onChange={(e) => setNovo({ ...novo, senha: e.target.value })} /><span className="ajuda">Mínimo 8 caracteres.</span></label>
            <label className="campo">Supervisão
              <select value={novo.supervisao} onChange={(e) => setNovo({ ...novo, supervisao: e.target.value })} required={novo.role === 'tecnico'}>
                <option value="">{novo.role === 'admin' ? 'Todas (admin)' : 'Escolha...'}</option>
                {SUPERVISOES.map((s) => <option key={s} value={s}>{NOME_SUPERVISAO[s]}</option>)}
              </select>
            </label>
            <label className="campo">Papel
              <select value={novo.role} onChange={(e) => setNovo({ ...novo, role: e.target.value })}>
                <option value="tecnico">Técnico — cadastra e visualiza</option>
                <option value="admin">Admin — acesso total</option>
              </select>
            </label>
            <button className="btn pri" disabled={ocupado}>{ocupado ? <span className="spin" /> : 'Criar usuário'}</button>
          </form>
        </aside>
      </div>

      {senhaDe && (
        <div className="modal-fundo" onClick={() => setSenhaDe(null)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={async (e) => {
            e.preventDefault()
            if (await acao(() => adminUsuarios('atualizar', { id: senhaDe.id, senha: novaSenha }), `Senha de ${senhaDe.email} alterada.`)) setSenhaDe(null)
          }}>
            <h2>Nova senha</h2>
            <p>{senhaDe.nome} · {senhaDe.email}</p>
            <label className="campo" style={{ marginTop: 12 }}><input autoFocus minLength={8} required value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} /></label>
            <div className="acoes" style={{ marginTop: 18, justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setSenhaDe(null)}>Cancelar</button>
              <button className="btn pri" disabled={ocupado}>Salvar senha</button>
            </div>
          </form>
        </div>
      )}

      {excluirU && (
        <div className="modal-fundo" onClick={() => setExcluirU(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Excluir usuário?</h2>
            <p>{excluirU.nome} ({excluirU.email}) perde o acesso de forma permanente. Usuários com atividades cadastradas não podem ser excluídos.</p>
            <div className="acoes" style={{ marginTop: 18, justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setExcluirU(null)}>Cancelar</button>
              <button className="btn perigo" disabled={ocupado} onClick={async () => { await acao(() => adminUsuarios('excluir', { id: excluirU.id }), 'Usuário excluído.'); setExcluirU(null) }}>Excluir</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
