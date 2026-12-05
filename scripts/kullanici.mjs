// User admin with the secret key (.env). Run:
//   npm run kullanici -- ekle <kullaniciadi> <sifre> ["Ad Soyad"]
//   npm run kullanici -- liste
//   npm run kullanici -- sifre <kullaniciadi> <yeni-sifre>
//   npm run kullanici -- ad <eski> <yeni>
//   npm run kullanici -- sil <kullaniciadi>
import { createClient } from '@supabase/supabase-js'

const DOMAIN = 'gorev.local' // must match src/lib/supabase.ts
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw new Error('.env eksik')

const client = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const admin = client.auth.admin

const [cmd, user, arg, fullName] = process.argv.slice(2)
const email = (u) => `${u.trim().toLowerCase()}@${DOMAIN}`

async function findUser(u) {
  const { data, error } = await admin.listUsers({ perPage: 1000 })
  if (error) throw error
  const found = data.users.find((x) => x.email === email(u))
  if (!found) throw new Error(`kullanıcı yok: ${u}`)
  return found
}

if (cmd === 'ekle' && user && arg) {
  const { error } = await admin.createUser({
    email: email(user), password: arg, email_confirm: true,
    user_metadata: fullName ? { full_name: fullName } : {},
  })
  console.log(error ? `Hata: ${error.message}` : `Eklendi: ${user}`)
} else if (cmd === 'liste') {
  const { data, error } = await admin.listUsers({ perPage: 1000 })
  if (error) throw error
  for (const u of data.users)
    console.log(u.email.split('@')[0], u.user_metadata?.full_name ?? '', u.last_sign_in_at ?? '(hiç girmedi)')
} else if (cmd === 'sifre' && user && arg) {
  const u = await findUser(user)
  const { error } = await admin.updateUserById(u.id, { password: arg })
  console.log(error ? `Hata: ${error.message}` : `Şifre değişti: ${user}`)
} else if (cmd === 'ad' && user && arg) {
  // Username change: login email and profile together
  const u = await findUser(user)
  const n = arg.trim().toLowerCase()
  if (!/^[a-z0-9._-]{3,30}$/.test(n)) throw new Error('3-30 karakter; İngilizce harf, rakam, . _ -')
  const { error } = await admin.updateUserById(u.id, { email: email(n), email_confirm: true })
  if (error) throw error
  const p = await client.from('profiles').update({ username: n }).eq('id', u.id)
  console.log(p.error ? `Hata: ${p.error.message}` : `Değişti: ${user} -> ${n}`)
} else if (cmd === 'sil' && user) {
  const u = await findUser(user)
  // Profile photo files are not removed with the account: clear them first
  const { data: files } = await client.storage.from('avatars').list(u.id)
  if (files?.length) await client.storage.from('avatars').remove(files.map((f) => `${u.id}/${f.name}`))
  const { error } = await admin.deleteUser(u.id)
  console.log(error ? `Hata: ${error.message}` : `Silindi: ${user}`)
} else {
  console.log('Kullanım: ekle <ad> <sifre> ["Ad Soyad"] | liste | sifre <ad> <yeni> | ad <eski> <yeni> | sil <ad>')
}
