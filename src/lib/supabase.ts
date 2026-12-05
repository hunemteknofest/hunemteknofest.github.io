import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing')

// Users log in with a username; Supabase Auth needs an email, so we map
// "ali" -> "ali@gorev.local". Nobody ever sees or receives mail at it.
export const USERNAME_DOMAIN = 'gorev.local'
export const usernameToEmail = (u: string) =>
  `${u.trim().toLowerCase()}@${USERNAME_DOMAIN}`
