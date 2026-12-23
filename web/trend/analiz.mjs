// Trend hesapları. Tarayıcı ve testler aynı dosyayı kullanır. Veri yoksa null döner, 0 uydurulmaz.
const SAAT = 3600_000;

const sirala = (anliklar) => {
  const tekil = new Map();
  for (const a of anliklar) {
    if (a.recorded_at && a.izlenme !== null && a.izlenme !== undefined) tekil.set(Date.parse(a.recorded_at), a.izlenme);
  }
  return [...tekil].map(([t, izlenme]) => ({ t, izlenme })).sort((a, b) => a.t - b.t);
};

/** Son iki ölçüm arasındaki saatlik ve günlük artış hızı. */
export function artisHizi(anliklar) {
  const s = sirala(anliklar);
  if (s.length < 2) return null;
  const [once, son] = s.slice(-2);
  const saat = (son.t - once.t) / SAAT;
  if (saat <= 0) return null;
  const saatlik = (son.izlenme - once.izlenme) / saat;
  return { saatlik, gunluk: saatlik * 24, aralikSaat: saat };
}

/** Son `saat` saatteki değişim; uygun eski ölçüm yoksa (çeyrekten fazla sapma) null. */
export function degisim(anliklar, saat) {
  const s = sirala(anliklar);
  if (s.length < 2) return null;
  const son = s.at(-1);
  const hedef = son.t - saat * SAAT;
  const bas = s.slice(0, -1).reduce((en, a) => (Math.abs(a.t - hedef) < Math.abs(en.t - hedef) ? a : en));
  if (Math.abs(bas.t - hedef) > (saat * SAAT) / 4) return null;
  return { artis: son.izlenme - bas.izlenme, olculenSaat: (son.t - bas.t) / SAAT };
}

const kucuk = (s) => String(s ?? '').toLocaleLowerCase('tr');

const NIS = /tavu[kğ]|civciv|k[üu]mes|yumurta|kulu[çc]ka|horoz|yarka|pili[çc]|folluk|b[ıi]ld[ıi]rc[ıi]n|chicken|poultry/;
export const ilgiliMi = (v) => NIS.test(kucuk(v.baslik));

const KONULAR = [
  ['Yumurta verimi', /verim|yumurtlam|yumurta (art|say)/],
  ['Hastalıklar', /hastal|ishal|h[ıi]r[ıi]lt|hap[şs][ıi]r|ila[çc]|tedavi/],
  ['Parazit ve bit', /\bbit\b|bitlen|biti\b|parazit|kene|uyuz/],
  ['Beslenme ve yem', /\byem|besle|beslen/],
  ['Kalsiyum ve vitamin', /kalsiyum|vitamin|kabu[kğ]/],
  ['Irklar', /[ıi]rk|brahma|sussex|atak|leghorn|bresse|cemani|ispen[çc]|hint horoz|silkie|jersey/],
  ['Civciv bakımı', /civciv/],
  ['Kuluçka ve çıkım', /kulu[çc]ka|[çc][ıi]k[ıi]m|gurk/],
  ['Kümes ve ekipman', /k[üu]mes (yap|tasar|kur)|yemlik|suluk|folluk|ekipman|makine/],
  ['Kış bakımı', /k[ıi][şs]|so[ğg]uk/],
  ['Yaz bakımı', /\byaz\b|s[ıi]cak stres|yaz[ıi]n/],
  ['Hatalar', /hata|yapmay[ıi]n|sak[ıi]n|yanl[ıi][şs]/],
  ['Ekonomik yetiştiricilik', /ekonomik|ucuz|bedava|maliyet|kazan/],
];
export const konular = (baslik) => KONULAR.filter(([, d]) => d.test(kucuk(baslik))).map(([ad]) => ad);

/** API "Shorts" bilgisi vermediği için kesin doğrulama yapılmaz. */
export function shortsDurumu(v) {
  if (v.platform !== 'youtube') return null;
  if (!v.sure_sn) return 'Belirsiz';
  if (v.sure_sn > 180) return 'Shorts değil';
  return /#shorts?\b/i.test(v.baslik) ? 'Olası Shorts' : 'Belirsiz';
}

export function medyan(d) {
  if (!d.length) return null;
  const s = [...d].sort((a, b) => a - b);
  const o = s.length >> 1;
  return s.length % 2 ? s[o] : (s[o - 1] + s[o]) / 2;
}

const noktalar = (v) => [
  { recorded_at: v.son_t, izlenme: v.izlenme },
  { recorded_at: v.onceki_t, izlenme: v.onceki_izlenme },
  { recorded_at: v.g1_t, izlenme: v.g1_izlenme },
  { recorded_at: v.g7_t, izlenme: v.g7_izlenme },
];

export const EN_AZ_ORNEK = 5;

