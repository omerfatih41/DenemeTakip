// "XYS'den güncelle" yer imi bu dosyayı, kullanıcının açık XYS oturumunda çalıştırır.
// Sitede olmayan denemeleri okur ve açılan site sekmesine gönderir. XYS'de hiçbir şeyi değiştirmez.
const SITE = new URL(import.meta.url).origin;
const sekme = window.__denemeTakip;
const bekle = ms => new Promise(r => setTimeout(r, ms));
const temiz = s => s.replace(/\s+/g, ' ').trim();
const konuAdi = s => temiz(s).replace(/\s*▶ Çözüm\s*$/, '').replace(/^\d+(\.\d+)+\.?\s*/, '').replace(/\u0307/g, '').trim();
const yolla = m => sekme.postMessage({ denemeTakip: 1, ...m }, SITE);

async function json(yol) {
  const r = await fetch(yol);
  if (r.status === 401) throw new Error('XYS oturumun kapalı. Giriş yapıp yer imine yeniden bas.');
  if (!r.ok) throw new Error(`XYS ${r.status} yanıtı verdi. Biraz sonra yeniden dene.`);
  return r.json();
}

// Site sekmesi açılınca kayıtlı denemelerin kimliklerini bildirir.
async function kayitlilar() {
  let ids = null;
  const al = ev => { if (ev.origin === SITE && ev.source === sekme && ev.data?.denemeTakip && Array.isArray(ev.data.kayitli)) ids = ev.data.kayitli; };
  addEventListener('message', al);
  for (let i = 0; i < 60 && !ids; i++) { yolla({ is: 'selam' }); await bekle(500); }
  removeEventListener('message', al);
  if (!ids) throw new Error('Site açılmadı. Yer imine yeniden bas.');
  return ids;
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

if (!/(^|\.)xysinav\.com$/.test(location.hostname)) alert('Bu yer imi XYS sayfasında çalışır. Önce xysinav.com adresini aç.');
else if (!sekme) alert('Tarayıcı site sekmesini açmayı engelledi. Bu site için açılır pencerelere izin verip yeniden dene.');
else {
  try {
    const kayitli = await kayitlilar();
    yolla({ is: 'bilgi', metin: 'XYS okunuyor…' });
    const { results } = await json('/api/v1/exams/me/results/progress');
    const yeni = results.map(r => r.result).filter(x => !kayitli.includes(x.id.slice(0, 8)));
    const denemeler = [];
    for (const x of yeni) {
      yolla({ is: 'bilgi', metin: `Yeni deneme okunuyor: ${denemeler.length + 1} / ${yeni.length}` });
      denemeler.push(await deneme(x));
    }
    yolla({ is: 'denemeler', denemeler });
  } catch (e) {
    yolla({ is: 'bilgi', metin: e.message });
  }
}
