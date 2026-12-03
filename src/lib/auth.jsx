import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

const Ctx = createContext(null)

export function AuthProvider({ children }) {
  const [sessao, setSessao] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSessao(data.session); if (!data.session) setCarregando(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSessao(s); if (!s) { setPerfil(null); setCarregando(false) } })
    return () => sub.subscription.unsubscribe()
  }, [])

  const carregarPerfil = (id) => supabase.from('profiles').select('*').eq('id', id).single()
    .then(({ data }) => { setPerfil(data); setCarregando(false) })

  useEffect(() => {
    if (!sessao?.user) return
    setCarregando(true)
    carregarPerfil(sessao.user.id)
  }, [sessao?.user?.id])

  const valor = {
    sessao, perfil, carregando,
    usuario: sessao?.user || null,
    isAdmin: perfil?.role === 'admin',
    supervisao: perfil?.supervisao || null,
    recarregarPerfil: () => sessao?.user && carregarPerfil(sessao.user.id),
    entrar: (email, senha) => supabase.auth.signInWithPassword({ email, password: senha }),
    sair: () => supabase.auth.signOut(),
  }
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
