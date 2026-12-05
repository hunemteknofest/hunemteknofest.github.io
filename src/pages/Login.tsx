import { useState, type FormEvent } from 'react'
import { supabase, usernameToEmail } from '../lib/supabase'

type Mode = 'login' | 'signup' | 'sent'

export default function Login() {
  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const go = (m: Mode) => { setMode(m); setError(''); setPassword(''); setPassword2('') }

  async function login(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password })
    if (error) {
      const { data: pending } = await supabase.rpc('signup_pending', { p_username: username })
      setError(pending ? 'Başvurun henüz onaylanmadı. Ekipten biri onaylayınca girebilirsin.' : 'Kullanıcı adı veya şifre hatalı.')
    }
    setBusy(false)
  }

  async function signup(e: FormEvent) {
    e.preventDefault()
    if (password !== password2) return setError('İki şifre aynı değil.')
    if (password.length < 6) return setError('Şifre en az 6 karakter olmalı.')
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc('request_signup', {
      p_username: username, p_full_name: fullName, p_password: password,
    })
    setBusy(false)
    if (error) return setError(error.message)
    setUsername(username.trim().toLowerCase())
    go('sent')
  }

  const head = (
    <>
      <img className="login-logo" src="./hacettepe.png" alt="Hacettepe Üniversitesi" width="54" height="81" />
      <h1>HÜNEM Görev Takip</h1>
      <p className="login-sub">Hacettepe Nükleer Enerji Mühendisliği Teknofest ekibi</p>
    </>
  )

  if (mode === 'sent')
    return (
      <div className="center">
        <div className="login">
          {head}
          <div className="login-sent">
            <b>Başvurun alındı.</b>
            <p>
              Ekip üyeleri başvurunu inceleyecek. Onaylanınca <b>{username}</b> kullanıcı adı ve seçtiğin
              şifreyle giriş yapabilirsin.
            </p>
          </div>
          <button className="btn" onClick={() => go('login')}>Giriş ekranına dön</button>
        </div>
      </div>
    )

  if (mode === 'signup')
    return (
      <div className="center">
        <form className="login" onSubmit={signup}>
          {head}
          <p className="muted">Başvurunu gönder, ekip onaylayınca hesabın açılır.</p>
          <input placeholder="Kullanıcı adı (ör. ali.yilmaz)" autoComplete="username" value={username} autoFocus
            spellCheck={false} autoCapitalize="none" maxLength={30} onChange={(e) => setUsername(e.target.value)} />
          <input placeholder="Ad Soyad" autoComplete="name" value={fullName} maxLength={60}
            onChange={(e) => setFullName(e.target.value)} />
          <input placeholder="Şifre (en az 6 karakter)" autoComplete="new-password" type="password" value={password}
            onChange={(e) => setPassword(e.target.value)} />
          <input placeholder="Şifre (tekrar)" autoComplete="new-password" type="password" value={password2}
            onChange={(e) => setPassword2(e.target.value)} />
          {error && <p className="error">{error}</p>}
          <button className="btn" disabled={busy || !username.trim() || !fullName.trim() || !password || !password2}>
            {busy ? 'Gönderiliyor…' : 'Kayıt ol'}
          </button>
          <p className="login-switch">Hesabın var mı? <button type="button" onClick={() => go('login')}>Giriş yap</button></p>
        </form>
      </div>
    )

  return (
    <div className="center">
      <form className="login" onSubmit={login}>
        {head}
        <p className="muted">Ekip hesabınla giriş yap.</p>
        <input placeholder="Kullanıcı adı" autoComplete="username" value={username}
          onChange={(e) => setUsername(e.target.value)} autoFocus />
        <input placeholder="Şifre" autoComplete="current-password" type="password" value={password}
          onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy || !username || !password}>{busy ? 'Giriş yapılıyor…' : 'Giriş yap'}</button>
        <p className="login-switch">Hesabın yok mu? <button type="button" onClick={() => go('signup')}>Kayıt ol</button></p>
      </form>
    </div>
  )
}
