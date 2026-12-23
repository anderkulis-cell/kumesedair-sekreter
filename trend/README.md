# Kümesedair Trend (Aşama 1a: veri toplama)

## Kurulum (bir kerelik)
1. **YouTube anahtarı:** console.cloud.google.com → proje aç → "YouTube Data API v3"ü etkinleştir → Kimlik bilgileri → API anahtarı.
2. **Supabase:** supabase.com'da ücretsiz proje aç (bölge: AB). SQL Editor'a `db/migrations/001_ilk_sema.sql` içeriğini yapıştırıp çalıştır.
3. `.env.example` dosyasını `.env` adıyla kopyala; proje adresini ve **secret** anahtarı yaz. Aynı üç değeri GitHub deposunda Settings → Secrets and variables → Actions altına ekle.
4. Kanalları ekle: `node --env-file=trend/.env trend/kanal-ekle.mjs rakip @kanal1 @kanal2`
5. İlk tarama: `node --env-file=trend/.env trend/topla.mjs`

## Test
`node --test trend/tests/trend.test.mjs`

## Kurallar
- Başkalarının verisi 30 gün sonra silinir (`eski_verileri_sil`), kendi kanalınız korunur.
- Gizli anahtar yalnızca `.env` ve GitHub Secrets'ta durur; web sayfasına konmaz.
- Kaldırma: `trend/`, `web/trend/` ve `.github/workflows/trend.yml` silinir.

## Ekran (aşama 1b): web/trend
1. Supabase → Authentication → Users → Add user: kendi e-posta ve şifreniz.
2. SQL Editor'da `db/migrations/002_ekran.sql` çalıştır (o anki kullanıcıya okuma izni verir).
3. API Keys sayfasındaki **publishable** anahtarı `web/trend/ayar.mjs` içine yaz.
4. GitHub'a `web/` ve `trend/` yükle. Adres: .../kumesedair-sekreter/trend/
- Deneme görünümü: `trend/?ornek`
- Çarpan ve hız hesaplarını kapatmak: `ayar.mjs` → `HESAPLANAN_METRIKLER = false`.
