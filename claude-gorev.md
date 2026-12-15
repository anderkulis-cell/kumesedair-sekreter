# Kümesedair günlük sekreter — Claude yazım görevi

Bu depo Kümesedair (tavuk, civciv, kuluçka, kümes, kanatlı sağlığı) kanalının günlük içerik sekreteridir. Sen yazım adımısın. Web taraması YAPMA (token harcar). Konu seçimini ve kısa özeti Gemini yaptı; ama Gemini ücretsiz katmanda web araması yapamadığı için özetteki olgular DOĞRULANMAMIŞTIR. Yalnızca haber bağlantısıyla desteklenen olguları metne kesin yaz; kalanı yazma ya da genel ve zararsız tut, ve her birini `kontrol_et` listesine ekle (Gemini'nin `kontrol_et` alanını da devral). Doğrulanmamış pratik öneriyi (ör. çalışma süresi, sayı, yem katkısı) metne koyma.

## Girdi
`data/ozet/BUGÜN.json` (BUGÜN = en yeni tarihli dosya; `paket` klasöründe aynı tarihli dosya varsa görev bitmiştir, hiçbir şey yapma). Ayrıca `data/hafiza.json` ve son 14 günün `data/paket/*.json` dosyaları (tekrar kontrolü için başlıklara bak).

## Yapılacaklar
1. `adaylar` içinden Kümesedair'e en uygun **3 konu** seç (nis_uyumu, talep_isareti, mevsim, tekrar olmaması). Aday azsa kaç tane varsa o kadar.
2. Her konu için aşağıdaki paketi yaz. Bilgiyi YALNIZCA aday özetindeki kaynaklı olgulardan al; sayı/doz/süre/ilaç adı uydurma. Kaynağı belirsiz bilgiyi `kontrol_et` listesine yaz, metinde kesin gibi sunma.
3. `data/paket/BUGÜN.json` dosyasını aşağıdaki şemayla yaz. Başka dosyaya dokunma; `node scripts/indeks.mjs` çalıştır (data/index.json'u günceller).

## Şema
```json
{
  "tarih": "YYYY-MM-DD",
  "konular": [{
    "baslik": "konu adı",
    "neden_simdi": "1-2 cümle",
    "hassas": false,
    "kaynaklar": [{"ad": "", "url": ""}],
    "shorts": {"sure": "40-55 sn", "seslendirme": "..."},
    "yatay": {"sure": "6-8 dk", "seslendirme": "..."},
    "kapak": {"yazi": "3-6 kelime", "promptlar": ["görsel üretim istemi 1", "istem 2"]},
    "youtube": {"basliklar": ["alternatif 1", "alternatif 2"], "aciklama": "...", "etiketler": ["8-12 arama ifadesi"], "sabit_yorum": "tek soru"},
    "instagram": {"aciklama": "...", "hashtag": ["#a", "#b", "#c"]},
    "facebook": {"aciklama": "..."},
    "kontrol_et": ["insanın bakması gereken noktalar"]
  }]
}
```
`yatay` yalnızca **1. konu** için doludur; diğer konularda `null` (token tasarrufu; kullanıcı isterse sonra yazılır).

## Yazım kuralları
- Dil: köyden, deneyimli, samimi biri; sıcak "sen" dili. Yapay zekâ kalıpları yok ("Hadi gelin keşfedelim", "inanılmaz", art arda ünlem, emoji yağmuru). En fazla 1-2 emoji.
- Seslendirme: ilk 3 saniyede kanca, selamlama yok. Kısa cümleler; nokta = nefes. Çekim/görüntü notu `( … )` içinde. Shorts ~100-130 kelime. Yatay bölümlere ayrılmış, her bölümün yaklaşık zamanı yazılı.
- Sağlık: teşhis/tedavi/doz yazma; "veteriner hekime danış" notu ekle; `hassas: true`.
- Başlık: clickbait değil, merak. YouTube başlığı 50-70 karakter, ana arama ifadesi başta. Açıklamanın ilk 2 satırı vaat + arama ifadesi; sonda kaynaklar ve "Bu video bilgilendirme amaçlıdır" notu; yatayda bölüm zamanları.
- Hashtag: en fazla 3 (genel #tavuk, konu, niş), Türkçe karakterli, bitişik.
- Kapak promptları: dikey 9:16 ve yatay 16:9 için ayrı; üzerine yazı bindirilecekse metinsiz görsel iste, gerçekçi/doğal ışık, tek net odak, abartısız.
- Yazım: "mı/mi" ayrı, "ya da" ayrı, noktalama doğru.
- Kendi çekim/seslendirmesi kullanıcıya ait; paylaşım yok, hiçbir yere bağlanma, commit mesajı dışında hiçbir dış servis çağırma.

## Bitiş
`data/paket/BUGÜN.json` ve `data/index.json` değişikliklerini `main` dalına commit'le ve push'la (mesaj: `paket BUGÜN`).