/** Veritabanı satırlarını ekranda gösterilecek hesaplarla zenginleştirir. */
export function hazirla(satirlar, { simdi = Date.now(), hesapla = true } = {}) {
  // Kanalın son 20 videosu yalnızca takip edilen kanallarda eksiksiz toplanır.
  const son20 = new Map();
  for (const v of [...satirlar].sort((a, b) => Date.parse(b.yayin_at) - Date.parse(a.yayin_at))) {
    const d = son20.get(v.kanal_id) ?? [];
    if (d.length < 20 && v.izlenme !== null) d.push(v.izlenme);
    son20.set(v.kanal_id, d);
  }

  const sonuc = satirlar.map((v) => {
    const yasSaat = v.yayin_at ? Math.max(1, (simdi - Date.parse(v.yayin_at)) / SAAT) : null;
    const hiz = hesapla ? artisHizi(noktalar(v)) : null;
    const ornek = son20.get(v.kanal_id) ?? [];
    const orta = v.rol !== 'kesif' && ornek.length >= EN_AZ_ORNEK ? medyan(ornek) : null;
    return {
      ...v,
      yasSaat,
      konular: konular(v.baslik),
      ilgili: ilgiliMi(v),
      shorts: shortsDurumu(v),
      ornekSayisi: ornek.length,
      hiz: hiz?.saatlik ?? null,
      ortalamaHiz: hesapla && yasSaat && v.izlenme !== null ? v.izlenme / yasSaat : null,
      d24: hesapla ? (degisim(noktalar(v), 24)?.artis ?? null) : null,
      d7: hesapla ? (degisim(noktalar(v), 168)?.artis ?? null) : null,
      videoCarpani: hesapla && orta ? v.izlenme / orta : null,
      aboneCarpani: hesapla && v.abone > 0 && v.izlenme !== null ? v.izlenme / v.abone : null,
    };
  });

  // "Öne çıkıyor" tek ölçüte dayanmaz: en az ikisi birlikte sağlanmalı.
  const hizlar = sonuc.filter((v) => v.ilgili && v.ortalamaHiz !== null).map((v) => v.ortalamaHiz).sort((a, b) => b - a);
  const esik = hizlar.length >= 10 ? hizlar[Math.floor(hizlar.length / 10)] : null;
  for (const v of sonuc) {
    const isaretler = [
      v.videoCarpani !== null && v.videoCarpani >= 2,
      v.aboneCarpani !== null && v.aboneCarpani >= 1,
      esik !== null && v.ortalamaHiz !== null && v.ortalamaHiz >= esik,
    ];
    v.oneCikiyor = isaretler.filter(Boolean).length >= 2;
    v.guven = v.videoCarpani !== null && v.ornekSayisi >= 15 && v.hiz !== null ? 'Yüksek'
      : v.videoCarpani !== null || v.hiz !== null ? 'Orta' : 'Düşük';
  }
  return sonuc;
}

export function konuOzeti(videolar) {
  const m = new Map();
  for (const v of videolar) {
    for (const ad of v.konular) {
      const k = m.get(ad) ?? { ad, video: 0, izlenme: 0, izlenmeler: [] };
      k.video++;
      if (v.izlenme !== null) {
        k.izlenme += v.izlenme;
        k.izlenmeler.push(v.izlenme);
      }
      m.set(ad, k);
    }
  }
  return [...m.values()].map(({ izlenmeler, ...k }) => ({ ...k, medyan: medyan(izlenmeler) })).sort((a, b) => b.izlenme - a.izlenme);
}

const SURELER = [['0-30 sn', 30], ['31-60 sn', 60], ['1-3 dk', 180], ['3-10 dk', 600], ['10 dk üstü', Infinity]];
export const sureOzeti = (videolar) =>
  SURELER.map(([ad, ust], i) => {
    const alt = i ? SURELER[i - 1][1] : 0;
    const d = videolar.filter((v) => v.sure_sn > alt && v.sure_sn <= ust && v.izlenme !== null).map((v) => v.izlenme);
    return { ad, video: d.length, medyan: medyan(d) };
  });

export function kanalOzeti(videolar, gun = 30) {
  const m = new Map();
  for (const v of videolar) {
    const k = m.get(v.kanal_id) ?? { kanal_id: v.kanal_id, ad: v.kanal, rol: v.rol, abone: v.abone, videolar: [] };
    k.videolar.push(v);
    m.set(v.kanal_id, k);
  }
  return [...m.values()].map((k) => {
    const izl = k.videolar.filter((v) => v.izlenme !== null).map((v) => v.izlenme);
    const yeni = k.videolar.filter((v) => v.yasSaat !== null && v.yasSaat <= gun * 24);
    return {
      ...k,
      medyan: medyan(izl),
      // Toplanan liste son 20 videoyla sınırlı olduğundan en fazla bu kadarı görülebilir.
      haftalikYayin: yeni.length / (gun / 7),
      enIyi: [...k.videolar].sort((a, b) => (b.izlenme ?? -1) - (a.izlenme ?? -1)).slice(0, 10),
    };
  }).sort((a, b) => (b.medyan ?? -1) - (a.medyan ?? -1));
}

/** Rakiplerde/aramada olan, kendi kanalda hiç olmayan konular. */
export function firsatlar(videolar) {
  const bende = new Set(videolar.filter((v) => v.rol === 'kendi').flatMap((v) => v.konular));
  return konuOzeti(videolar.filter((v) => v.rol !== 'kendi')).filter((k) => !bende.has(k.ad));
}
