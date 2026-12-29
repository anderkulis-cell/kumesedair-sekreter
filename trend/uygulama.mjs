import { SUPABASE_URL, YAYIN_ANAHTARI, HESAPLANAN_METRIKLER } from './ayar.mjs';
import { hazirla, konuOzeti, sureOzeti, kanalOzeti, firsatlar, medyan, EN_AZ_ORNEK } from './analiz.mjs';
import { csvYaz, iceAktarimSatirlari, SABLON } from './csv.mjs';
import { ornekSatirlar } from './ornek.mjs';

const ORNEK_MODU = new URLSearchParams(location.search).has('ornek');
const ana = document.getElementById('ana'), alt = document.getElementById('alt'), sekmeler = document.getElementById('sekmeler');
const durum = { sekme: 'patlayan', gun: 7, sirala: HESAPLANAN_METRIKLER ? 'hiz' : 'izlenme', platform: '', bicim: '', nis: true, ornek: ORNEK_MODU, videolar: [], sonTarama: null };

const kac = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const sayi = (n, b = 0) => (n === null || n === undefined ? 'Veri Yok' : n.toLocaleString('tr-TR', { maximumFractionDigits: b }));
const carpan = (n) => (n === null ? 'Veri Yok' : `${sayi(n, 1)}×`);
const zaman = (t) => (t ? new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Veri Yok');

// ---- Supabase ----
const OTURUM = 'trendOturum';
let oturum = JSON.parse(localStorage.getItem(OTURUM) || 'null');

async function jeton(govde, tur) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${tur}`, {
    method: 'POST', headers: { apikey: YAYIN_ANAHTARI, 'Content-Type': 'application/json' }, body: JSON.stringify(govde),
  });
  if (!r.ok) throw new Error(r.status === 400 ? 'E-posta veya şifre hatalı.' : `Giriş yapılamadı (${r.status}).`);
  const v = await r.json();
  oturum = { erisim: v.access_token, yenileme: v.refresh_token, biter: Date.now() + (v.expires_in - 60) * 1000 };
  localStorage.setItem(OTURUM, JSON.stringify(oturum));
}

async function api(yol, secenek = {}) {
  if (Date.now() > oturum.biter) await jeton({ refresh_token: oturum.yenileme }, 'refresh_token');
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${yol}`, {
    ...secenek, headers: { apikey: YAYIN_ANAHTARI, Authorization: `Bearer ${oturum.erisim}`, 'Content-Type': 'application/json' },
  });
  if (!r.ok) throw new Error(`Sunucu hatası (${r.status})`);
  const m = await r.text();
  return m ? JSON.parse(m) : null;
}

async function yukle() {
  if (ORNEK_MODU) {
    durum.videolar = hazirla(ornekSatirlar(), { hesapla: HESAPLANAN_METRIKLER });
    durum.sonTarama = new Date().toISOString();
    return;
  }
  const satirlar = [];
  for (let k = 0; ; k += 1000) {
    const s = await api(`video_ozet?select=*&order=id&limit=1000&offset=${k}`);
    satirlar.push(...s);
    if (s.length < 1000) break;
  }
  const log = await api('toplama_loglari?select=recorded_at&duzey=eq.bilgi&order=recorded_at.desc&limit=1');
  durum.sonTarama = log[0]?.recorded_at ?? null;
  durum.videolar = hazirla(satirlar, { hesapla: HESAPLANAN_METRIKLER });
}

// ---- Seçimler ----
// Gerçek ve örnek veri hiçbir listede birlikte gösterilmez.
const taban = () => durum.videolar.filter((v) =>
  (v.veri_tipi === 'ornek') === durum.ornek &&
  (!durum.nis || v.ilgili || v.rol === 'kendi') &&
  (!durum.platform || v.platform === durum.platform) &&
  (!durum.bicim || (durum.bicim === 'kisa' ? v.sure_sn && v.sure_sn <= 180 : v.sure_sn > 180)));
const donem = () => taban().filter((v) => v.yasSaat !== null && v.yasSaat <= durum.gun * 24);

