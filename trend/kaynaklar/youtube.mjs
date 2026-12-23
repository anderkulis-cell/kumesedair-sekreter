// YouTube Data API v3 (resmî). Kota sayacı her çağrıda artar; bütçe aşılacaksa çağrı yapılmaz.
const TABAN = 'https://www.googleapis.com/youtube/v3';
const MALIYET = { search: 100, videos: 1, channels: 1, playlistItems: 1 };

export class KotaAsimi extends Error {}

const sayi = (v) => (v === undefined || v === null ? null : Number(v));

export function sureSaniye(iso) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso ?? '');
  if (!m) return null;
  const [, g = 0, s = 0, d = 0, sn = 0] = m;
  const toplam = +g * 86400 + +s * 3600 + +d * 60 + +sn;
  return toplam > 0 ? toplam : null; // canlı yayın "P0D" döner
}

const parcala = (dizi, n) => Array.from({ length: Math.ceil(dizi.length / n) }, (_, i) => dizi.slice(i * n, (i + 1) * n));

export function youtube({ anahtar, butce = 3000, getir = fetch }) {
  let kullanilan = 0;

  async function cagir(uc, parametreler) {
    if (kullanilan + MALIYET[uc] > butce) throw new KotaAsimi(`Kota bütçesi doldu (${kullanilan}/${butce})`);
    kullanilan += MALIYET[uc];
    const url = `${TABAN}/${uc}?${new URLSearchParams(parametreler)}`;
    // Anahtar adres yerine başlıkta gider; hata kayıtlarına sızmaz.
    const r = await getir(url, { headers: { 'X-Goog-Api-Key': anahtar }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) {
      const govde = await r.json().catch(() => ({}));
      const neden = govde?.error?.errors?.[0]?.reason ?? r.status;
      if (neden === 'quotaExceeded') throw new KotaAsimi('YouTube günlük kotası doldu');
      throw new Error(`YouTube ${uc}: ${neden}`);
    }
    return r.json();
  }

  const kanalSatiri = (k) => ({
    platform: 'youtube',
    platform_kanal_id: k.id,
    ad: k.snippet.title,
    abone: k.statistics?.hiddenSubscriberCount ? null : sayi(k.statistics?.subscriberCount),
  });

  return {
    kullanilanKota: () => kullanilan,

    async kanallar(idler) {
      const sonuc = [];
      for (const grup of parcala(idler, 50)) {
        const v = await cagir('channels', { part: 'snippet,statistics,contentDetails', id: grup.join(','), maxResults: 50 });
        for (const k of v.items ?? []) {
          sonuc.push({ ...kanalSatiri(k), yuklemeListesi: k.contentDetails?.relatedPlaylists?.uploads ?? null });
        }
      }
      return sonuc;
    },

    async kanalBul(tanim) {
      const filtre = /^UC[\w-]{22}$/.test(tanim) ? { id: tanim } : { forHandle: tanim };
      const v = await cagir('channels', { part: 'snippet,statistics', ...filtre });
      return v.items?.length ? kanalSatiri(v.items[0]) : null;
    },

    async sonYuklemeler(listeId, adet = 20) {
      const v = await cagir('playlistItems', { part: 'contentDetails', playlistId: listeId, maxResults: adet });
      return (v.items ?? []).map((i) => i.contentDetails.videoId);
    },

    async ara(sorgu, sonraISO) {
      const v = await cagir('search', {
        part: 'id', type: 'video', order: 'viewCount', q: sorgu, publishedAfter: sonraISO,
        regionCode: 'TR', relevanceLanguage: 'tr', maxResults: 25,
      });
      return (v.items ?? []).map((i) => i.id.videoId).filter(Boolean);
    },

    async videolar(idler) {
      const sonuc = [];
      for (const grup of parcala(idler, 50)) {
        const v = await cagir('videos', { part: 'snippet,statistics,contentDetails', id: grup.join(',') });
        for (const x of v.items ?? []) {
          sonuc.push({
            platform_video_id: x.id,
            platform_kanal_id: x.snippet.channelId,
            kanal_adi: x.snippet.channelTitle,
            baslik: x.snippet.title,
            yayin_at: x.snippet.publishedAt ?? null,
            sure_sn: sureSaniye(x.contentDetails?.duration),
            izlenme: sayi(x.statistics?.viewCount),
            begeni: sayi(x.statistics?.likeCount),
            yorum: sayi(x.statistics?.commentCount),
          });
        }
      }
      return sonuc;
    },
  };
}
