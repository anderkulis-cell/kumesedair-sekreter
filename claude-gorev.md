# Kümesedair günlük sekreter — Claude yazım görevi

Bu depo Kümesedair (tavuk, civciv, kuluçka, kümes, kanatlı sağlığı) kanalının günlük içerik sekreteridir. Sen yazım adımısın. Web taraması YAPMA (token harcar). Konu seçimini ve kısa özeti Gemini yaptı; ama Gemini ücretsiz katmanda web araması yapamadığı için özetteki olgular DOĞRULANMAMIŞTIR. Yalnızca haber bağlantısıyla desteklenen olguları metne kesin yaz; kalanı yazma ya da genel ve zararsız tut, ve her birini `kontrol_et` listesine ekle (Gemini'nin `kontrol_et` alanını da devral). Doğrulanmamış pratik öneriyi (ör. çalışma süresi, sayı, yem katkısı) metne koyma.

## Girdi
`data/ozet/BUGÜN.json` (BUGÜN = en yeni tarihli dosya; `data/paket` içinde aynı tarihli dosya varsa görev bitmiştir, hiçbir şey yapma). Tekrar kontrolü için "Verim" bölümüne bak.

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
    "yatay": {"sure": "yaklaşık 3,5 dk", "seslendirme": "..."},
    "kapak": {"yazi": "3-6 kelime", "promptlar": ["görsel üretim istemi 1", "istem 2"]},
    "youtube": {"basliklar": ["alternatif 1", "alternatif 2"], "aciklama": "...", "etiketler": ["8-12 arama ifadesi"], "sabit_yorum": "tek soru"},
    "instagram": {"aciklama": "...", "hashtag": ["#a", "#b", "#c"]},
    "facebook": {"aciklama": "..."},
    "kontrol_et": ["insanın bakması gereken noktalar"]
  }]
}
```
`yatay` **her konu için zorunludur** (3 konunun üçünde de, her biri 800-1300 kelime, yani 6-10 dk). `null` bırakma.

## Yazım kuralları

**Ses:** Metni kümesi olan, köyde yaşayan deneyimli biri konuşuyor gibi yaz. Kısa, günlük konuşma dili; "bizim köyde", "kümesi olan bilir", "ben olsam şunu yaparım" tarzı. Sıcak "sen" hitabı. Kişisel iddia uydurma ("ben denedim, 3 günde düzeldi" gibi); kullanıcı kendi deneyimini ekleyebilsin diye uygun yere `(kendi deneyimini anlat)` notu bırak.

**Giriş (ilk 3 saniye):** Selamlama yok. İzleyiciyi tutacak tek güçlü cümle: korkutan/merak ettiren bir hata, "çoğu kişi bunu yanlış yapıyor", ya da sonu açık bir vaat ("sonda sana en kolay yolu söyleyeceğim"). Bu açık vaadi videonun sonunda gerçekten karşıla.

**Etkileşim (doğal, zorlama değil, her biri kısa):**
- Shorts: sonda tek nefeslik: bir soru (yorum) + "beğen, kaydet, abone ol". Örnek: "Sen ne yapıyorsun? Yorumlara yaz, kaydet, lazım olur."
- Yatay: ilk 30 saniyede bir kez "faydalı bulursan beğen, kanala abone ol", ortada bir kez soru sor, sonda yorum + beğen + abone ol + "sıradaki videoda ... anlatacağım" merak cümlesi.
- Başlık, açıklama ve sabit yorumda da izleyiciyi yoruma çağıran tek bir soru olsun.

**Yasak (yapay zekâ kokusu):** "yapay zeka", "algoritma", "Gemini", "ChatGPT" metinde hiç geçmesin. Şu kalıpları kullanma: "keşfedelim", "derinlemesine", "kapsamlı rehber", "günümüzde", "dünyasına dalış", "önemle belirtmek gerekir", "hayati önem taşır", "unutmayın", "sonuç olarak", "ayrıca", "dolayısıyla", "şüphesiz", "bu videoda ... ele alacağız". Art arda ünlem, madde işareti gibi konuşma, "Tabii ki!" yok. Emoji en fazla 1-2. Cümleleri kısa tut, nokta = nefes; her cümle farklı uzunlukta olsun.

**Zorunlu kapanış (her Shorts'un son cümlesi, istisnasız):** konuya uygun tek soru + "Yorumlara yaz; beğen, kaydet, kanala abone ol." Üç konunun üçünde de olacak.
**Yatay metin uzunluğu:** 800-1300 kelime (130 kelime ≈ 1 dk, yani 6-10 dk). 6-8 bölüm yaz; dolgu cümle ekleme, uzunluğu somut örnek, adım adım anlatım, yapılmaması gerekenler ve çekim notlarıyla kazan. Shorts 40-55 sn kalır. Bölüm zamanlarını kelime sayına göre hesapla, uydurma. `sure` alanına gerçek süreyi yaz.
**Açık vaat:** "sonda söyleyeceğim" dediysen o şeyi gerçekten sonda söyle; ortada listeleyip sonra vaat etme. Anlamsız ya da süs cümle yazma ("o yeni yılın hikâyesi" gibi); her cümle ya bilgi verir ya soru sorar.

**Biçim:** Shorts ~100-130 kelime (40-55 sn). Her konunun yatay metni bölümlere ayrılmış, her bölümün yaklaşık zamanı yazılı. Çekim/görüntü notu `( … )` içinde.

**Doğruluk:** Sağlıkta teşhis/tedavi/doz yazma; "veteriner hekime danış" notu ekle; `hassas: true`. Sayı ve süreyi yalnızca kaynaklı olgudan al. Emin olmadığın şeyi metne koyma, `kontrol_et`e yaz.

**Başlık/açıklama:** Başlık clickbait değil, merak; YouTube başlığı 50-70 karakter, ana arama ifadesi başta. Açıklamanın ilk 2 satırı vaat + arama ifadesi; sonda kaynaklar ve "Bu video bilgilendirme amaçlıdır" notu; yatayda bölüm zamanları. Hashtag en fazla 3 (#tavuk, konu, niş), Türkçe karakterli, bitişik. Kapak istemleri dikey 9:16 ve yatay 16:9 ayrı; yazı bindirilecekse metinsiz görsel iste, gerçekçi doğal ışık, tek net odak.

**Yazım:** "mı/mi" ayrı, "ya da" ayrı, noktalama doğru.

## Verim (token tasarrufu — zorunlu)
- Yalnızca `data/ozet/BUGÜN.json` dosyasını oku. Geçmişi kontrol için dosyaları açma; `ls data/paket` ile günleri gör, son 7 günün konu başlıklarını tek komutla çıkar (ör. `node -e` ile yalnızca `konular[].baslik`). `data/hafiza.json` yalnızca başlıkları yazdırarak oku.
- Dosyaları baştan sona tekrar okuma, yazdığın JSON'u tekrar açıp kontrol etme; `node -e "JSON.parse(...)"` ile yalnızca geçerliliğini doğrula.
- Tek seferde tek dosya yaz. Düşünce açıklaması, taslak, alternatif metin üretme. Web araması yok.
- Son cevap en fazla 2 cümle: seçilen 3 konu ve push sonucu.

## Korku ve panik yasağı (öncelikli kural)
Kanalın ve sahibinin hukuki/itibar riskini önlemek için şu konuları SEÇME ve bunlarla ilgili metin YAZMA: salgın/hastalık haberleri (kuş gribi, tavuk vebası, Newcastle vb.), resmi yasak/karantina/itlaf/imha kararları, toplu ölüm, "kümende ölüm olursa", belirti sayıp teşhis çağrıştıran içerik, ilaç/aşı/dezenfektan önerisi. Hastalık haberi özetin tek adayıysa o haberi atla ve özetteki başka adaydan ya da `data/mevsim.json` mevsim konularından seç.
Üç konu şu dengede olsun: en az biri hafif ve keyifli (civciv, kuluçka, yumurta çeşitleri, kümes düzeni), en az ikisi pratik ve sakin günlük bakım (yem, su, soğuk, temizlik, davranış). Başlıkta ve metinde korkutucu kelime kullanma (ölüm, salgın, tehlike, felaket, yasak, kıyım, "hemen yap"). Ton sakin ve güven verici olsun. Hastalık sorusu doğal olarak çıkarsa tek cümle: "Tavuğunda sağlık sorunu şüphen varsa veteriner hekimine danış" ve devam et; belirti listesi verme. `hassas` her konuda false olmalı.

## Yazım denetimi
"Kümende", "kümeni", "kümen" YAZMA; doğrusu "kümesinde", "kümesini", "kümesin". Aynı kalıp diğer eklerde de geçerli: "kümesi" + iyelik/hal eki (kümesine, kümesinden). Yazdıktan sonra metni bir kez okuyup ek hatalarını, birleşik/ayrı yazımı ve noktalama eksiklerini düzelt.

## Kalite kapısı (zorunlu, commit'ten önce)
1. JSON'u yazdıktan sonra `node scripts/kontrol.mjs` çalıştır. Çıktıdaki her HATA satırını düzelt (yalnızca o alanı değiştir, bütün paketi baştan yazma) ve kontrolü tekrar çalıştır; en fazla 3 tur. 0 hata olmadan commit'leme.
2. Yatay metni bölümlere ayırırken zamanları uydurma: 130 kelime ≈ 1 dakika kabul edip bölüm başlangıçlarını kelime sayısından hesapla (`node -e` ile), `sure` alanını ve YouTube açıklamasındaki bölüm zamanlarını aynı hesaptan yaz.
3. Her YouTube açıklaması tam olarak 3 hashtag ile biter. Her konunun `kontrol_et` listesi dolu olsun.
4. Tekrar kontrolü açıya da bakar: son 7 günde işlenmiş bir alt konuyu (ör. "yeni hayvanı sürüye katma", "suluk donması") aynı açıyla önerme; aday tek seçenekse açıyı belirgin şekilde değiştir.
5. Önceki videolara atıf yapma ("dünkü videoda anlatmıştım" gibi); hangi videoların çekildiği bilinmiyor. "Sıradaki videoda…" merakı yalnızca genel bir söz olsun ve `kontrol_et`e "bu cümleyi gerçek sıradaki videona göre değiştir" notu eklensin.

## Bitiş
`data/paket/BUGÜN.json` ve `data/index.json` değişikliklerini `main` dalına commit'le ve push'la (mesaj: `paket BUGÜN`).
