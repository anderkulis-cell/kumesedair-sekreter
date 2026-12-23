#!/usr/bin/env node
// Takip edilen kanalları ve niş aramalarını tarar, her videoya yeni bir ölçüm kaydı ekler.
// Yerelde: node --env-file=trend/.env trend/topla.mjs
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { youtube, KotaAsimi } from './kaynaklar/youtube.mjs';
import { supabaseDepo } from './depo/supabase.mjs';

const GUN = 86_400_000;

export async function topla({ yt, depo, ayar, simdi = new Date() }) {
  const zaman = simdi.toISOString();
  const once = (ms) => new Date(simdi.getTime() - ms).toISOString();
  const loglar = [];
  const log = (duzey, mesaj) => loglar.push({ duzey, mesaj, kota: yt.kullanilanKota(), recorded_at: zaman });

  // Bir parça başarısız olursa diğerleri sürer.
  async function dene(ad, is) {
    try {
      return await is();
    } catch (e) {
      log(e instanceof KotaAsimi ? 'uyari' : 'hata', `${ad}: ${e.message}`);
      return null;
    }
  }

  await dene('eski veri temizliği', () => depo.eskileriSil());

  const videoIdler = new Set();
  const kanalBilgisi = new Map();

  await dene('takip kanalları', async () => {
    const takip = await depo.takipKanallari();
    for (const k of await yt.kanallar(takip.map((t) => t.platform_kanal_id))) {
      const { yuklemeListesi, ...satir } = k;
      kanalBilgisi.set(satir.platform_kanal_id, satir);
      if (!yuklemeListesi) continue;
      await dene(`yüklemeler ${satir.platform_kanal_id}`, async () => {
        for (const id of await yt.sonYuklemeler(yuklemeListesi, ayar.rakipSonVideo)) videoIdler.add(id);
      });
    }
  });

  await dene('yenilenecek videolar', async () => {
    for (const id of await depo.yenilenecekVideolar(once(ayar.yenilemeGun * GUN))) videoIdler.add(id);
  });

  for (const sorgu of ayar.aramalar) {
    await dene(`arama "${sorgu}"`, async () => {
      let idler = await depo.onbellekOku(sorgu, once(ayar.onbellekSaati * 3600_000));
      if (!idler) {
        idler = await yt.ara(sorgu, once(ayar.aramaPenceresiGun * GUN));
        await depo.onbellekYaz(sorgu, idler, zaman);
      }
      idler.forEach((id) => videoIdler.add(id));
    });
  }

  let kayit = 0;
  await dene('video ölçümleri', async () => {
    const videolar = await yt.videolar([...videoIdler]);

    // Aramadan gelen kanalların abone sayısı da gerekir (abone çarpanı).
    const eksik = [...new Set(videolar.map((v) => v.platform_kanal_id))].filter((id) => !kanalBilgisi.has(id));
    await dene('keşif kanalları', async () => {
      for (const { yuklemeListesi, ...satir } of await yt.kanallar(eksik)) kanalBilgisi.set(satir.platform_kanal_id, satir);
    });

    for (const v of videolar) {
      if (kanalBilgisi.has(v.platform_kanal_id)) continue;
      kanalBilgisi.set(v.platform_kanal_id, {
        platform: 'youtube', platform_kanal_id: v.platform_kanal_id, ad: v.kanal_adi, abone: null,
      });
    }

    const kanalId = await depo.kanallariYaz([...kanalBilgisi.values()].map((k) => ({ ...k, guncellendi_at: zaman })));
    const videoId = await depo.videolariYaz(
      videolar.map((v) => ({
        platform: 'youtube',
        platform_video_id: v.platform_video_id,
        kanal_id: kanalId.get(v.platform_kanal_id),
        baslik: v.baslik,
        yayin_at: v.yayin_at,
        sure_sn: v.sure_sn,
        guncellendi_at: zaman,
      })),
    );
    await depo.anlikEkle(
      videolar.map((v) => ({
        video_id: videoId.get(v.platform_video_id),
        recorded_at: zaman,
        izlenme: v.izlenme,
        begeni: v.begeni,
        yorum: v.yorum,
      })),
    );
    kayit = videolar.length;
  });

  const hata = loglar.filter((l) => l.duzey === 'hata').length;
  log('bilgi', `tarama bitti: ${kayit} video, ${hata} hata`);
  await depo.logYaz(loglar);
  return { kayit, hata, kota: yt.kullanilanKota() };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { YOUTUBE_API_KEY, SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!YOUTUBE_API_KEY || !SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    console.log('Anahtarlar tanımlı değil (YOUTUBE_API_KEY, SUPABASE_URL, SUPABASE_SECRET_KEY); tarama atlandı.');
  } else {
    const ayar = JSON.parse(await readFile(new URL('./ayarlar.json', import.meta.url), 'utf8'));
    const sonuc = await topla({
      yt: youtube({ anahtar: YOUTUBE_API_KEY, butce: ayar.kotaButcesi }),
      depo: supabaseDepo({ url: SUPABASE_URL, anahtar: SUPABASE_SECRET_KEY }),
      ayar,
    });
    // Depo herkese açık olduğu için günlüğe yalnızca sayılar yazılır.
    console.log(JSON.stringify(sonuc));
    if (sonuc.kayit === 0 && sonuc.hata > 0) process.exitCode = 1;
  }
}
