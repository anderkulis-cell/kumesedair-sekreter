#!/usr/bin/env node
// Adım 1 (0 token): ücretsiz kaynaklardan ham trend verisi toplar.
// Kaynaklar: Google Trends (TR günlük), YouTube/Google otomatik tamamlama, Google Haberler RSS.
// Çıktı: data/ham/YYYY-MM-DD.json
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const bugun = new Date().toISOString().slice(0, 10);
const UA = { 'User-Agent': 'Mozilla/5.0' };

// Kanalın nişi: tohum aramalar. Gerekirse buradan genişlet.
const TOHUMLAR = [
  'tavuk', 'tavuklar neden', 'civciv', 'kuluçka', 'yumurta tavuğu',
  'kümes', 'tavuk yemi', 'horoz', 'tavuk hastalığı', 'köy tavuğu',
];
const HABER_SORGULARI = ['tavuk kümes', 'yumurta fiyatları', 'kanatlı hayvan hastalığı', 'kuş gribi', 'civciv'];

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const etiketSil = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').trim();
const xmlDeger = (blok, etiket) => {
  const m = blok.match(new RegExp(`<${etiket}[^>]*>([\\s\\S]*?)</${etiket}>`));
  return m ? etiketSil(m[1]) : '';
};
const ogeler = (xml) => xml.split('<item>').slice(1).map((b) => b.split('</item>')[0]);

async function getir(url) {
  try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
    return r.ok ? r : null;
  } catch {
    return null;
  }
}

async function genelTrendler() {
  const r = await getir('https://trends.google.com/trending/rss?geo=TR');
  if (!r) return [];
  return ogeler(await r.text()).map((b) => ({
    baslik: xmlDeger(b, 'title'),
    trafik: xmlDeger(b, 'ht:approx_traffic'),
  }));
}

async function oneriler(q, ds) {
  const u = new URL('https://suggestqueries.google.com/complete/search');
  u.searchParams.set('client', 'firefox');
  if (ds) u.searchParams.set('ds', ds);
  u.searchParams.set('hl', 'tr');
  u.searchParams.set('gl', 'TR');
  u.searchParams.set('q', q);
  const r = await getir(u);
  if (!r) return [];
  try {
    const veri = JSON.parse(new TextDecoder('utf-8').decode(await r.arrayBuffer()));
    return Array.isArray(veri?.[1]) ? veri[1] : [];
  } catch {
    return [];
  }
}

async function aramaOnerileri() {
  const sayac = new Map();
  for (const tohum of TOHUMLAR) {
    for (const [ad, ds] of [['youtube', 'yt'], ['google', '']]) {
      const liste = await oneriler(tohum, ds);
      liste.forEach((o, i) => {
        const k = o.toLocaleLowerCase('tr');
        const e = sayac.get(k) ?? { oneri: o, kaynaklar: new Set(), puan: 0 };
        e.kaynaklar.add(ad);
        e.puan += 10 - i;
        sayac.set(k, e);
      });
      await bekle(250);
    }
  }
  return [...sayac.values()]
    .map((e) => ({ oneri: e.oneri, kaynaklar: [...e.kaynaklar], puan: e.puan }))
    .sort((a, b) => b.puan - a.puan)
    .slice(0, 60);
}

async function haberler() {
  const cikti = [];
  for (const q of HABER_SORGULARI) {
    const u = `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:3d')}&hl=tr&gl=TR&ceid=TR:tr`;
    const r = await getir(u);
    if (r) {
      for (const b of ogeler(await r.text()).slice(0, 5)) {
        cikti.push({ sorgu: q, baslik: xmlDeger(b, 'title'), kaynak: xmlDeger(b, 'source'), tarih: xmlDeger(b, 'pubDate'), link: xmlDeger(b, 'link') });
      }
    }
    await bekle(250);
  }
  return cikti;
}

const [trendler, oneriListesi, haberListesi] = await Promise.all([genelTrendler(), aramaOnerileri(), haberler()]);
const ham = { tarih: bugun, genelTrendler: trendler, aramaOnerileri: oneriListesi, haberler: haberListesi };
await mkdir(join(kok, 'data', 'ham'), { recursive: true });
await writeFile(join(kok, 'data', 'ham', `${bugun}.json`), JSON.stringify(ham, null, 2), 'utf8');
console.log(`Ham veri yazıldı: trend ${trendler.length}, öneri ${oneriListesi.length}, haber ${haberListesi.length}`);
if (!trendler.length && !oneriListesi.length && !haberListesi.length) process.exit(1);
