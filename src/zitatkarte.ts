/* BuchZeit – zitatkarte (Etappe 22, .34): Zitat-Karte und Monats-Collage als Bild zum Teilen.
   Welche Bücher in die Collage gehören, sagt die Fachklasse Statistik (fertigImMonat); hier wird nur gezeichnet. */
import {locale, t, tn} from './sprache.js';
import {$, S, esc, fdate, today} from './grundlagen.js';
import {Karte} from './karte.js';
import {TeilenFenster} from './fenster.js';
import {covDaten} from './cover.js';
import {Statistik} from './statistik.js';
import type {Zitat} from './modell.js';

const bildLaden = (src: string) =>
  new Promise<HTMLImageElement | null>(ok => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });

/** Text auf mehrere Zeilen umbrechen @returns Zeilen (höchstens max, dann …) */
function zeilen(K: Karte, text: string, breite: number, max: number) {
  const w = text.split(/\s+/),
    out: string[] = [];
  let z = '';
  for (const x of w) {
    const n = z ? z + ' ' + x : x;
    if (K.x.measureText(n).width > breite && z) {
      out.push(z);
      z = x;
    } else z = n;
  }
  if (z) out.push(z);
  if (out.length > max) {
    out.length = max;
    out[max - 1] = K.fit(out[max - 1] + ' …', breite);
  }
  return out;
}

/** Bild einer Zitat-Karte @param z Zitat @param titel @param autor */
export async function zitatKarte(z: Zitat, titel: string, autor = '') {
  await Karte.schrift();
  const K = new Karte(1080, 1350).hintergrund(),
    {x, W} = K;
  x.fillStyle = '#ff6a4d';
  K.schrift(34, 800);
  x.fillText('BUCHZEIT', 72, 110);
  if (Karte.qrAn) K.qr();
  x.fillStyle = 'rgba(255,106,77,.9)';
  K.schrift(220, 800);
  x.fillText('❝', 60, 360);
  let px = 64,
    Z: string[] = [];
  for (; px >= 36; px -= 4) {
    K.schrift(px, 700);
    Z = zeilen(K, z.t, W - 160, 12);
    if (Z.length * px * 1.35 < 640) break;
  }
  x.fillStyle = '#fff';
  Z.forEach((l, i) => x.fillText(l, 80, 440 + i * px * 1.35));
  const y = 440 + Z.length * px * 1.35 + 60;
  x.fillStyle = 'rgba(255,255,255,.85)';
  K.schrift(40, 800);
  x.fillText(K.fit('— ' + titel, W - 160), 80, y);
  x.fillStyle = 'rgba(255,255,255,.65)';
  K.schrift(32, 600);
  if (autor || z.s) x.fillText(K.fit([autor, z.s].filter(Boolean).join(' · '), W - 160), 80, y + 52);
  K.fuss(fdate(today()));
  return K.blob();
}
/** Fenster mit der Zitat-Karte zum Teilen @param d Buch(-Entwurf) @param i Nummer des Zitats */
export async function zitatKarteTeilen(d: {title?: string; author?: string; zitate?: Zitat[]}, i: number) {
  const z = (d.zitate || [])[i];
  if (!z) return;
  const f = new TeilenFenster('zsh'),
    text = `„${z.t}“\n— ${d.title || ''}${d.author ? ', ' + d.author : ''}`;
  f.neuZeichnen = () => zitatKarteTeilen(d, i);
  f.oeffnen(`<h3>❝ ${t('zt.karte')}</h3><div id="zimg" class="gimgs"><p><span class="spin"></span></p></div>
  <div class="acts"><button class="btn pri" data-zakt="teilen">${t('sh.teilen')}</button><button class="btn" data-zakt="kopieren">${t('sh.kopieren')}</button><button class="btn" data-zakt="speichern">${t('sh.speichern')}</button><button class="btn" data-close>${t('sh.schliessen')}</button></div>`);
  let blob: Blob | null = null;
  try {
    blob = await zitatKarte(z, d.title || '', d.author || '');
  } catch (e) {}
  f.setzeBilder([{blob, file: 'buchzeit-zitat.png'}]);
  const el = $('#zimg');
  if (el)
    el.innerHTML = blob
      ? `<img src="${f.url}" alt="${esc(t('zt.karte'))}" class="cardimg">`
      : `<p class="meta">${t('sh.keinBild')}</p>`;
  for (const b of document.querySelectorAll('[data-zakt]'))
    (b as HTMLElement).onclick = () => f.aktion((b as HTMLElement).dataset.zakt as 'teilen', text);
}