const SIRALAMA = {
  hiz: ['Saatlik ortalama izlenme', 'ortalamaHiz'], izlenme: ['Toplam izlenme', 'izlenme'], d24: ['Son 24 saat artışı', 'd24'],
  video: ['Video çarpanı', 'videoCarpani'], abone: ['Abone çarpanı', 'aboneCarpani'],
};
const sirali = (d) => [...d].sort((a, b) => (b[SIRALAMA[durum.sirala][1]] ?? -Infinity) - (a[SIRALAMA[durum.sirala][1]] ?? -Infinity));

// ---- Görünümler ----
const olcu = (ad, deger) => `<div><b>${deger}</b><span>${ad}</span></div>`;
const kaynakAdi = (v) => (v.veri_tipi === 'ornek' ? 'Örnek veri' : v.platform === 'youtube' ? 'YouTube Data API v3 (veya sizin CSV yüklemeniz)' : 'CSV yükleme');

function kart(v) {
  return `<details class="kart" data-id="${v.id}"><summary>
    <div class="baslik">${kac(v.baslik)}</div>
    <div class="soluk">${kac(v.kanal)} · ${zaman(v.yayin_at)}</div>
    <div class="olculer">${olcu('izlenme', sayi(v.izlenme))}${HESAPLANAN_METRIKLER
      ? olcu('saatte*', sayi(v.ortalamaHiz, 1)) + olcu('video çarpanı*', carpan(v.videoCarpani)) + olcu('abone çarpanı*', carpan(v.aboneCarpani))
      : olcu('beğeni', sayi(v.begeni))}</div>
    ${durum.ornek ? '<span class="rozet ornek">ÖRNEK VERİ</span>' : ''}
    ${v.oneCikiyor ? '<span class="rozet one">Öne çıkıyor*</span>' : ''}
    ${v.shorts ? `<span class="rozet">${v.shorts}</span>` : ''}
    ${v.rol === 'kendi' ? '<span class="rozet">Kanalım</span>' : ''}
  </summary><div class="ayrinti">
    <dl>
      <dt>Son güncelleme</dt><dd>${zaman(v.son_t)}</dd>
      <dt>Beğeni / yorum</dt><dd>${sayi(v.begeni)} / ${sayi(v.yorum)}</dd>
      <dt>Abone</dt><dd>${sayi(v.abone)}</dd>
      ${HESAPLANAN_METRIKLER ? `<dt>24 saat / 7 gün*</dt><dd>${sayi(v.d24)} / ${sayi(v.d7)}</dd>
      <dt>Son artış hızı*</dt><dd>${v.hiz === null ? 'Veri Yok (ikinci ölçüm bekleniyor)' : `${sayi(v.hiz, 1)} izlenme/saat`}</dd>
      <dt>İncelenen video</dt><dd>${v.ornekSayisi} (kanaldan)</dd>
      <dt>Güvenilirlik*</dt><dd>${v.guven}</dd>` : ''}
      <dt>Kaynak</dt><dd>${kaynakAdi(v)}</dd>
    </dl>
    ${HESAPLANAN_METRIKLER && v.videoCarpani === null ? `<div class="soluk">Video çarpanı yok: kanal takipte değil ya da ${EN_AZ_ORNEK} videodan az.</div>` : ''}
    <div class="grafik"></div>
    ${v.platform === 'youtube' && !durum.ornek ? `<a href="https://www.youtube.com/watch?v=${encodeURIComponent(v.platform_video_id)}" target="_blank" rel="noopener noreferrer">YouTube'da aç</a>` : ''}
    ${v.rol !== 'kendi' && !durum.ornek ? ` · <button data-gizle="${v.kanal_id}">Bu kanalı gizle</button>` : ''}
  </div></details>`;
}

const formul = () => HESAPLANAN_METRIKLER
  ? `<p class="soluk">* Kümesedair'in kendi hesabıdır, YouTube verisi değildir. Saatte = izlenme ÷ yayından beri geçen saat. Video çarpanı = izlenme ÷ kanalın son 20 videosunun medyanı. Abone çarpanı = izlenme ÷ abone. "Öne çıkıyor": video çarpanı ≥2, abone çarpanı ≥1, hızda ilk %10 ölçütlerinden en az ikisi.</p>`
  : '';

const cubuklar = (liste, deger, yazi) => {
  const en = Math.max(1, ...liste.map(deger));
  return liste.map((k) => `<div class="cubuk"><span>${kac(k.ad)}</span><div><i style="width:${(deger(k) / en) * 100}%"></i></div><span>${yazi(k)}</span></div>`).join('');
};

function filtreler(patlayan) {
  const sec = (ad, liste) => `<select data-f="${ad}">${liste.map(([d, y]) => `<option value="${d}" ${String(durum[ad]) === String(d) ? 'selected' : ''}>${y}</option>`).join('')}</select>`;
  const sirasec = Object.entries(SIRALAMA).filter(([k]) => HESAPLANAN_METRIKLER || k === 'izlenme').map(([k, [ad]]) => [k, ad]);
  return `<div class="filtre">
    ${sec('gun', [[1, 'Son 24 saat'], [7, 'Son 7 gün'], [30, 'Son 30 gün']])}
    ${sec('platform', [['', 'Tüm platformlar'], ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['tiktok', 'TikTok']])}
    ${sec('bicim', [['', 'Tüm süreler'], ['kisa', '3 dk ve altı'], ['uzun', '3 dk üstü']])}
    ${patlayan ? sec('sirala', sirasec) : ''}
    <label><input type="checkbox" data-f="nis" ${durum.nis ? 'checked' : ''}>Yalnızca kümes konuları</label>
    <label><input type="checkbox" data-f="ornek" ${durum.ornek ? 'checked' : ''}>Örnek veriyi göster</label>
    <button id="disa">CSV indir</button>
  </div>${durum.ornek ? '<div class="uyari">ÖRNEK VERİ gösteriliyor. Gerçek sonuç değildir.</div>' : ''}`;
}

const bos = '<p class="bos">Bu seçimde veri yok.</p>';

const gorunum = {
  patlayan() {
    const d = sirali(donem());
    return filtreler(true) + `<p class="soluk">${d.length} video incelendi.</p>` + (d.length ? `<div class="izgara">${d.slice(0, 60).map(kart).join('')}</div>` : bos) + formul();
  },
  konu() {
    const d = donem(), k = konuOzeti(d), s = sureOzeti(d).filter((x) => x.video);
    return filtreler(false) + `<p class="soluk">${d.length} video, konu ve süre başlıklardan sınıflandırılır. Az videolu satırlara güvenmeyin.</p>
      <h2>${HESAPLANAN_METRIKLER ? 'Konulara göre toplam izlenme' : 'Konulara göre video sayısı'}</h2>${k.length ? (HESAPLANAN_METRIKLER
        ? cubuklar(k, (x) => x.izlenme, (x) => `${sayi(x.izlenme)} · ${x.video} video`)
        : cubuklar([...k].sort((a, b) => b.video - a.video), (x) => x.video, (x) => `${x.video} video`)) : bos}
      <h2>${HESAPLANAN_METRIKLER ? 'Süreye göre ortanca izlenme' : 'Süreye göre video sayısı'}</h2>${s.length ? (HESAPLANAN_METRIKLER
        ? cubuklar(s, (x) => x.medyan, (x) => `${sayi(x.medyan)} · ${x.video} video`)
        : cubuklar(s, (x) => x.video, (x) => `${x.video} video`)) : bos}`;
  },
  rakip() {
    const d = taban().filter((v) => v.rol === 'rakip');
    const k = kanalOzeti(d);
    if (!HESAPLANAN_METRIKLER) k.sort((a, b) => (b.abone ?? -1) - (a.abone ?? -1));
    return filtreler(false) + (k.length ? `<div class="izgara">${k.map((c) => `<details class="kart"><summary>
        <div class="baslik">${kac(c.ad)}</div>
        <div class="olculer">${olcu('abone', sayi(c.abone))}${HESAPLANAN_METRIKLER ? olcu('ortanca izlenme', sayi(c.medyan)) + olcu('haftalık video (30 gün)', sayi(c.haftalikYayin, 1)) : ''}</div>
      </summary><div class="ayrinti"><b>En iyi 10 video</b><ol>${c.enIyi.map((v) => `<li>${kac(v.baslik)} <span class="soluk">${sayi(v.izlenme)}</span></li>`).join('')}</ol></div></details>`).join('')}</div>` : bos);
  },
  kanal() {
    const d = taban(), benim = d.filter((v) => v.rol === 'kendi'), rakip = d.filter((v) => v.rol === 'rakip');
    const o = (l) => kanalOzeti(l);
    const med = (l) => medyan(l.map((v) => v.izlenme).filter((n) => n !== null));
    const eski = benim.filter((v) => v.yasSaat > 90 * 24).sort((a, b) => (b.izlenme ?? 0) - (a.izlenme ?? 0)).slice(0, 5);
    return filtreler(false) + (HESAPLANAN_METRIKLER ? `<div class="kart"><div class="olculer">${olcu('kanalım: ortanca izlenme', sayi(med(benim)))}${olcu('rakipler: ortanca izlenme', sayi(med(rakip)))}${olcu('kanalım: haftalık video', sayi(o(benim)[0]?.haftalikYayin ?? null, 1))}${olcu('incelenen videom', sayi(benim.length))}</div></div>` : '') + `
      <h2>Başkalarında olup son videolarımda olmayan konular</h2>${firsatlar(d).map((k) => `<span class="rozet">${kac(k.ad)} · ${k.video} video</span>`).join('') || bos}
      <h2>Yeniden işlenebilecek eski videolarım</h2>${eski.length ? `<div class="izgara">${eski.map(kart).join('')}</div>` : '<p class="soluk">Toplanan videolarım arasında 90 günden eski olan yok.</p>'}
      <h2>En iyi videolarım</h2><div class="izgara">${sirali(benim).slice(0, 10).map(kart).join('') || bos}</div>` + formul();
  },
  yukle() {
    if (ORNEK_MODU) return '<p class="bos">Deneme görünümünde yükleme kapalı.</p>';
    return `<h2>CSV yükle</h2><p class="soluk">Excel'de "CSV" olarak kaydedin. Sütunlar: ${SABLON.join(', ')}. Platform: youtube, instagram veya tiktok. Boş hücre "Veri Yok" sayılır.</p>
      <div class="filtre"><button id="sablon">Boş şablonu indir</button>
      <select id="rol"><option value="kendi">Kendi hesabım</option><option value="rakip">Rakip</option></select>
      <label><input type="checkbox" id="ornekmi">Bu örnek veri</label>
      <input type="file" id="dosya" accept=".csv,text/csv"></div><div id="sonuc"></div>`;
  },
};

function ciz() {
  sekmeler.hidden = false;
  sekmeler.querySelectorAll('button').forEach((b) => b.classList.toggle('secili', b.dataset.s === durum.sekme));
  alt.textContent = `Son tarama: ${zaman(durum.sonTarama)} · ${durum.videolar.length} kayıtlı video`;
  ana.innerHTML = gorunum[durum.sekme]();
}

function indir(ad, icerik) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([icerik], { type: 'text/csv;charset=utf-8' }));
  a.download = ad;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function disaAktar() {
  const d = durum.sekme === 'patlayan' ? sirali(donem()) : durum.sekme === 'konu' ? donem() : taban();
  const sutun = ['platform', 'video', 'kanal', 'başlık', 'yayın tarihi', 'süre (sn)', 'izlenme', 'beğeni', 'yorum', 'son güncelleme', 'veri tipi',
    ...(HESAPLANAN_METRIKLER ? ['saatte (kendi hesap)', 'video çarpanı (kendi hesap)', 'abone çarpanı (kendi hesap)'] : [])];
  indir(`kumesedair-trend-${new Date().toISOString().slice(0, 10)}.csv`, csvYaz(sutun, d.map((v) => [
    v.platform, v.platform_video_id, v.kanal, v.baslik, v.yayin_at, v.sure_sn, v.izlenme, v.begeni, v.yorum, v.son_t,
    v.veri_tipi === 'ornek' ? 'ÖRNEK VERİ' : 'gerçek',
    ...(HESAPLANAN_METRIKLER ? [v.ortalamaHiz, v.videoCarpani, v.aboneCarpani] : [])])));
}

