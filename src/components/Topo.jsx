import { NavLink, Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'

export default function Topo() {
  const { perfil, isAdmin, sair } = useAuth()
  return (
    <header className="topo">
      <Link to="/" className="marca">
        <span className="marca-logo">V<i />tal</span>
        <small>Registro de atividades</small>
      </Link>
      <nav className="nav" aria-label="Menu">
        <NavLink to="/" end>Biblioteca</NavLink>
        <NavLink to="/nova">Nova atividade</NavLink>
        {isAdmin && <NavLink to="/usuarios">Usuários</NavLink>}
      </nav>
      <div className="usuario">
        <span className="usuario-nome">{perfil?.nome || perfil?.email}</span>
        <span className="papel">{isAdmin ? 'Admin · todas' : `Técnico · ${perfil?.supervisao || '—'}`}</span>
        <button className="btn peq" onClick={sair}>Sair</button>
      </div>
    </header>
  )
}
