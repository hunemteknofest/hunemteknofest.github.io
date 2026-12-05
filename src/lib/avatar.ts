import { supabase } from './supabase'

const SIZE = 256

// Centre-crop to a square and shrink to 256 px WebP (~20-30 KB) in the browser,
// so only small files ever reach Storage
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file)
  const side = Math.min(img.width, img.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  canvas.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
  img.close()
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Fotoğraf okunamadı'))), 'image/webp', 0.85))
}

// Remove every file in the person's folder except `keep`
async function clearOld(me: string, keep?: string) {
  const { data } = await supabase.storage.from('avatars').list(me)
  const old = (data ?? []).map((f) => `${me}/${f.name}`).filter((p) => p !== keep)
  if (old.length) await supabase.storage.from('avatars').remove(old)
}

// New file name each time: browsers cache by address, so a changed photo shows at once
export async function uploadAvatar(me: string, file: File) {
  if (!file.type.startsWith('image/')) throw new Error('Bir fotoğraf dosyası seç.')
  const blob = await shrink(file)
  const path = `${me}/${Date.now()}.webp`
  const up = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' })
  if (up.error) throw up.error
  const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
  const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', me)
  if (error) throw error
  await clearOld(me, path)
}

export async function removeAvatar(me: string) {
  const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', me)
  if (error) throw error
  await clearOld(me)
}
