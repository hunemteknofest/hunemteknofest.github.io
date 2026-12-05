# Görev Takip

HÜNEM Teknofest ekibinin görev takip sitesi: https://hunemteknofest.github.io/

Ön yüz React + Vite (GitHub Pages), veri ve giriş Supabase.

Yapı: **Alan** (Nötronik, Termal Hidrolik) → **Pano** (Görev takip çizelgesi) →
**Sütun** (Fikirler, Yapılacak, Yapılıyor, İnceleniyor, Yapıldı) → **Görev**
(başlık, açıklama, atanan kişi, son tarih).

## Kurulum

1. supabase.com'da proje aç.
2. SQL Editor'de `supabase/migrations/20261205000000_init.sql` dosyasını çalıştır
   (ya da Supabase CLI ile `supabase db push`).
3. Authentication > Sign In / Providers: "Allow new users to sign up" kapalı,
   Email provider açık, "Confirm email" kapalı.
4. `.env.example` → `.env.local` kopyala, Project Settings > API'den URL ve
   anon (publishable) anahtarı yaz.
5. `npm install && npm run dev`

## Kullanıcı yönetimi (terminal)

`.env` dosyasındaki gizli anahtarla çalışır (git'e girmez, siteye konmaz):

```
npm run kullanici -- ekle <kullaniciadi> <sifre> "Ad Soyad"
npm run kullanici -- liste
npm run kullanici -- sifre <kullaniciadi> <yeni-sifre>
npm run kullanici -- ad <eski-ad> <yeni-ad>
npm run kullanici -- sil <kullaniciadi>
```

Yeni kişi giriş ekranındaki "Kayıt ol" ile başvurur; ekipten biri "Proje
üyeleri" sayfasında onaylayınca o kullanıcı adı ve şifreyle girebilir.
Kişi siteye kullanıcı adı ve şifreyle girer; kullanıcı adını, şifresini ve
fotoğrafını Hesap sayfasından değiştirir.
Arka planda giriş e-postası `kullaniciadi@gorev.local` olur.

## Veritabanı değişikliği

Yeni dosya `supabase/migrations/` altına, sonra `npx supabase db push --remote`.

## Takvim linki (sunucu fonksiyonu)

Proje takvimindeki "Takvimine ekle" linkleri `supabase/functions/takvim/`
fonksiyonundan gelir (Google/Apple takvimi için `.ics`). Değiştirince:

```
npx supabase functions deploy takvim --no-verify-jwt --use-api
```

`--no-verify-jwt` şart: takvim uygulamaları giriş yapamaz, kişiye özel gizli
link anahtar görevi görür.

## Yayınlama

```
npm run yayinla
```

Siteyi `.env.local` ile derler ve `gh-pages` dalına gönderir; GitHub Pages
bir iki dakikada günceller. Supabase'in yayımlanabilir anahtarı derlenmiş
koda girer, bu normaldir (veriyi giriş ve RLS kuralları korur). Gizli anahtar
(`.env`) hiçbir zaman derlemeye girmez.