sekmeler.addEventListener('click', (e) => {
  if (e.target.dataset.s) { durum.sekme = e.target.dataset.s; ciz(); scrollTo(0, 0); }
});
ana.addEventListener('change', async (e) => {
  const f = e.target.dataset.f;
  if (f) {
    durum[f] = e.target.type === 'checkbox' ? e.target.checked : f === 'gun' ? Number(e.target.value) : e.target.value;
    ciz();
  }
  if (e.target.id === 'dosya' && e.target.files[0]) {
    const sonuc = document.getElementById('sonuc');
    const { satirlar, hatalar } = iceAktarimSatirlari(await e.target.files[0].text());
    try {
      const adet = satirlar.length ? await api('rpc/ice_aktar', { method: 'POST', body: JSON.stringify({
        p_satirlar: satirlar, p_rol: document.getElementById('rol').value, p_ornek: document.getElementById('ornekmi').checked }) }) : 0;
      await yukle();
      sonuc.innerHTML = `<div class="uyari">${adet} satır yüklendi. ${hatalar.map(kac).join(' ')}</div>`;
    } catch (h) {
      sonuc.innerHTML = `<div class="uyari">Yüklenemedi: ${kac(h.message)}</div>`;
    }
    e.target.value = '';
  }
});
ana.addEventListener('click', async (e) => {
  if (e.target.id === 'disa') disaAktar();
  if (e.target.id === 'sablon') indir('sablon.csv', csvYaz(SABLON, []));
  if (e.target.dataset.gizle && confirm('Bu kanal listelerden gizlensin mi?')) {
    await api('rpc/kanal_gizle', { method: 'POST', body: JSON.stringify({ p_kanal: Number(e.target.dataset.gizle) }) });
    await yukle();
    ciz();
  }
});
// Ayrıntı açılınca ölçüm geçmişi grafiği getirilir.
ana.addEventListener('toggle', async (e) => {
  const d = e.target;
  const yer = d.open && d.querySelector('.grafik');
  if (!yer || yer.innerHTML || durum.ornek || !d.dataset.id) return;
  const a = (await api(`video_anliklari?select=recorded_at,izlenme&video_id=eq.${Number(d.dataset.id)}&izlenme=not.is.null&order=recorded_at.desc&limit=200`)).reverse();
  if (a.length < 2) { yer.innerHTML = '<div class="soluk">Grafik için en az iki ölçüm gerekir.</div>'; return; }
  const t = a.map((x) => Date.parse(x.recorded_at)), y = a.map((x) => x.izlenme);
  const [t0, t1, y0, y1] = [t[0], t.at(-1), Math.min(...y), Math.max(...y)];
  const nokta = a.map((_, i) => `${((t[i] - t0) / (t1 - t0 || 1)) * 300},${58 - ((y[i] - y0) / (y1 - y0 || 1)) * 56}`).join(' ');
  yer.innerHTML = `<svg class="iz" viewBox="0 0 300 60" preserveAspectRatio="none"><polyline points="${nokta}"/></svg><div class="soluk">İzlenme: ${sayi(y0)} → ${sayi(y1)} (${a.length} ölçüm)</div>`;
}, true);

function girisEkrani(mesaj = '') {
  sekmeler.hidden = true;
  alt.textContent = '';
  if (!YAYIN_ANAHTARI) { ana.innerHTML = '<p class="bos">Kurulum tamamlanmadı: ayar.mjs içinde yayın anahtarı yok.</p>'; return; }
  ana.innerHTML = `<form class="giris"><input name="e" type="email" placeholder="E-posta" autocomplete="username" required>
    <input name="s" type="password" placeholder="Şifre" autocomplete="current-password" required><button class="ana">Giriş yap</button><div class="soluk">${kac(mesaj)}</div></form>`;
  ana.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await jeton({ email: f.get('e'), password: f.get('s') }, 'password');
      baslat();
    } catch (h) {
      girisEkrani(h.message);
    }
  });
}

async function baslat() {
  if (!ORNEK_MODU && (!oturum || !YAYIN_ANAHTARI)) return girisEkrani();
  try {
    await yukle();
    ciz();
  } catch (h) {
    localStorage.removeItem(OTURUM);
    oturum = null;
    girisEkrani(`${h.message} Yeniden giriş yapın.`);
  }
}
baslat();
