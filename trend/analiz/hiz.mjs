// İzlenme artışı. Zamanlayıcı gecikebildiği için gerçek kayıt saatleri kullanılır.
// Yeterli geçmiş yoksa null döner ("Veri Yok"), asla 0 uydurulmaz.
const SAAT = 3600_000;

const sirala = (anliklar) =>
  anliklar
    .filter((a) => a.izlenme !== null && a.izlenme !== undefined)
    .map((a) => ({ t: Date.parse(a.recorded_at), izlenme: a.izlenme }))
    .sort((a, b) => a.t - b.t);

/** Son iki ölçüm arasındaki saatlik ve günlük artış hızı. */
export function artisHizi(anliklar) {
  const s = sirala(anliklar);
  if (s.length < 2) return null;
  const [once, son] = s.slice(-2);
  const saat = (son.t - once.t) / SAAT;
  if (saat <= 0) return null;
  const saatlik = (son.izlenme - once.izlenme) / saat;
  return { saatlik, gunluk: saatlik * 24, aralikSaat: saat };
}

/**
 * Son `saat` saatteki değişim. Pencere başına en yakın ölçüm alınır; o ölçüm pencereden
 * çeyrekten fazla sapıyorsa (geçmiş kısa ya da arada boşluk var) null döner.
 */
export function degisim(anliklar, saat) {
  const s = sirala(anliklar);
  if (s.length < 2) return null;
  const son = s.at(-1);
  const hedef = son.t - saat * SAAT;
  const bas = s.slice(0, -1).reduce((en, a) => (Math.abs(a.t - hedef) < Math.abs(en.t - hedef) ? a : en));
  if (Math.abs(bas.t - hedef) > (saat * SAAT) / 4) return null;
  return { artis: son.izlenme - bas.izlenme, olculenSaat: (son.t - bas.t) / SAAT };
}
