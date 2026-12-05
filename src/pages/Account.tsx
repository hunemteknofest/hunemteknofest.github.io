import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useWorkspace } from '../lib/workspace'
import { Avatar } from '../components/ui'
import { removeAvatar, uploadAvatar } from '../lib/avatar'

export default function Account() {
  const { me, profileById, reload } = useWorkspace()
  const profile = profileById(me)
  const [name, setName] = useState('')
  const [nameMsg, setNameMsg] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [msg, setMsg] = useState('')
  const [photoMsg, setPhotoMsg] = useState('')
  const [uname, setUname] = useState('')
  const [unameMsg, setUnameMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function photo(run: () => Promise<void>, done: string) {
    setBusy(true)
    setPhotoMsg('')
    try {
      await run()
      setPhotoMsg(done)
      await reload()
    } catch (e) {
      setPhotoMsg(`Olmadı: ${(e as Error).message}`)
    }
    setBusy(false)
  }

  useEffect(() => setName(profile?.full_name ?? ''), [profile?.full_name])
  useEffect(() => setUname(profile?.username ?? ''), [profile?.username])

  async function saveUsername(e: FormEvent) {
    e.preventDefault()
    const n = uname.trim().toLowerCase()
    const { error } = await supabase.rpc('change_username', { new_name: n })
    if (error) return setUnameMsg(error.message)
    await supabase.auth.refreshSession()
    setUnameMsg(`Kaydedildi. Bundan sonra "${n}" ile giriş yapacaksın.`)
    reload()
  }

  async function saveName(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() || null }).eq('id', me)
    setNameMsg(error ? `Kaydedilemedi: ${error.message}` : 'Ad kaydedildi.')
    reload()
  }

  async function savePw(e: FormEvent) {
    e.preventDefault()
    if (pw !== pw2) return setMsg('İki şifre aynı değil.')
    if (pw.length < 6) return setMsg('Şifre en az 6 karakter olmalı.')
    const { error } = await supabase.auth.updateUser({ password: pw })
    setMsg(error ? `Değiştirilemedi: ${error.message}` : 'Şifre değişti.')
    setPw('')
    setPw2('')
  }

  return (
    <div className="page account">
      <div className="account-head">
        <label className={`avatar-edit ${busy ? 'busy' : ''}`} title="Fotoğrafı değiştir">
          <Avatar p={profile} size={72} />
          <span className="avatar-edit-hint">Değiştir</span>
          <input type="file" accept="image/*" hidden disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) photo(() => uploadAvatar(me, f), 'Fotoğraf kaydedildi.')
            }} />
        </label>
        <div>
          <h1>{profile?.full_name || profile?.username}</h1>
          <p className="muted">Kullanıcı adı: {profile?.username}</p>
          <div className="photo-actions">
            <span className="muted">{busy ? 'Yükleniyor…' : photoMsg || 'Fotoğrafa tıklayıp yenisini seç.'}</span>
            {profile?.avatar_url && !busy && (
              <button className="photo-remove" onClick={() => photo(() => removeAvatar(me), 'Fotoğraf kaldırıldı.')}>Kaldır</button>
            )}
          </div>
        </div>
      </div>
      <form className="panel" onSubmit={saveName}>
        <h3>Görünen ad</h3>
        <input value={name} placeholder="Ad Soyad" onChange={(e) => setName(e.target.value)} />
        {nameMsg && <p className="note">{nameMsg}</p>}
        <button className="btn">Adı kaydet</button>
      </form>
      <form className="panel" onSubmit={saveUsername}>
        <h3>Kullanıcı adı</h3>
        <p className="muted panel-hint">Girişte bunu yazarsın. İngilizce harf, rakam, nokta, alt çizgi ve tire kullanılabilir.</p>
        <input value={uname} placeholder="kullanici.adi" autoComplete="username" spellCheck={false}
          autoCapitalize="none" maxLength={30} onChange={(e) => { setUname(e.target.value); setUnameMsg('') }} />
        {unameMsg && <p className="note">{unameMsg}</p>}
        <button className="btn" disabled={!uname.trim() || uname.trim().toLowerCase() === profile?.username}>Kullanıcı adını kaydet</button>
      </form>
      <form className="panel" onSubmit={savePw}>
        <h3>Şifre değiştir</h3>
        <input type="password" placeholder="Yeni şifre" value={pw} autoComplete="new-password"
          onChange={(e) => setPw(e.target.value)} />
        <input type="password" placeholder="Yeni şifre (tekrar)" value={pw2} autoComplete="new-password"
          onChange={(e) => setPw2(e.target.value)} />
        {msg && <p className="note">{msg}</p>}
        <button className="btn" disabled={!pw}>Şifreyi değiştir</button>
      </form>
    </div>
  )
}
