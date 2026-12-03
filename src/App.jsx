import { Navigate, Route, Routes } from 'react-router-dom'
import { supabaseConfigurado } from './lib/supabase'
import { AuthProvider, useAuth } from './lib/auth'
import Topo from './components/Topo'
import Login from './pages/Login'
import Biblioteca from './pages/Biblioteca'
import Formulario from './pages/Formulario'
import Detalhe from './pages/Detalhe'
import Usuarios from './pages/Usuarios'
import Demo from './pages/Demo'
import EscolherSupervisao from './pages/EscolherSupervisao'

export default function App() {
  if (!supabaseConfigurado) {
    return (
      <Routes>
        <Route path="/demo" element={<Demo />} />
        <Route path="*" element={<Configurar />} />
      </Routes>
    )
  }
  return (
    <AuthProvider>
      <Rotas />
    </AuthProvider>
  )
}

function Rotas() {
  const { sessao, perfil, carregando, isAdmin } = useAuth()
  if (carregando) return <div className="carregando"><span className="spin" /></div>
  if (!sessao) return (
    <Routes>
      <Route path="/demo" element={<Demo />} />
      <Route path="*" element={<Login />} />
    </Routes>
  )
  if (!perfil) return <div className="carregando">Perfil não encontrado. Peça ao administrador para revisar seu cadastro.</div>
  if (!isAdmin && !perfil.supervisao) return <EscolherSupervisao />
  return (
    <>
      <Topo />
      <Routes>
        <Route path="/" element={<Biblioteca />} />
        <Route path="/nova" element={<Formulario />} />
        <Route path="/atividade/:id" element={<Detalhe />} />
        <Route path="/atividade/:id/editar" element={isAdmin ? <Formulario /> : <Navigate to="/" />} />
        <Route path="/usuarios" element={isAdmin ? <Usuarios /> : <Navigate to="/" />} />
        <Route path="/demo" element={<Demo />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </>
  )
}

function Configurar() {
  return (
    <div className="pagina" style={{ maxWidth: 720 }}>
      <div className="kicker">Configuração pendente</div>
      <h1 style={{ fontSize: 36 }}>Conecte o Supabase<span style={{ color: 'var(--amarelo)' }}>.</span></h1>
      <div className="vidro" style={{ marginTop: 24, lineHeight: 1.6 }}>
        <p>Crie o arquivo <code>.env.local</code> na raiz do projeto (ou configure as variáveis no Vercel) com:</p>
        <pre style={{ background: '#0004', padding: 14, borderRadius: 10 }}>VITE_SUPABASE_URL=...{'\n'}VITE_SUPABASE_ANON_KEY=...</pre>
        <p>O passo a passo completo está no <b>README.md</b>.</p>
        <a className="btn" href="/demo">Ver demonstração do slide</a>
      </div>
    </div>
  )
}
