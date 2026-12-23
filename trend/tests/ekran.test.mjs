import test from 'node:test';
import assert from 'node:assert/strict';
import { hazirla, ilgiliMi, shortsDurumu, medyan, firsatlar } from '../../web/trend/analiz.mjs';
import { csvCoz, csvYaz, iceAktarimSatirlari, SABLON } from '../../web/trend/csv.mjs';

const simdi = Date.parse('2026-12-23T12:00:00Z');
const video = (id, izlenme, ek = {}) => ({
  id, kanal_id: 1, kanal: 'A', rol: 'rakip', platform: 'youtube', abone: 100, izlenme,
  baslik: 'Tavuk yemi', yayin_at: new Date(simdi - id * 3600_000).toISOString(), son_t: new Date(simdi).toISOString(), ...ek,
});

test('outlier: kanal medyanına ve aboneye göre ayrı çarpanlar', () => {
  const d = hazirla([video(1, 1000), ...[2, 3, 4, 5].map((i) => video(i, 100))], { simdi });
  assert.equal(d[0].videoCarpani, 10);
  assert.equal(d[0].aboneCarpani, 10);
  assert.equal(d[0].oneCikiyor, true);
});

test('yetersiz veri: az video, keşif kanalı veya abonesiz kanalda çarpan yok', () => {
  assert.equal(hazirla([video(1, 1000), video(2, 10)], { simdi })[0].videoCarpani, null);
  const kesif = [1, 2, 3, 4, 5].map((i) => video(i, 100, { rol: 'kesif', abone: null }));
  const d = hazirla(kesif, { simdi })[0];
  assert.equal(d.videoCarpani, null);
  assert.equal(d.aboneCarpani, null);
  assert.equal(d.hiz, null);
  assert.equal(d.guven, 'Düşük');
});

test('hesaplar kapatılınca hiçbir türetilmiş değer üretilmez', () => {
  const [v] = hazirla([1, 2, 3, 4, 5].map((i) => video(i, 100)), { simdi, hesapla: false });
  assert.deepEqual([v.videoCarpani, v.aboneCarpani, v.hiz, v.ortalamaHiz, v.d24], [null, null, null, null, null]);
});

test('alaka, Shorts ve medyan', () => {
  assert.ok(ilgiliMi({ baslik: 'KÜMESTE kış' }));
  assert.ok(!ilgiliMi({ baslik: 'top modified honda civic' }));
  assert.equal(shortsDurumu({ platform: 'youtube', sure_sn: 45, baslik: 'x #shorts' }), 'Olası Shorts');
  assert.equal(shortsDurumu({ platform: 'youtube', sure_sn: 45, baslik: 'x' }), 'Belirsiz');
  assert.equal(shortsDurumu({ platform: 'youtube', sure_sn: 600, baslik: 'x' }), 'Shorts değil');
  assert.equal(medyan([4, 1, 3, 2]), 2.5);
});

test('fırsat: kendi kanalda olmayan konu', () => {
  const d = hazirla([video(1, 10, { rol: 'kendi', kanal_id: 2 }), video(2, 50, { baslik: 'Kuluçka süresi' })], { simdi });
  assert.deepEqual(firsatlar(d).map((k) => k.ad), ['Kuluçka ve çıkım']);
});

test('CSV: Excel biçimi içe alınır, hatalı satır bildirilir', () => {
  const metin = `\uFEFF${SABLON.join(';')}\r\ninstagram;abc;Benim;"Yem; ""kış""";23.12.2026;45;1.234;;\r\nfacebook;x;y;z;;;;;\r\n`;
  const { satirlar, hatalar } = iceAktarimSatirlari(metin);
  assert.equal(satirlar.length, 1);
  assert.equal(hatalar.length, 1);
  assert.equal(satirlar[0].baslik, 'Yem; "kış"');
  assert.equal(satirlar[0].izlenme, 1234);
  assert.equal(satirlar[0].begeni, null);
});

test('CSV dışa aktarma: Veri Yok yazılır, formül engellenir', () => {
  const s = csvCoz(csvYaz(['a', 'b', 'c'], [[null, '=1+1', 1.5]]));
  assert.deepEqual(s[1], ['Veri Yok', "'=1+1", '1,5']);
});
