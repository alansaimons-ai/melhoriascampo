import { createClient } from '@supabase/supabase-js'

// Valores públicos do projeto Supabase (a chave "publishable" foi feita para ficar no site).
// As variáveis da Vercel, se existirem, têm prioridade.
const PADRAO_URL = 'https://edrnecnhjmbictlacoav.supabase.co'
const PADRAO_KEY = 'sb_publishable_6s3g1W-9xPCnwhmPMrzchA_7axPSzvp'

const url = import.meta.env.VITE_SUPABASE_URL || PADRAO_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || PADRAO_KEY

export const supabaseConfigurado = Boolean(url && key)
export const supabase = supabaseConfigurado ? createClient(url, key) : null
