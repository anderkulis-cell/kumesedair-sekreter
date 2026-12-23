import test from 'node:test';
import assert from 'node:assert/strict';
import { topla } from '../topla.mjs';
import { youtube, sureSaniye, KotaAsimi } from '../kaynaklar/youtube.mjs';
import { supabaseDepo } from '../depo/supabase.mjs';
import { artisHizi, degisim } from '../analiz/hiz.mjs';

const yanit = (govde, status = 200) => new Response(JSON.stringify(govde), { status });
const an = (saatOnce, izlenme) => ({ recorded_at: new Date(Date.UTC(2026, 11, 23, 12) - saatOnce * 3600_000).toISOString(), izlenme });

test('hız: gerçek aralıktan saatlik ve günlük artış', () => {
  assert.deepEqual(artisHizi([an(0, 1600), an(6, 1000)]), { saatlik: 100, gunluk: 2400, aralikSaat: 6 });
});

test('hız: tek ölçüm veya eksik izlenme Veri Yok', () => {
  assert.equal(artisHizi([an(0, 10)]), null);
  assert.equal(artisHizi([an(6, null), an(0, 10)]), null);
});

test('değişim: 24 saat hesaplanır, geçmiş kısaysa veya arada boşluk varsa null', () => {
  assert.equal(degisim([an(25, 100), an(12, 300), an(0, 500)], 24).artis, 400);
  assert.equal(degisim([an(6, 100), an(0, 500)], 24), null);
  assert.equal(degisim([an(300, 100), an(0, 500)], 24), null);
});

test('süre çözümleme', () => {
  assert.equal(sureSaniye('PT1M5S'), 65);
  assert.equal(sureSaniye('P1DT1H'), 90000);
  assert.equal(sureSaniye('P0D'), null);
});

test('kota bütçesi aşılacaksa istek atılmaz; anahtar adreste yer almaz', async () => {
  const adresler = [];
  const yt = youtube({ anahtar: 'GIZLI', butce: 150, getir: async (u) => (adresler.push(u), yanit({ items: [] })) });
  await yt.ara('a', '2026-12-01T00:00:00Z');
  await assert.rejects(yt.ara('b', '2026-12-01T00:00:00Z'), KotaAsimi);
  assert.equal(adresler.length, 1);
  assert.ok(!adresler[0].includes('GIZLI'));
});

test('gizlenen beğeni sayısı 0 değil null olur', async () => {
  const yt = youtube({
    anahtar: 'x',
    getir: async () => yanit({ items: [{ id: 'v', snippet: { channelId: 'c', title: 't' }, statistics: { viewCount: '0' } }] }),
  });
  const [v] = await yt.videolar(['v']);
  assert.equal(v.izlenme, 0);
  assert.equal(v.begeni, null);
});

test('depo: video tekil anahtarla birleştirilir, ölçüm üzerine yazılmaz', async () => {
  const istekler = [];
  const depo = supabaseDepo({
    url: 'https://ornek.supabase.co',
    anahtar: 'sb_secret_x',
    getir: async (u, o) => (istekler.push({ u: new URL(u), o }), yanit([])),
  });
  await depo.videolariYaz([{ platform_video_id: 'v' }]);
  await depo.anlikEkle([{ video_id: 1 }]);
  assert.equal(istekler[0].u.searchParams.get('on_conflict'), 'platform,platform_video_id');
  assert.match(istekler[0].o.headers.Prefer, /merge-duplicates/);
  assert.match(istekler[1].o.headers.Prefer, /ignore-duplicates/);
  assert.equal(istekler[1].o.headers.Authorization, undefined);
});

function sahteOrtam({ aramaHatasi = false } = {}) {
  const durum = { anliklar: [], loglar: [], aramaSayisi: 0, onbellek: new Map() };
  const depo = {
    eskileriSil: async () => {},
    takipKanallari: async () => [{ platform_kanal_id: 'UC1', rol: 'rakip' }],
    yenilenecekVideolar: async () => ['v1'],
    onbellekOku: async (s) => durum.onbellek.get(s) ?? null,
    onbellekYaz: async (s, idler) => durum.onbellek.set(s, idler),
    kanallariYaz: async (s) => new Map(s.map((k, i) => [k.platform_kanal_id, i + 1])),
    videolariYaz: async (s) => new Map(s.map((v, i) => [v.platform_video_id, i + 1])),
    anlikEkle: async (s) => durum.anliklar.push(...s),
    logYaz: async (s) => durum.loglar.push(...s),
  };
  const yt = {
    kullanilanKota: () => 0,
    kanallar: async (idler) => idler.filter((i) => i === 'UC1').map(() => ({ platform: 'youtube', platform_kanal_id: 'UC1', ad: 'A', abone: 5, yuklemeListesi: 'UU1' })),
    sonYuklemeler: async () => ['v1'],
    ara: async () => {
      durum.aramaSayisi++;
      if (aramaHatasi) throw new Error('bozuk');
      return ['v1', 'v2'];
    },
    videolar: async (idler) => idler.map((id) => ({ platform_video_id: id, platform_kanal_id: id === 'v1' ? 'UC1' : 'UC2', kanal_adi: 'B', baslik: id, izlenme: 10 })),
  };
  const ayar = { onbellekSaati: 24, aramaPenceresiGun: 7, yenilemeGun: 30, rakipSonVideo: 20, aramalar: ['tavuk'] };
  return { durum, depo, yt, ayar };
}

test('toplama: aynı video bir taramada tek kez ölçülür, arama önbellekten gelir', async () => {
  const o = sahteOrtam();
  const ilk = await topla({ ...o, simdi: new Date('2026-12-23T00:00:00Z') });
  await topla({ ...o, simdi: new Date('2026-12-23T06:00:00Z') });
  assert.equal(ilk.kayit, 2);
  assert.equal(o.durum.aramaSayisi, 1);
  assert.equal(o.durum.anliklar.length, 4);
  assert.equal(new Set(o.durum.anliklar.map((a) => `${a.video_id}|${a.recorded_at}`)).size, 4);
});

test('toplama: arama hatası kaydedilir, takip kanalları yine ölçülür', async () => {
  const o = sahteOrtam({ aramaHatasi: true });
  const s = await topla({ ...o, simdi: new Date('2026-12-23T00:00:00Z') });
  assert.equal(s.hata, 1);
  assert.equal(s.kayit, 1);
  assert.ok(o.durum.loglar.some((l) => l.duzey === 'hata' && l.mesaj.includes('bozuk')));
});
