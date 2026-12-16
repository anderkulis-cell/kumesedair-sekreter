#!/usr/bin/env node
// Adım 2 (ücretsiz Gemini): ham veriyi okur, Kümesedair'e uyan adayları seçer,
// Google Arama ile doğrular, kaynaklı kısa özet çıkarır.
// Çıktı: data/ozet/YYYY-MM-DD.json  (Claude'un yazım adımı bunu okur)
// Gerekli: GEMINI_API_KEY (ortam değişkeni; koda yazılmaz). İsteğe bağlı: GEMINI_MODEL.
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const bugun = new Date().toISOString().slice(0, 10);
const ay = bugun.slice(5, 7);
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const KEY = process.env.GEMINI_API_KEY;
if (!KEY) {
  console.error('GEMINI_API_KEY yok. Ayar: GitHub > Settings > Secrets > GEMINI_API_KEY');
  process.exit(2);
}

const oku = async (yol, varsayilan) => {
  try { return JSON.parse(await readFile(join(kok, yol), 'utf8')); } catch { return varsayilan; }
};

const ham = await oku(`data/ham/${bugun}.json`, null);
if (!ham) { console.error('Önce topla.mjs çalışmalı.'); process.exit(1); }
const mevsim = (await oku('data/mevsim.json', {})).months?.[ay] ?? {};
const hafiza = await oku('data/hafiza.json', { kayitlar: [] });

// Son 30 günün önerdiği konular da tekrar sayılır.
let gecmis = [];
try {
  for (const f of (await readdir(join(kok, 'data', 'ozet'))).sort().slice(-30)) {
    if (!f.startsWith(bugun)) {
      const o = await oku(`data/ozet/${f}`, { adaylar: [] });
      gecmis.push(...(o.adaylar ?? []).map((a) => a.baslik));
    }
  }
} catch { /* ilk çalıştırma */ }

const istem = `Sen "Kümesedair" adlı Türkçe YouTube/Instagram/Facebook kanalının araştırma sekreterisin.
Kanal: tavuk, civciv, kuluçka, kümes, yumurta, kanatlı sağlığı ve bakımı; köyden, deneyimli, samimi dil.
Bugün: ${bugun}. Mevsim: ${mevsim.season ?? '?'}; bu ayın kanal konuları: ${(mevsim.topics ?? []).join('; ')}.

HAM VERİ (ücretsiz kaynaklardan bugün toplandı):
Genel Türkiye trendleri: ${JSON.stringify(ham.genelTrendler)}
Tavukla ilgili arama önerileri (puan yüksek = daha çok aranıyor olabilir): ${JSON.stringify(ham.aramaOnerileri.slice(0, 40))}
Haberler (başlık, kaynak, bağlantı): ${JSON.stringify(ham.haberler.map((h) => ({ b: h.baslik, k: h.kaynak, url: h.link })))}

DAHA ÖNCE YAPILAN/ÖNERİLEN KONULAR (tekrarlama): ${JSON.stringify([...hafiza.kayitlar.map((k) => k.baslik), ...gecmis])}

GÖREV:
1. Kümesedair'e gerçekten uyan EN FAZLA 5 aday konu seç. Alakasız genel trendleri (ünlü, spor, siyaset) alma; ancak bir kümes/tavuk bağlantısı doğal ve dürüstse alabilirsin.
2. Web araması yapamıyorsun. YALNIZCA yukarıdaki ham veriye ve kesin bildiğin genel bilgiye dayan. Emin olmadığın olguyu yazma; "ozet" maddelerini kısa tut, kaynağı haber bağlantısıysa "kaynaklar"a ekle, yoksa kaynak listesini boş bırak.
2b. SALGIN/HASTALIK HABERLERİNİ (kuş gribi, veba, Newcastle vb.), resmi yasak/karantina kararlarını, toplu ölümü ve belirti/teşhis konularını ADAY YAPMA; korku ve panik yaratabilecek hiçbir konu önerme. Sakin günlük bakım, mevsim, yumurta, civciv, kuluçka, kümes düzeni konularını seç; adayların en az biri hafif ve keyifli olsun.
2c. Haber ya da kurum açıklamasına dayanan aday için "kaynaklar" alanına YALNIZCA ham veride gerçekten geçen bağlantıları yaz; resmi kurum (kaymakamlık, valilik, tarım müdürlüğü, bakanlık, TÜİK) adresi yoksa o haberi aday yapma. Bağlantı ya da kurum adı uydurma.
3. Sayı, doz, tedavi süresi, ilaç adı UYDURMA. Teşhis/tedavi önerme; sağlıkla ilgiliyse hassas=true yaz. Doğrulanması gereken her şeyi "kontrol_et" alanına yaz.
4. Daha önce yapılan konuların aynısını önerme; yeni bir açı bulabiliyorsan açıyı belirt.

YALNIZCA şu şemada geçerli JSON döndür (başka metin, markdown çiti yok):
{"adaylar":[{"baslik":"...","neden_simdi":"1-2 cümle","nis_uyumu":1-10,"talep_isareti":"hangi veri/kaynak","hassas":false,"ozet":["kaynaklı, kısa olgu 1","olgu 2","olgu 3"],"onerilen_aci":"...","kontrol_et":["doğrulanması gereken nokta"],"arama_ifadeleri":["..."],"kaynaklar":[{"ad":"...","url":"..."}]}]}`;

