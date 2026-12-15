# Kurulum (bir kerelik)

Sistem: ücretsiz kaynaklar + Gemini (araştırma) + Claude (yazım) → telefondaki web uygulaması.

1. **GitHub hesabı** aç (ücretsiz), **herkese açık (public)** yeni bir depo oluştur: `kumesedair-sekreter`.
   Not: ücretsiz GitHub Pages yalnızca herkese açık depoda çalışır; depoda yalnızca konu önerileri ve metinler olur, anahtar/şifre asla.
2. **Gemini anahtarı:** aistudio.google.com → "Get API key" (ücretsiz). Depoda Settings → Secrets and variables → Actions → New repository secret → ad: `GEMINI_API_KEY`, değer: anahtar.
3. Bu klasörün (`C:\VideoFactory\sekreter`) içeriğini depoya yükle.
4. Depoda Settings → Pages → Source: **GitHub Actions**.
5. Actions sekmesi → "Günlük araştırma" → Run workflow ile ilk denemeyi yap.
6. Claude'un bulut görevini (`claude-gorev.md`) her sabah 06:00'da çalışacak şekilde bu depoya bağla.
7. Telefonda Chrome ile `https://<kullanıcı>.github.io/kumesedair-sekreter/` aç → menü → "Ana ekrana ekle".

Yerelde deneme: `node scripts/topla.mjs`, `GEMINI_API_KEY=... node scripts/ozet-gemini.mjs`, `node scripts/yayin-hazirla.mjs --ornek`.
