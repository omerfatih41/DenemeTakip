// XYS'ye girer, kayıtlı olmayan denemeleri okur ve site/veri.json dosyasına yazar.
// XYS'de hiçbir şeyi değiştirmez. Günlük kayıtları herkese açık olabileceği için
// kullanıcı adı, deneme adı ve sonuç hiçbir zaman ekrana yazılmaz.
import { readFile, writeFile } from 'node:fs/promises';

const ADRES = process.env.XYS_ADRES || 'https://www.xysinav.com';
const DOSYA = new URL('./site/veri.json', import.meta.url);

class Hata extends Error {}

async function eskiVeri() {
  try { return JSON.parse(await readFile(DOSYA, 'utf8')).denemeler; } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}

const cerez = new Map();
async function istek(yol, secenek = {}) {
  const r = await fetch(ADRES + yol, {
    ...secenek, redirect: 'manual', signal: AbortSignal.timeout(60000),
    headers: {
      'User-Agent': 'deneme-takip/1.0', Accept: 'application/json',
      ...(cerez.size ? { Cookie: [...cerez].map(c => c.join('=')).join('; ') } : {}),
      ...(secenek.method ? { Origin: ADRES } : {}),
      ...secenek.headers,
    },
  });
  for (const c of r.headers.getSetCookie()) {
    const [ad, ...deger] = c.split(';')[0].split('=');
    cerez.set(ad.trim(), deger.join('='));
  }
  return r;
}
async function oku(yol) {
  const r = await istek(yol);
  if (r.status === 403) {
    // Cloudflare engeli HTML sayfasıyla, XYS'nin kendi reddi JSON ile gelir.
    const kod = (await r.text()).match(/error code:? ?(\d{4})|cf-error-details|Just a moment|you have been blocked/i);
    if (kod || r.headers.get('cf-mitigated')) throw new Hata(`XYS'nin güvenlik duvarı (Cloudflare) GitHub'dan gelen isteği durdurdu (${r.headers.get('cf-mitigated') || kod[1] || kod[0]}).`);
    throw new Hata(`XYS isteği reddetti (403, ${r.headers.get('server')}, ${r.headers.get('content-type')}).`);
  }
  if (!r.ok) throw new Hata(`XYS ${r.status} yanıtı verdi: ${yol.replace(/[0-9a-f-]{36}/, '…')}`);
  return r.json();
}

async function giris(kullanici, sifre) {
  const af = await oku('/api/v1/auth/antiforgery');
  const r = await istek('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [af.headerName]: af.requestToken },
    body: JSON.stringify({ identifier: kullanici.trim(), password: sifre, rememberMe: false }),
  });
  if (r.status === 401) throw new Hata('XYS kullanıcı adını veya şifreyi kabul etmedi. Gizli değişkenleri düzelt.');
  if (!r.ok) throw new Hata(`XYS girişi ${r.status} yanıtı verdi.`);
}

const VARLIK = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const metin = s => s.replace(/<[^>]*>/g, ' ')
  .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (t, x, d, ad) => x ? String.fromCodePoint(parseInt(x, 16)) : d ? String.fromCodePoint(+d) : VARLIK[ad] ?? t)
  .replace(/\s+/g, ' ').trim();
const konuAdi = s => s.replace(/\s*▶ Çözüm\s*$/, '').replace(/^\d+(\.\d+)+\.?\s*/, '').replace(/\u0307/g, '').trim();

function rapor(html) {
  const dersler = {};
  let ders = null;
  for (const [tablo] of html.matchAll(/<table[^>]*class="[^"]*reference-answer-table[\s\S]*?<\/table>/g)) {
    for (const [, ic] of tablo.replace(/<thead[\s\S]*?<\/thead>/g, '').matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
      const h = [...ic.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(m => metin(m[1]));
      if (h.length < 5) { ders = h[0]; continue; }
      if (!/^\d+$/.test(h[0])) continue;
      dersler[ders] ??= { r: '', t: [] };
      dersler[ders].r += h[4] || '0';
      dersler[ders].t.push(konuAdi(h[1]));
    }
  }
  return dersler;
}

async function deneme(x) {
  const dersler = rapor((await oku(`/api/v1/exams/me/results/${x.id}/html`)).html);
  const type = /AYT/.test(x.templateName) ? 'AYT' : 'TYT';
  // AYT'de tümüyle boş bırakılan testler alınmaz.
  if (type === 'AYT') for (const d of Object.keys(dersler)) if (/^0*$/.test(dersler[d].r)) delete dersler[d];
  const net = Object.values(dersler).reduce((a, d) => a + d.r.split('+').length - 1 - (d.r.split('-').length - 1) / 4, 0);
  if (Math.abs(net - x.net) > 0.01) return null;
  return {
    _id: x.id.slice(0, 8), name: x.examName.replace(/\s+/g, ' ').trim(), date: x.startsAtUtc.slice(0, 10), type, net: x.net,
    ...(type === 'TYT' ? { score: Math.round(x.score * 100) / 100 } : {}), subjects: dersler,
  };
}

async function calis() {
  const { XYS_KULLANICI, XYS_SIFRE } = process.env;
  const eksik = Object.entries({ XYS_KULLANICI, XYS_SIFRE }).filter(([, v]) => !v).map(([k]) => k);
  if (eksik.length) throw new Hata(`Eksik gizli değişken: ${eksik.join(', ')}`);

  const denemeler = await eskiVeri();
  await giris(XYS_KULLANICI, XYS_SIFRE);
  const { results } = await oku('/api/v1/exams/me/results/progress');
  let yeni = 0, uymayan = 0;
  for (const { result } of results) {
    if (denemeler.some(d => d._id === result.id.slice(0, 8))) continue;
    const d = await deneme(result);
    if (d) { denemeler.push(d); yeni++; } else uymayan++;
  }

  denemeler.sort((a, b) => a.date.localeCompare(b.date));
  await writeFile(DOSYA, JSON.stringify({ kontrol: new Date().toISOString(), denemeler }, null, 1) + '\n');
  console.log(`${yeni} yeni deneme eklendi.`);
  if (uymayan) console.log(`::warning::${uymayan} denemenin neti rapordaki cevaplarla tutmadığı için alınmadı, sonraki çalışmada yeniden denenecek.`);
}

calis().catch(e => {
  // Beklenmeyen hatalarda yalnız hata türü yazılır, içerik yazılmaz.
  console.log(`::error::${e instanceof Hata ? e.message : `Beklenmeyen hata: ${e.name} ${e.cause?.code ?? ''}`}`);
  process.exitCode = 1;
});
