// CSV okuma/yazma. Excel'de "CSV (virgülle veya noktalı virgülle ayrılmış)" olarak kaydedilen dosyalar okunur.
export function csvCoz(metin) {
  const t = metin.replace(/^\uFEFF/, '');
  const ilk = t.split(/\r?\n/, 1)[0];
  const ayrac = [';', ',', '\t'].reduce((a, b) => (ilk.split(b).length > ilk.split(a).length ? b : a));
  const satirlar = [];
  let satir = [], alan = '', tirnak = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (tirnak) {
      if (c === '"' && t[i + 1] === '"') { alan += '"'; i++; }
      else if (c === '"') tirnak = false;
      else alan += c;
    } else if (c === '"') tirnak = true;
    else if (c === ayrac) { satir.push(alan); alan = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      satir.push(alan); satirlar.push(satir); satir = []; alan = '';
    } else alan += c;
  }
  if (alan !== '' || satir.length) { satir.push(alan); satirlar.push(satir); }
  return satirlar.filter((s) => s.some((a) => a.trim() !== ''));
}

export function csvYaz(basliklar, satirlar) {
  const hucre = (v) => {
    if (v === null || v === undefined) return 'Veri Yok';
    let s = typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(v);
    // Excel'in formül olarak çalıştırmasını engeller.
    if (typeof v !== 'number' && /^[=+\-@]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [basliklar, ...satirlar].map((s) => s.map(hucre).join(';')).join('\r\n');
}

const ADLAR = {
  platform: ['platform'],
  video: ['video', 'video kimliği', 'bağlantı', 'link', 'url', 'video id'],
  kanal: ['kanal', 'hesap'],
  baslik: ['başlık', 'açıklama', 'title'],
  yayin_at: ['yayın tarihi', 'yayın', 'tarih'],
  sure_sn: ['süre', 'süre (sn)'],
  izlenme: ['izlenme', 'görüntülenme', 'views'],
  begeni: ['beğeni', 'likes'],
  yorum: ['yorum', 'comments'],
};
export const SABLON = Object.keys(ADLAR).map((k) => ADLAR[k][0]);

// "1.234" ve "1,234" binlik ayraçtır; tam sayı olmayan değer kabul edilmez.
const sayi = (s) => {
  const t = s.trim();
  return /^(\d+|\d{1,3}([.,]\d{3})+)$/.test(t) ? Number(t.replace(/[.,]/g, '')) : null;
};
const tarih = (s) => {
  const t = s.trim();
  const tr = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(t);
  const d = tr ? new Date(+tr[3], tr[2] - 1, +tr[1], +(tr[4] ?? 0), +(tr[5] ?? 0)) : /^\d{4}-\d{2}-\d{2}/.test(t) ? new Date(t) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
};

export function iceAktarimSatirlari(metin) {
  const [bas, ...govde] = csvCoz(metin);
  if (!bas) return { satirlar: [], hatalar: ['Dosya boş.'] };
  const sutun = {};
  bas.forEach((b, i) => {
    const ad = b.trim().toLocaleLowerCase('tr');
    const anahtar = Object.keys(ADLAR).find((k) => ADLAR[k].includes(ad));
    if (anahtar) sutun[anahtar] = i;
  });
  const eksik = ['platform', 'video', 'kanal', 'baslik'].filter((k) => sutun[k] === undefined);
  if (eksik.length) return { satirlar: [], hatalar: [`Eksik sütun: ${eksik.map((k) => ADLAR[k][0]).join(', ')}`] };

  const satirlar = [], hatalar = [];
  govde.forEach((s, i) => {
    const al = (k) => (sutun[k] === undefined ? '' : (s[sutun[k]] ?? '').trim());
    const platform = al('platform').toLowerCase();
    if (!['youtube', 'instagram', 'tiktok'].includes(platform) || !al('video') || !al('kanal')) {
      hatalar.push(`${i + 2}. satır atlandı (platform, video veya kanal hatalı).`);
      return;
    }
    satirlar.push({
      platform, video: al('video'), kanal: al('kanal'), baslik: al('baslik') || '(başlıksız)',
      yayin_at: tarih(al('yayin_at')), sure_sn: sayi(al('sure_sn')),
      izlenme: sayi(al('izlenme')), begeni: sayi(al('begeni')), yorum: sayi(al('yorum')),
    });
  });
  return { satirlar, hatalar };
}
