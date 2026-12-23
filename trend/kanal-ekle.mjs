#!/usr/bin/env node
// Kullanım: node --env-file=trend/.env trend/kanal-ekle.mjs rakip @kanaladi [@digeri ...]
//           node --env-file=trend/.env trend/kanal-ekle.mjs kendi @kumesedair
import { youtube } from './kaynaklar/youtube.mjs';
import { supabaseDepo } from './depo/supabase.mjs';

const [rol, ...tanimlar] = process.argv.slice(2);
if (!['rakip', 'kendi'].includes(rol) || !tanimlar.length) {
  console.error('Kullanım: kanal-ekle.mjs <rakip|kendi> <@kanaladi | kanal kimliği> ...');
  process.exit(1);
}
const yt = youtube({ anahtar: process.env.YOUTUBE_API_KEY });
const depo = supabaseDepo({ url: process.env.SUPABASE_URL, anahtar: process.env.SUPABASE_SECRET_KEY });
for (const tanim of tanimlar) {
  const kanal = await yt.kanalBul(tanim);
  if (!kanal) {
    console.log(`Bulunamadı: ${tanim}`);
    continue;
  }
  await depo.rolAta({ ...kanal, guncellendi_at: new Date().toISOString() }, rol);
  console.log(`Eklendi (${rol}): ${kanal.ad}`);
}