async function cagir(model) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const govde = { contents: [{ parts: [{ text: istem }] }] };
  if (process.env.GEMINI_ARAMA === '1') govde.tools = [{ google_search: {} }]; // ücretsiz katmanda yok; ücretli hesapta açılabilir
  for (let deneme = 1; deneme <= 2; deneme++) {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(govde),
      signal: AbortSignal.timeout(120000),
    });
    if (r.ok) return r.json();
    if ([429, 500, 503].includes(r.status) && deneme < 2) {
      await new Promise((s) => setTimeout(s, 20000));
      continue;
    }
    throw new Error(`${model} -> Gemini ${r.status}: ${(await r.text()).replace(/\s+/g, ' ').slice(0, 250)}`);
  }
}

// Ücretsiz katmanda arama aracı yok; yalnızca metin üretimi kullanılır. Modeller sırayla denenir,
// ardından hesabın gerçekten erişebildiği flash modelleri otomatik bulunur.
async function bulunanModeller() {
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': KEY } });
    if (!r.ok) return [];
    const { models = [] } = await r.json();
    return models
      .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter((n) => /^gemini-.*flash/.test(n) && !/image|tts|live|audio|robotics|computer|embedding|preview-\d/.test(n))
      .sort((a, b) => (/lite/.test(b) ? 1 : 0) - (/lite/.test(a) ? 1 : 0));
  } catch { return []; }
}
const MODELLER = [...new Set([...(process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : []), 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', ...(await bulunanModeller())])].slice(0, 6);
let yanit, kullanilan;
const hatalar = [];
for (const m of MODELLER) {
  try { yanit = await cagir(m); kullanilan = m; break; } catch (e) { hatalar.push(e.message); console.error(e.message); console.log(`::error::${e.message}`); }
}
if (!yanit) {
  console.error('Hiçbir model yanıt vermedi:\n' + hatalar.join('\n'));
  process.exit(1);
}
const aday = yanit.candidates?.[0];
const metin = (aday?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
const json = metin.replace(/^```(?:json)?\s*|\s*```$/g, '');
let sonuc;
try {
  sonuc = JSON.parse(json.slice(json.indexOf('{'), json.lastIndexOf('}') + 1));
} catch (e) {
  await mkdir(join(kok, 'data', 'hata'), { recursive: true });
  await writeFile(join(kok, 'data', 'hata', `${bugun}-gemini.txt`), metin, 'utf8');
  console.error('Gemini yanıtı JSON olarak okunamadı; ham metin data/hata altına yazıldı.');
  process.exit(1);
}
const aramaKaynaklari = (aday?.groundingMetadata?.groundingChunks ?? []).map((c) => c.web?.uri).filter(Boolean);
const cikti = { tarih: bugun, model: kullanilan, adaylar: sonuc.adaylar ?? [], aramaKaynaklari };
await mkdir(join(kok, 'data', 'ozet'), { recursive: true });
await writeFile(join(kok, 'data', 'ozet', `${bugun}.json`), JSON.stringify(cikti, null, 2), 'utf8');
console.log(`Özet yazıldı: ${cikti.adaylar.length} aday (${kullanilan})`);