/* ---------- Monats-Collage ---------- */
/** Bild der Monats-Collage @param ym JJJJ-MM */
export async function collageBild(ym: string) {
  await Karte.schrift();
  const L = new Statistik(S.books).fertigImMonat(ym),
    [y, m] = ym.split('-').map(Number),
    name = new Date(y, m - 1, 1).toLocaleDateString(locale(), {month: 'long', year: 'numeric'});
  const K = new Karte(1080, 1350)
      .hintergrund()
      .kopf(name, tn('cl.fertig', L.length, {n: L.length}), {gross: 76, klein: 56}),
    {x, W} = K,
    n = Math.max(1, L.length),
    sp = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4,
    gap = 24,
    /* Reihen müssen auch in der Höhe passen: unten bleibt Platz für die Fußzeile */
    reihen = Math.ceil(Math.min(n, 16) / sp),
    frei = K.H - 320 - 130 - (L.length > 16 ? 50 : 0),
    sz = Math.floor(Math.min((W - 144 - gap * (sp - 1)) / sp, (frei - gap * (reihen - 1)) / reihen)),
    imgs = await Promise.all(L.slice(0, 16).map(b => (covDaten(b.id) ? bildLaden(covDaten(b.id) as string) : null)));
  L.slice(0, 16).forEach((b, i) => {
    const cx = 72 + (i % sp) * (sz + gap),
      cy = 320 + Math.floor(i / sp) * (sz + gap);
    if (imgs[i]) K.cover(imgs[i], cx, cy, sz);
    else {
      /* ohne Cover (oder nur als Adresse gespeichert): Kachel mit dem Titel */
      x.save();
      x.fillStyle = 'rgba(255,255,255,.12)';
      x.beginPath();
      x.roundRect ? x.roundRect(cx, cy, sz, sz, 24) : x.rect(cx, cy, sz, sz);
      x.fill();
      x.fillStyle = '#fff';
      K.schrift(Math.max(22, Math.round(sz / 9)), 800);
      zeilen(K, b.title, sz - 32, 4).forEach((l, j) =>
        x.fillText(l, cx + 16, cy + 16 + (j + 1) * Math.round(sz / 7.5))
      );
      x.restore();
    }
  });
  if (!L.length) {
    x.fillStyle = 'rgba(255,255,255,.75)';
    K.schrift(40, 600);
    x.fillText(t('cl.leer'), 72, 420);
  }
  if (L.length > 16) {
    x.fillStyle = 'rgba(255,255,255,.75)';
    K.schrift(34, 600);
    x.fillText(t('au.weitere', {n: L.length - 16}), 72, 320 + 4 * (sz + gap) + 10);
  }
  K.fuss();
  return {blob: await K.blob(), n: L.length};
}
let clYm = '';
/** Fenster „Monats-Collage“ (Statistik) @param ym JJJJ-MM, ohne: dieser Monat */
export async function collageFenster(ym?: string) {
  clYm = ym || today().slice(0, 7);
  const f = new TeilenFenster('csh');
  f.oeffnen(`<h3>🖼️ ${t('cl.titel')}</h3>
  <div class="mnav"><button type="button" class="btn sm" data-clm="-1" aria-label="${t('cl.vor')}">‹</button><b id="clname"></b><button type="button" class="btn sm" data-clm="1" aria-label="${t('cl.nach')}">›</button></div>
  <div id="climg" class="gimgs"><p><span class="spin"></span></p></div>
  <div class="acts"><button class="btn pri" data-clakt="teilen">${t('sh.teilen')}</button><button class="btn" data-clakt="speichern">${t('sh.speichern')}</button><button class="btn" data-close>${t('sh.schliessen')}</button></div>`);
  const zeichnen = async () => {
    const [y, m] = clYm.split('-').map(Number),
      nm = $('#clname');
    if (nm) nm.textContent = new Date(y, m - 1, 1).toLocaleDateString(locale(), {month: 'long', year: 'numeric'});
    let r: {blob: Blob | null; n: number} = {blob: null, n: 0};
    try {
      r = await collageBild(clYm);
    } catch (e) {}
    f.setzeBilder([{blob: r.blob, file: `buchzeit-collage-${clYm}.png`}]);
    const el = $('#climg');
    if (el)
      el.innerHTML = r.blob
        ? `<img src="${f.url}" alt="${esc(t('cl.titel'))}" class="cardimg">`
        : `<p class="meta">${t('sh.keinBild')}</p>`;
  };
  f.neuZeichnen = zeichnen;
  for (const b of document.querySelectorAll('[data-clm]'))
    (b as HTMLElement).onclick = () => {
      const [y, m] = clYm.split('-').map(Number),
        d = new Date(y, m - 1 + +((b as HTMLElement).dataset.clm as string), 1);
      clYm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      zeichnen();
    };
  for (const b of document.querySelectorAll('[data-clakt]'))
    (b as HTMLElement).onclick = () => f.aktion((b as HTMLElement).dataset.clakt as 'teilen', t('cl.titel'));
  await zeichnen();
}
