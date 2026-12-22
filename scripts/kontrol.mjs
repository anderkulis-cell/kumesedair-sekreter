#!/usr/bin/env node
// Günlük paket kalite denetimi (kodla, 0 token). Kullanım: node scripts/kontrol.mjs [data/paket/TARIH.json]
// Hata varsa çıkış kodu 1; her hata hangi konu/alanda olduğunu yazar. Claude hataları düzeltip yeniden çalıştırır.
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
let dosya = process.argv[2];
if (!dosya) {
  const gunler = (await readdir(join(kok, 'data', 'paket'))).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  dosya = join('data', 'paket', gunler.at(-1));
}
const p = JSON.parse(await readFile(join(kok, dosya), 'utf8'));

const hatalar = [];
const uyarilar = [];
const hata = (k, alan, m) => hatalar.push(`[Konu ${k}] ${alan}: ${m}`);
const uyari = (k, alan, m) => uyarilar.push(`[Konu ${k}] ${alan}: ${m}`);
const kelime = (t) => (t.match(/[\p{L}\p{N}']+/gu) ?? []).length;
const KORKU = /kuş gribi|kuşgribi|veba|newcastle|salgın|karantina|itlaf|imha|toplu öl|ölüm olursa|tavuk ölür|ölüyorsa|tehlike|felaket|kıyım|yasaklan|yasak getir|panik/i;
const YASAK = /ben veteriner değilim|teşhis koymam|teşhis koymak bende değil|yapay zek|algoritma|gemini|chatgpt|keşfedelim|derinlemesine|kapsamlı rehber|günümüzde|dünyasına dalış|önemle belirtmek|hayati önem|unutmayın|sonuç olarak|\bayrıca\b|dolayısıyla|şüphesiz/i;
const emojiSay = (t) => (t.match(/\p{Extended_Pictographic}/gu) ?? []).length;
const sn = (z) => { const m = z.match(/(\d+):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };

if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tarih ?? '')) hata(0, 'tarih', 'geçerli değil');
if (!Array.isArray(p.konular) || p.konular.length < 1) hata(0, 'konular', 'boş');

// Yazım: "kümen/kümende/kümeni" hatalıdır (doğrusu kümesin, kümesinde, kümesini)
{ const t = JSON.stringify(p).match(/\bkümen\w*/gi); if (t) hata(0, 'yazım', `hatalı biçim: ${[...new Set(t)].join(', ')} (kümesin / kümesinde / kümesini yaz)`); }

// Kullanıcı istemiyor: "Durun, ..." ile seyirciyi durdurma kalıbı
if (/(^|[.?!…"]\s*|\\n)durun\s*[,.!]/iu.test(JSON.stringify(p))) hata(0, 'kalıp', '"Durun, ..." kalıbı yasak; cümleyi doğal konuşmayla yeniden yaz');

(p.konular ?? []).forEach((k, i) => {
  const n = i + 1;
  const s = (k.shorts?.seslendirme ?? '').trim();
  const y = k.yatay?.seslendirme?.trim() ?? '';
  const yt = k.youtube ?? {}, ig = k.instagram ?? {}, fb = k.facebook ?? {}, kapak = k.kapak ?? {};

  // alanlar
  for (const [a, v] of Object.entries({ baslik: k.baslik, neden_simdi: k.neden_simdi, 'shorts.seslendirme': s, 'kapak.yazi': kapak.yazi, 'youtube.aciklama': yt.aciklama, 'instagram.aciklama': ig.aciklama, 'facebook.aciklama': fb.aciklama, 'youtube.sabit_yorum': yt.sabit_yorum })) {
    if (!v || !String(v).trim()) hata(n, a, 'boş');
  }
  if (typeof k.hassas !== 'boolean') hata(n, 'hassas', 'true/false olmalı');
  if (!Array.isArray(k.kaynaklar)) hata(n, 'kaynaklar', 'dizi olmalı');
  // Haber/kurum açıklaması içeren metin için resmi kaynak zorunlu
  { const tum = [k.baslik, k.shorts?.seslendirme, k.yatay?.seslendirme, JSON.stringify(k.youtube)].join(' ');
    const HABER = /kaymakamlı|valiliğ|valilik|müdürlüğü(nün)?\s+(açıklama|duyur)|bakanlığ\w*\s+(açıkla|duyur)|haberlerde|haberine göre|resmi açıklama|açıklama yaptı|duyurdu|karar aldı|TÜİK|Resmî? Gazete/i;
    if (HABER.test(tum)) {
      const ks = Array.isArray(k.kaynaklar) ? k.kaynaklar : [];
      const resmi = ks.filter((x) => /^https:\/\/[^ ]+/.test(x.url ?? '') && /\.gov\.tr|resmigazete|tuik\.gov|bakanlik|valilik|kaymakamlik/i.test(x.url ?? ''));
      if (!resmi.length) hata(n, 'kaynaklar', 'metinde haber/kurum açıklaması var ama resmi kaynak (.gov.tr bağlantısı) yok: haberi çıkar ya da resmi kaynağı ekle');
      if (!/Kaynak/i.test(k.youtube?.aciklama ?? '') || !resmi.every((x) => (k.youtube?.aciklama ?? '').includes(x.url))) hata(n, 'youtube.aciklama', 'haber içeren konuda "Kaynak: kurum – bağlantı" satırı (tüm resmi bağlantılarla) olmalı');
    } else if (!/Kaynak/i.test(k.youtube?.aciklama ?? '')) hata(n, 'youtube.aciklama', '"Kaynak:" satırı yok');
  }
  if (!Array.isArray(k.kontrol_et) || !k.kontrol_et.length) hata(n, 'kontrol_et', 'en az 1 madde olmalı');

  // Shorts
  const sk = kelime(s);
  if (sk < 80 || sk > 140) hata(n, 'shorts', `${sk} kelime; 80-140 olmalı`);
  const son = s.slice(-260);
  if (!/beğen/i.test(son) || !/kaydet|kaydedin/i.test(son) || !/abone/i.test(son)) hata(n, 'shorts kapanış', 'son cümlelerde "beğen, kaydet, abone ol" üçü de olmalı');
  if (!/\?/.test(son)) hata(n, 'shorts kapanış', 'sonda yorum sorusu (?) yok');
  if (/^(merhaba|selam|herkese|arkadaşlar|hoş geldin)/i.test(s)) hata(n, 'shorts giriş', 'selamlamayla başlıyor');
  if (/(^|[^\p{L}])(sen|sana|senin|seni|sende)([^\p{L}]|$)/iu.test(s)) hata(n, 'shorts', '"siz" hitabı kullan; sen/sana/senin yok');
  if (/\([^)]{5,}\)/.test(s)) hata(n, 'shorts', 'parantez içi çekim notu olmamalı');
  if (!/^\S[^.?!]{0,200}[.?!]/.test(s)) uyari(n, 'shorts giriş', 'ilk cümle çok uzun');

  // Yatay: yalnızca 1. konuda dolu olmalı
  if (!y) hata(n, 'yatay', 'yatay metin her konuda zorunlu (en az 800 kelime, 6-10 dk)');
  if (y) {
    const yk = kelime(y);
    if (yk < 800) hata(n, 'yatay', `${yk} kelime; en az 800 olmalı (6-10 dk)`);
    if (yk > 1400) hata(n, 'yatay', `${yk} kelime; en fazla 1400 olmalı (10 dk üstü)`);
    if (!/beğen/i.test(y) || !/abone/i.test(y)) hata(n, 'yatay', 'beğen/abone çağrısı yok (metinde bir kez doğal geçmeli)');
    if (!/yorum/i.test(y.slice(-450))) hata(n, 'yatay', 'son paragrafta yorum çağrısı yok');
    if (/\[\d+:\d{2}|^\s*[-*•] /m.test(y)) hata(n, 'yatay', 'zaman damgası ya da madde işareti olmamalı (düz paragraflar)');
    if (/\([^)]{5,}\)/.test(y)) hata(n, 'yatay', 'parantez içi çekim notu olmamalı (düz okunacak metin)');
    if (/(^|[^\p{L}])(sen|sana|senin|seni|sende)([^\p{L}]|$)/iu.test(y)) hata(n, 'yatay', '"siz" hitabı kullan; sen/sana/senin yok');
    if (y.split(/\n\s*\n/).length < 10) hata(n, 'yatay', 'en az 10 paragraf olmalı (akıcı, bölümlü anlatım)');
    const beklenen = (yk / 130) * 60;
    const sm = String(k.yatay.sure ?? ''); const sureSn = /\d+:\d{2}/.test(sm) ? sn(sm) : parseFloat((sm.match(/\d+(?:[.,]\d+)?/) ?? [''])[0].replace(',', '.')) * 60;
    if (Number.isFinite(sureSn) && Math.abs(sureSn - beklenen) > beklenen * 0.35) hata(n, 'yatay.sure', `"${k.yatay.sure}" kelime sayısıyla uyuşmuyor (≈ ${(beklenen / 60).toFixed(1)} dk)`);
  }

  // Kapak
  if (!Array.isArray(kapak.promptlar) || kapak.promptlar.length < 2) hata(n, 'kapak.promptlar', 'dikey 9:16 ve yatay 16:9 için 2 istem olmalı');
  else {
    if (!kapak.promptlar.some((x) => /9:16|dikey/i.test(x))) hata(n, 'kapak.promptlar', 'dikey (9:16) istem yok');
    if (!kapak.promptlar.some((x) => /16:9|yatay/i.test(x))) hata(n, 'kapak.promptlar', 'yatay (16:9) istem yok');
  }
  const ky = kelime(kapak.yazi ?? '');
  if (ky < 2 || ky > 6) hata(n, 'kapak.yazi', `${ky} kelime; 2-6 olmalı`);

  // YouTube
  if (!Array.isArray(yt.basliklar) || yt.basliklar.length < 2) hata(n, 'youtube.basliklar', '2 alternatif olmalı');
  else yt.basliklar.forEach((b, j) => { if (b.length < 40 || b.length > 75) hata(n, `youtube.basliklar[${j}]`, `${b.length} karakter; 40-75 olmalı`); });
  if (!Array.isArray(yt.etiketler) || yt.etiketler.length < 8 || yt.etiketler.length > 12) hata(n, 'youtube.etiketler', '8-12 ifade olmalı');
  const a = yt.aciklama ?? '';
  if (!/bilgilendirme amaçlıdır/i.test(a)) hata(n, 'youtube.aciklama', '"Bu video bilgilendirme amaçlıdır" notu yok');
  const hs = a.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  if (hs.length > 3) hata(n, 'youtube.aciklama', `${hs.length} hashtag; en fazla 3`);
  if (a.trim() && !/#[\p{L}\p{N}_]+\s*$/u.test(a.trim())) hata(n, 'youtube.aciklama', 'hashtagler en sonda olmalı');
  if (!/\?/.test(yt.sabit_yorum ?? '')) hata(n, 'youtube.sabit_yorum', 'soru olmalı');
  if (!/\b0:00\b/.test(a)) hata(n, 'youtube.aciklama', 'yatay video için bölüm zamanları (0:00 ...) yok');

  // Instagram / Facebook
  if (!Array.isArray(ig.hashtag) || ig.hashtag.length < 1 || ig.hashtag.length > 3) hata(n, 'instagram.hashtag', '1-3 hashtag olmalı');
  else ig.hashtag.forEach((h) => { if (!/^#[\p{L}\p{N}_]+$/u.test(h)) hata(n, 'instagram.hashtag', `"${h}" geçersiz (# ile başlayıp bitişik olmalı)`); });
  if (!/\?|kaydet|yorum/i.test(ig.aciklama ?? '')) hata(n, 'instagram.aciklama', 'etkileşim çağrısı (soru/kaydet/yorum) yok');
  if (!/\?|yorum/i.test(fb.aciklama ?? '')) hata(n, 'facebook.aciklama', 'soru/yorum çağrısı yok');

  // Hassas konu
  const hepsi = JSON.stringify(k);
  if (k.hassas && !/veteriner/i.test(s + y + a)) hata(n, 'hassas', 'veteriner hekime yönlendirme yok');
  if (/\b\d+\s*(gün|hafta)\s*(boyunca|karantina|tut)/i.test(s + y) && k.hassas) uyari(n, 'hassas', 'süre/sayı verilmiş; kaynakla doğrulanmadıysa çıkar');

  // Korku/panik yasağı: başlık, neden_simdi, Shorts, yatay, YouTube, Instagram, Facebook
  for (const [ad, s] of Object.entries({ baslik: k.baslik, neden: k.neden_simdi, shorts: k.shorts?.seslendirme, yatay: k.yatay?.seslendirme, yt: JSON.stringify(k.youtube), ig: k.instagram?.aciklama, fb: k.facebook?.aciklama })) { const mm = String(s ?? '').match(KORKU); if (mm) hata(n, ad, `korku/panik kelimesi: "${mm[0]}" (salgın/hastalık/ölüm konusu yasak)`); }
  if (k.hassas === true) hata(n, 'hassas', 'hassas konu seçilmemeli (hastalık/salgın)');
  // Ton ve yasaklar
  const metinler = { shorts: s, yatay: y, 'youtube.aciklama': a, 'instagram.aciklama': ig.aciklama ?? '', 'facebook.aciklama': fb.aciklama ?? '', baslik: k.baslik ?? '' };
  for (const [ad, t] of Object.entries(metinler)) {
    const m = t.match(YASAK);
    if (m) hata(n, ad, `yasak kalıp: "${m[0]}"`);
    if (emojiSay(t) > 2) hata(n, ad, `${emojiSay(t)} emoji; en fazla 2`);
    if (/!{2,}/.test(t)) hata(n, ad, 'art arda ünlem');
  }
  if (hepsi.length < 800) hata(n, 'genel', 'paket çok kısa');
});

const basliklar = (p.konular ?? []).map((k) => (k.baslik ?? '').trim().toLowerCase());
if (new Set(basliklar).size !== basliklar.length) hatalar.push('[Genel] aynı başlıkla iki konu var');

for (const u of uyarilar) console.log('UYARI  ' + u);
for (const h of hatalar) console.log('HATA   ' + h);
console.log(`\n${dosya}: ${hatalar.length} hata, ${uyarilar.length} uyarı`);
process.exit(hatalar.length ? 1 : 0);
