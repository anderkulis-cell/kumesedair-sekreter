// Yalnızca ?ornek adresiyle açılan deneme görünümü. Hepsi uydurmadır ve ekranda "ÖRNEK VERİ" etiketi taşır.
export function ornekSatirlar(simdi = Date.now()) {
  const kanallar = [['Örnek Kümes', 'kendi', 900], ['Örnek Çiftlik', 'rakip', 4000], ['Örnek Usta', 'rakip', 1500], ['Örnek Keşif', 'kesif', null]];
  const basliklar = ['Kışın tavuk yemi nasıl verilir? #shorts', 'Yumurta verimi neden düşer?', 'Civciv bakımında 3 hata', 'Kümes yapımı: paletten yemlik', 'Kuluçka makinesinde nem', 'Brahma ırkı tanıtımı'];
  const gun = 86_400_000;
  return Array.from({ length: 24 }, (_, i) => {
    const [kanal, rol, abone] = kanallar[i % 4];
    const izlenme = 200 + ((i * 7919) % 9000);
    const t = (saat) => new Date(simdi - saat * 3600_000).toISOString();
    return {
      id: i + 1, platform: 'youtube', platform_video_id: `ornek${i}`, baslik: basliklar[i % 6], yayin_at: new Date(simdi - (i * 0.9 + 0.2) * gun).toISOString(),
      sure_sn: i % 3 ? 45 : 420, kanal_id: (i % 4) + 1, kanal, rol, abone, veri_tipi: 'ornek',
      son_t: t(0), izlenme, begeni: i % 5 ? Math.round(izlenme / 20) : null, yorum: 3,
      onceki_t: t(6), onceki_izlenme: Math.round(izlenme * 0.94),
      g1_t: t(24), g1_izlenme: Math.round(izlenme * 0.8), g7_t: null, g7_izlenme: null,
    };
  });
}
