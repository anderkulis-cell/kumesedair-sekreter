// Supabase REST (PostgREST) deposu; ek paket yok. Yalnızca sunucu tarafında, gizli anahtarla kullanılır.
export function supabaseDepo({ url, anahtar, getir = fetch }) {
  async function istek(yol, { method = 'GET', parametreler = {}, govde, prefer } = {}) {
    const q = new URLSearchParams(parametreler).toString();
    const basliklar = { apikey: anahtar, 'Content-Type': 'application/json' };
    // Eski (JWT) service_role anahtarı ayrıca Authorization ister; yeni sb_secret_ anahtarı istemez.
    if (!anahtar.startsWith('sb_')) basliklar.Authorization = `Bearer ${anahtar}`;
    if (prefer) basliklar.Prefer = prefer;
    const r = await getir(`${url.replace(/\/$/, '')}/rest/v1/${yol}${q ? `?${q}` : ''}`, {
      method,
      headers: basliklar,
      body: govde === undefined ? undefined : JSON.stringify(govde),
      signal: AbortSignal.timeout(30000),
    });
    const metin = await r.text();
    if (!r.ok) throw new Error(`Supabase ${yol}: ${r.status} ${metin.slice(0, 200)}`);
    return metin ? JSON.parse(metin) : [];
  }

  async function tumu(tablo, parametreler) {
    const sonuc = [];
    for (let kayma = 0; ; kayma += 1000) {
      const sayfa = await istek(tablo, { parametreler: { ...parametreler, limit: 1000, offset: kayma } });
      sonuc.push(...sayfa);
      if (sayfa.length < 1000) return sonuc;
    }
  }

  const birlestir = (tablo, satirlar, cakisma, secim) =>
    istek(tablo, {
      method: 'POST',
      parametreler: { on_conflict: cakisma, ...(secim && { select: secim }) },
      govde: satirlar,
      prefer: `resolution=merge-duplicates,return=${secim ? 'representation' : 'minimal'}`,
    });

  return {
    takipKanallari: () =>
      tumu('kanallar', { select: 'platform_kanal_id,rol', platform: 'eq.youtube', rol: 'in.(rakip,kendi)', aktif: 'is.true', order: 'id' }),

    // "rol" gönderilmez: yeni kanal 'kesif' olur, var olan rakip/kendi rolü korunur.
    async kanallariYaz(satirlar) {
      if (!satirlar.length) return new Map();
      const v = await birlestir('kanallar', satirlar, 'platform,platform_kanal_id', 'id,platform_kanal_id');
      return new Map(v.map((k) => [k.platform_kanal_id, k.id]));
    },

    async videolariYaz(satirlar) {
      if (!satirlar.length) return new Map();
      const v = await birlestir('videolar', satirlar, 'platform,platform_video_id', 'id,platform_video_id');
      return new Map(v.map((x) => [x.platform_video_id, x.id]));
    },

    // Var olan ölçüm asla değiştirilmez.
    async anlikEkle(satirlar) {
      if (!satirlar.length) return;
      await istek('video_anliklari', {
        method: 'POST',
        parametreler: { on_conflict: 'video_id,recorded_at' },
        govde: satirlar,
        prefer: 'resolution=ignore-duplicates,return=minimal',
      });
    },

    async yenilenecekVideolar(sonraISO) {
      const v = await tumu('videolar', { select: 'platform_video_id', platform: 'eq.youtube', yayin_at: `gte.${sonraISO}`, order: 'id' });
      return v.map((x) => x.platform_video_id);
    },

    async onbellekOku(sorgu, sonraISO) {
      const v = await istek('arama_onbellegi', { parametreler: { select: 'video_idler', sorgu: `eq.${sorgu}`, alindi_at: `gte.${sonraISO}` } });
      return v[0]?.video_idler ?? null;
    },

    onbellekYaz: (sorgu, idler, zaman) =>
      birlestir('arama_onbellegi', [{ sorgu, video_idler: idler, alindi_at: zaman }], 'sorgu'),

    logYaz: (satirlar) => istek('toplama_loglari', { method: 'POST', govde: satirlar, prefer: 'return=minimal' }),

    eskileriSil: () => istek('rpc/eski_verileri_sil', { method: 'POST', govde: {} }),

    rolAta: (satir, rol) => birlestir('kanallar', [{ ...satir, rol, aktif: true }], 'platform,platform_kanal_id'),
  };
}
