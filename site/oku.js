// "XYS'den güncelle" yer imi bu dosyayı, kullanıcının açık XYS oturumunda çalıştırır.
// Sitede olmayan denemeleri okur ve siteye adresin # kısmında taşır; bu kısım sunuculara gönderilmez.
// XYS'de hiçbir şeyi değiştirmez.
const SITE = new URL('./', import.meta.url).href;
const temiz = s => s.replace(/\s+/g, ' ').trim();
const konuAdi = s => temiz(s).replace(/\s*▶ Çözüm\s*$/, '').replace(/^\d+(\.\d+)+\.?\s*/, '').replace(/\u0307/g, '').trim();

const kutu = document.createElement('div');
kutu.style.cssText = 'position:fixed;inset:auto 12px 24px;z-index:2147483647;margin:auto;max-width:440px;padding:18px;border-radius:14px;background:#2a1a21;color:#fff;font:600 17px/1.4 system-ui,sans-serif;box-shadow:0 8px 30px #0006';
kutu.setAttribute('role', 'status');
function yaz(metin, baglanti) {
  kutu.textContent = metin;
  if (!baglanti) return;
  const a = document.createElement('a');
  a.href = SITE; a.textContent = 'Siteyi aç';
  a.style.cssText = 'display:block;margin-top:12px;padding:12px;border-radius:10px;background:#fff;color:#2a1a21;text-align:center;text-decoration:none';
  const k = document.createElement('button');
  k.textContent = 'Kapat'; k.onclick = () => kutu.remove();
  k.style.cssText = 'display:block;width:100%;margin-top:8px;padding:12px;border:0;background:none;color:#fff;font:inherit';
  kutu.append(a, k);
}

async function json(yol) {
  const r = await fetch(yol);
  if (r.status === 401) throw new Error('XYS oturumun kapalı. Giriş yapıp yeniden dene.');
  if (!r.ok) throw new Error(`Sunucu ${r.status} yanıtı verdi. Biraz sonra yeniden dene.`);
  return r.json();
}

async function deneme(x) {
  const { html } = await json(`/api/v1/exams/me/results/${x.id}/html`);
  const subjects = {};
  let ders = null;
  for (const tablo of new DOMParser().parseFromString(html, 'text/html').querySelectorAll('table.reference-answer-table')) {
    for (const tr of [...tablo.rows].slice(1)) {
      const h = [...tr.cells].map(t => temiz(t.textContent));
      if (h.length < 5) { ders = h[0]; continue; }
      if (!/^\d+$/.test(h[0])) continue;
      subjects[ders] ??= { r: '', t: [] };
      subjects[ders].r += h[4] || '0';
      subjects[ders].t.push(konuAdi(h[1]));
    }
  }
  const type = /AYT/.test(x.templateName) ? 'AYT' : 'TYT';
  // AYT'de tümüyle boş bırakılan testler alınmaz.
  if (type === 'AYT') for (const d of Object.keys(subjects)) if (/^0*$/.test(subjects[d].r)) delete subjects[d];
  return {
    _id: x.id.slice(0, 8), name: temiz(x.examName), date: x.startsAtUtc.slice(0, 10), type, net: x.net,
    ...(type === 'TYT' ? { score: Math.round(x.score * 100) / 100 } : {}), subjects,
  };
}

async function paketle(veri) {
  const akis = new Blob([JSON.stringify(veri)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  let s = '';
  for (const b of new Uint8Array(await new Response(akis).arrayBuffer())) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

if (!/(^|\.)xysinav\.com$/.test(location.hostname)) alert('Bu yer imi XYS sayfasında çalışır. Önce xysinav.com adresini aç.');
else {
  document.body.append(kutu);
  try {
    yaz('Denemelerin okunuyor…');
    const [{ denemeler: kayitli }, { results }] = await Promise.all([json(SITE + 'veri.json?' + Date.now()), json('/api/v1/exams/me/results/progress')]);
    const yeni = results.map(r => r.result).filter(x => !kayitli.some(e => e._id === x.id.slice(0, 8)));
    if (!yeni.length) yaz('Yeni deneme yok, site güncel.', true);
    else {
      const denemeler = [];
      for (const x of yeni) {
        yaz(`Yeni deneme okunuyor: ${denemeler.length + 1} / ${yeni.length}`);
        denemeler.push(await deneme(x));
      }
      location.href = SITE + '#ekle=' + await paketle(denemeler);
    }
  } catch (e) {
    yaz(e.message, true);
  }
}
