/* BuchZeit – tiers (.41): Oberfläche der Tier-Listen (Statistik → 🏅 Tiers, Buch-Fenster, „Einordnen“ beim Abhaken).
   Rechnen und Speichern macht die Fachklasse TierListe (tierliste.ts); hier wird nur gezeichnet. */
import type {Schluessel} from './lang/de.js';
import {t, tn} from './sprache.js';
import {V} from './zustand.js';
import {$, MN, MS, S, esc, find, genreGleich, genreName, persist, serKey, today} from './grundlagen.js';
import {ask, closeSheet2, openSheet2, TeilenFenster, toast} from './fenster.js';
import {covDaten, covImg} from './cover.js';
import {Karte} from './karte.js';
import {TIER_MAX, TIER_MIN, TIER_VORLAGEN, TierListe} from './tierliste.js';
import {EREIGNISSE, BuchAbgehaktEvent} from './ereignisse.js';
import type {TierBuch, TierEintrag} from './tierliste.js';
import {ZEIT_WAHL, imZeitraum, wahlVon, zeitraumAus, zeitraumFuer} from './tierzeitraum.js';
import type {TierZeitraum, ZeitWahl} from './tierzeitraum.js';
import type {Book} from './modell.js';
import {buchAuswahl} from './auswahlfenster.js';

/** Farben der Reihen (App-Palette; ab der 6. Reihe ruhige Töne) */
export const TIER_FARBEN = ['#ff6a4d', '#ff9f6b', '#ffd166', '#9fd8a6', '#9ab8ff', '#c7b8f0', '#d6d4e4'];
const VICON: Record<string, string> = {
  gesamt: '🏅',
  spannung: '⚡',
  ende: '🎬',
  figuren: '🧑‍🤝‍🧑',
  sprecher: '🎙️',
  cover: '🖼️',
  reihen: '📚',
  frei: '✏️'
};
TierListe.genreWert = genreGleich;
const reiheVon = (b: TierBuch) => serKey(b as unknown as Parameters<typeof serKey>[0]);
const buecher = () => S.books as unknown as TierBuch[];
const listen = () => S.tiers.filter(x => !x.weg);
export const aktuelle = () => {
  const L = listen();
  return L.find(x => x.id === V.tierId) || L[0] || null;
};
const kuerzel = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
const farbeVon = (k: string) => {
  let h = 0;
  for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${Math.round((h * 137.508) % 360)} 42% 38%)`;
};
/** Zeitraum als Text: „2027“, „Januar 2027“, „Okt. 2026 – März 2027“, „ab …“, „bis …“; ohne Grenze leer */
export function zeitText(z: TierZeitraum) {
  const m = (x: string, N: string[]) => `${N[+x.slice(5, 7) - 1]} ${x.slice(0, 4)}`;
  if (z.jahr) return String(z.jahr);
  if (z.von && z.bis) return z.von === z.bis ? m(z.von, MN) : `${m(z.von, MS)} – ${m(z.bis, MS)}`;
  if (z.von) return t('tr.z.ab', {x: m(z.von, MS)});
  return z.bis ? t('tr.z.bis', {x: m(z.bis, MS)}) : '';
}
/** Name einer Vorlage in der gewählten Sprache; „Gesamt“ trägt den Zeitraum im Namen */
export const vorlageName = (k: string, z: TierZeitraum = zeitraumFuer('jahr', today())) =>
  t(('tr.v.' + k) as Schluessel, {y: zeitText(z)}).trim();

function eintragHTML(L: TierListe, e: TierEintrag) {
  const sel = V.tierSel === e.key,
    al = `${e.name}${L.art !== 'buch' ? ', ' + tn('allg.buch', e.n, {n: e.n}) : ''}`;
  if (L.art === 'buch') {
    const id = e.ids[0],
      img = covImg(id, 'tier-cover');
    return `<button type="button" class="tier-eintrag${sel ? ' sel' : ''}" data-tk="${esc(e.key)}" aria-pressed="${sel}" aria-label="${esc(al)}"><span class="tier-name" aria-hidden="true">${esc(e.name)}</span>${img || `<span class="tier-cover tier-cover-leer" style="background:${farbeVon(e.key)}" aria-hidden="true"></span>`}</button>`;
  }
  return `<button type="button" class="tier-eintrag tier-person${sel ? ' sel' : ''}" data-tk="${esc(e.key)}" aria-pressed="${sel}" aria-label="${esc(al)}"><span class="tier-name" aria-hidden="true">${esc(e.name)}</span><span class="tier-kreis" style="background:${farbeVon(e.key)}" aria-hidden="true">${esc(kuerzel(e.name))}<i>${e.n}</i></span></button>`;
}
/** Inhalt von Statistik → 🏅 Tiers */
export function tierHTML() {
  const L = aktuelle();
  if (!L) return `<div class="tier-leer"><p class="meta">${t('tr.intro')}</p>${vorlagenHTML()}</div>`;
  V.tierId = L.id;
  const E = L.eintraege(buecher(), reiheVon),
    {R, offen} = L.verteilt(E),
    chips = `<div class="seg tier-listen" role="group" aria-label="${t('tr.listen')}">${listen()
      .map(
        x =>
          `<button type="button" class="chip" data-tlist="${x.id}" aria-pressed="${x.id === L.id}">${VICON[x.vorlage] || '🏅'} ${esc(x.name)}</button>`
      )
      .join('')}<button type="button" class="chip" data-tneu>${t('tr.neu')}</button></div>`;
  const sel = V.tierSel && E.find(e => e.key === V.tierSel);
  const rows =
    R.map(
      (es, i) =>
        `<div class="tier-zeile" data-tr="${i}"><span class="tier-stufe" style="background:${TIER_FARBEN[i]}"><b>${esc(L.reihen[i])}</b></span><div class="tier-feld">${es.map(e => eintragHTML(L, e)).join('')}</div></div>`
    ).join('') +
    `<div class="tier-zeile tier-offen" data-tr="-1"><span class="tier-stufe"><b>${t('tr.offenKurz')}</b></span><div class="tier-feld">${offen.length ? offen.map(e => eintragHTML(L, e)).join('') : `<span class="meta">${t(E.length ? (L.nur ? 'tr.nurLeer' : 'tr.alleDrin') : 'tr.leer')}</span>`}</div></div>`;
  const pick = sel
    ? `<div class="tier-wahl" role="group" aria-label="${esc(t('tr.einordnenX', {x: sel.name}))}"><b>${esc(t('tr.einordnenX', {x: sel.name}))}</b><div class="tier-reihen">${L.reihen
        .map(
          (r, i) =>
            `<button type="button" data-tset="${i}" style="background:${TIER_FARBEN[i]}" aria-pressed="${L.platz[sel.key] === i}">${esc(r)}</button>`
        )
        .join(
          ''
        )}</div><div class="acts"><button type="button" class="btn sm" data-tset="-1">${t('tr.zurueckOffen')}</button><button type="button" class="btn sm" data-traus>${t('tr.raus')}</button><button type="button" class="lnk" data-tselx>${t('sh.schliessen')}</button></div></div>`
    : '';
  const neu = L.neue(E).length,
    hinweis = L.fw
      ? `<div class="box" id="trfw"><p class="meta">${esc(t('tr.filterWeg', {n: L.fw}))}</p><div class="acts"><button type="button" class="btn sm" data-tfwok>${t('allg.ok')}</button></div></div>`
      : '',
    wahl =
      L.art === 'buch' && E.length
        ? `<p class="meta" id="trnur">${L.nur ? tn('tr.nurN', L.nur.an.length, {n: L.nur.an.length}) : t('tr.nurAlle')} · <button type="button" class="lnk" data-tauswahl>${t('tr.nurWaehlen')}</button>${neu ? `<br><span id="trneu">${tn('tr.nurNeu', neu, {n: neu})}</span>` : ''}</p>`
        : '';
  const sternOffen = offen.some(e => e.sterne > 0);
  return `${chips}<h2 class="tier-titel">${VICON[L.vorlage] || '🏅'} ${esc(L.name)}</h2>
  <p class="meta">${esc(t('tr.meta', {n: tn('tr.eintraege', E.length, {n: E.length}), a: t(('tr.art.' + L.art) as Schluessel)}))}${zeitText(L.filter) && !L.name.includes(zeitText(L.filter)) ? ' · ' + esc(zeitText(L.filter)) : ''}${E.length ? ' · ' + t('tr.bedienen') : ''}</p>
  ${hinweis}<div class="tier-raster" data-tl="${L.id}">${rows}</div>${wahl}${pick}
  <div class="acts"><button type="button" class="btn pri" data-tshare>${t('tr.teilen')}</button><button type="button" class="btn" data-tedit>${t('tr.bearbeiten')}</button>${sternOffen ? `<button type="button" class="btn" data-tstern>${t('tr.ausSternen')}</button>` : ''}</div>`;
}
function vorlagenHTML() {
  return `<div class="tier-vorlagen">${TIER_VORLAGEN.map(v => `<button type="button" class="btn tier-vorlage" data-tvl="${v.k}"><span aria-hidden="true">${VICON[v.k]}</span><b>${esc(vorlageName(v.k, {}))}</b><small>${t(('tr.vi.' + v.k) as Schluessel)}</small></button>`).join('')}</div>`;
}
/** „Gesamt“ anlegen: erst den Zeitraum wählen (Etappe 64) */
function zeitraumFenster() {
  const B = buecher().filter(b => b.status === 'done' && !b.reOf);
  openSheet2(`<h3>${t('tr.z.titel')}</h3><p class="meta">${t('tr.z.info')}</p>
  <div class="tier-vorlagen">${ZEIT_WAHL.map(w => {
    const z = zeitraumFuer(w, today()),
      n = B.filter(b => imZeitraum(z, b.done)).length;
    return `<button type="button" class="btn tier-zeit" data-tzeit="${w}"><b>${t(('tr.z.' + w) as Schluessel)}</b><small>${esc([zeitText(z), tn('allg.buch', n, {n})].filter(Boolean).join(' · '))}</small></button>`;
  }).join('')}</div>
  <h4 class="sh">${t('tr.z.eigen')}</h4>${vonBisHTML({})}
  <p class="meta hide" id="tr_zf" role="alert">${t('tr.z.fehlt')}</p>
  <div class="acts"><button type="button" class="btn pri" data-tzeit="eigen">${t('tr.z.anlegen')}</button></div>`);
}
const vonBisHTML = (z: TierZeitraum) =>
  `<div class="g2 tier-monate"><label class="f">${t('stat.von')}<input type="month" id="tr_von" value="${z.von || ''}"></label><label class="f">${t('stat.bis')}<input type="month" id="tr_bis" value="${z.bis || ''}"></label></div>`;
const vonBisLesen = () =>
  zeitraumAus({von: ($('#tr_von') as HTMLInputElement).value, bis: ($('#tr_bis') as HTMLInputElement).value});
/** Auswahl unter „Bearbeiten“: Vorauswahl, ältere Jahre mit Büchern, eigener Zeitraum */
function zeitOptionen(f: TierZeitraum, jahre: number[]) {
  const y = +today().slice(0, 4),
    w = f.jahr && f.jahr !== y && f.jahr !== y - 1 ? String(f.jahr) : wahlVon(zeitraumAus(f), today()),
    o = (v: string, x: string) => `<option value="${v}"${v === w ? ' selected' : ''}>${esc(x)}</option>`,
    alt = [...new Set([...jahre, ...(f.jahr ? [f.jahr] : [])])].filter(j => j !== y && j !== y - 1);
  return {
    w,
    html:
      ZEIT_WAHL.map(k => {
        const z = zeitText(zeitraumFuer(k, today()));
        return o(k, t(('tr.z.' + k) as Schluessel) + (z ? ` (${z})` : ''));
      }).join('') +
      alt
        .sort((a, b) => b - a)
        .map(j => o(String(j), String(j)))
        .join('') +
      o('eigen', t('tr.z.eigen'))
  };
}
/** feste Auswahl (Etappe 52): nur beendete Bücher, die zur Liste passen; begrenzt nur „noch einordnen“ */
function auswaehlen(L: TierListe) {
  const E = L.eintraege(buecher(), reiheVon),
    B = E.map(e => find(e.key)).filter((b): b is Book => !!b);
  buchAuswahl({
    titel: t('tr.nurTitel', {x: L.name}),
    info: t('tr.nurInfo'),
    buecher: B,
    felder: ['jahr', 'format', 'genre', 'liste', 'reihe', 'autor', 'ei'],
    vor: L.nur ? L.nur.an : E.map(e => e.key),
    fertig: ids => {
      L.waehlen(E, ids);
      persist();
      zeichnen();
    }
  });
}
/** neue Liste aus einer Vorlage anlegen und zeigen */
export function neueListe(k: string, zeit: TierZeitraum = zeitraumFuer('jahr', today())) {
  const L = TierListe.ausVorlage(k, vorlageName(k, zeit), zeit),
    v = TIER_VORLAGEN.find(x => x.k === k);
  if (v && v.sterne) L.ausSternen(L.eintraege(buecher(), reiheVon), true);
  S.tiers.push(L);
  V.tierId = L.id;
  V.tierSel = '';
  persist();
  return L;
}
/** Bearbeiten: Name, Auswahl, Reihen, Herausgenommene, Löschen */
function bearbeiten(L: TierListe) {
  const B = buecher().filter(b => b.status === 'done'),
    jahre = [...new Set(B.map(b => +(b.done || '').slice(0, 4)).filter(Boolean))].sort((a, b) => b - a),
    opts = (L0: string[], v = '') =>
      `<option value="">${t('tr.alle')}</option>` +
      [...new Set(L0.filter(Boolean))]
        .sort((a, b) => a.localeCompare(b))
        .slice(0, 300)
        .map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`)
        .join(''),
    f = L.filter,
    zeit = zeitOptionen(f, jahre),
    E = L.eintraege(buecher(), reiheVon),
    weg = L.minus;
  openSheet2(`<h3>${t('tr.bearbeiten')}</h3>
  <label class="f" for="tr_n">${t('tr.name')}</label><input type="text" id="tr_n" maxlength="60" value="${esc(L.name)}">
  <p class="meta">${esc(t('tr.artIst', {a: t(('tr.art.' + L.art) as Schluessel)}))}</p>
  <h4 class="sh">${t('tr.auswahl')}</h4>
  <div class="g2"><label class="f">${t('tr.z.t')}<select id="tr_z">${zeit.html}</select></label>
  <label class="f">${t('tr.medium')}<select id="tr_m"><option value="">${t('h.beides')}</option><option value="hoer"${f.medium === 'hoer' ? ' selected' : ''}>${t('h.hoeren')}</option><option value="lese"${f.medium === 'lese' ? ' selected' : ''}>${t('h.lesen')}</option></select></label></div>
  <div id="tr_zeig"${zeit.w === 'eigen' ? '' : ' class="hide"'}>${vonBisHTML(f)}</div>
  <div class="g2"><label class="f">${t('tr.reihe')}<select id="tr_r">${opts(B.map(reiheVon), f.reihe)}</select></label>
  <label class="f">${t('tr.genre')}<select id="tr_g">${opts(
    B.map(b => genreName(b.genre || '')),
    genreName(f.genre || '')
  )}</select></label></div>
  <div class="g2"><label class="f">${t('tr.autor')}<select id="tr_a">${opts(
    B.map(b => b.author || ''),
    f.autor
  )}</select></label>
  <label class="f">${t('tr.tag')}<select id="tr_t">${opts(
    B.flatMap(b => b.tags || []),
    f.tag
  )}</select></label></div>
  <p class="meta">${esc(tn('tr.eintraege', E.length, {n: E.length}))}</p>
  <h4 class="sh">${t('tr.reihen')}</h4>
  <div id="tr_rows">${L.reihen.map((r, i) => `<div class="tier-reihe"><span class="tier-punkt" style="background:${TIER_FARBEN[i]}" aria-hidden="true"></span><input type="text" data-trn="${i}" maxlength="24" value="${esc(r)}" aria-label="${esc(t('tr.reiheNr', {i: i + 1}))}">${L.reihen.length > TIER_MIN ? `<button type="button" class="ib2" data-trweg="${i}" aria-label="${esc(t('tr.reiheWeg', {x: r}))}">✕</button>` : ''}</div>`).join('')}</div>
  ${L.reihen.length < TIER_MAX ? `<div class="acts"><button type="button" class="btn sm" data-trdazu>${t('tr.reiheDazu')}</button></div>` : ''}
  ${weg.length ? `<h4 class="sh">${t('tr.herausgenommen')}</h4><div class="tier-weg">${weg.map(k => `<button type="button" class="chip" data-trrein="${esc(k)}">＋ ${esc(nameVon(L, k))}</button>`).join('')}</div>` : ''}
  <div class="acts"><button type="button" class="btn pri" id="tr_ok">${t('allg.speichern')}</button><button type="button" class="btn del" id="tr_del">${t('tr.loeschen')}</button></div>`);
}
function nameVon(L: TierListe, key: string) {
  if (L.art === 'buch') {
    const b = find(key);
    return b ? b.title : key;
  }
  const k = key.slice(2),
    b = buecher().find(x => L.schluessel(x, reiheVon).some(s => s.key === key));
  const s = b && L.schluessel(b, reiheVon).find(x => x.key === key);
  return s ? s.name : k;
}
function bearbeitenUebernehmen(L: TierListe) {
  const v = (id: string) => (($('#' + id) as HTMLInputElement | null)?.value || '').trim();
  L.name = v('tr_n').slice(0, 60) || L.name;
  const z = v('tr_z');
  L.filter = {
    ...(z === 'eigen' ? vonBisLesen() : +z ? {jahr: +z} : zeitraumFuer(z as ZeitWahl, today())),
    ...(v('tr_m') === 'hoer' || v('tr_m') === 'lese' ? {medium: v('tr_m') as 'hoer' | 'lese'} : {}),
    ...(v('tr_r') ? {reihe: v('tr_r')} : {}),
    ...(v('tr_g') ? {genre: v('tr_g')} : {}),
    ...(v('tr_a') ? {autor: v('tr_a')} : {}),
    ...(v('tr_t') ? {tag: v('tr_t')} : {})
  };
  for (const i of document.querySelectorAll('#tr_rows [data-trn]') as NodeListOf<HTMLInputElement>)
    L.umbenennen(+(i.dataset.trn as string), i.value);
  L.t = Date.now();
}

/** Bild zum Teilen: Kopf, Reihen mit Name über dem Cover (bzw. Kreis), Fußzeile */
export async function tierBild(L: TierListe) {
  await Karte.schrift();
  const E = L.eintraege(buecher(), reiheVon),
    {R} = L.verteilt(E),
    W = 1080,
    lab = 150,
    cw = 128,
    ch = L.art === 'buch' ? 180 : 128,
    gap = 22,
    nameH = 66,
    pro = Math.max(1, Math.floor((W - 144 - lab - 24 + gap) / (cw + gap))),
    zeilen = R.map(es => Math.max(1, Math.ceil(es.length / pro))),
    rowH = (z: number) => z * (nameH + ch + 20) + 24,
    H = 330 + zeilen.reduce((a, z) => a + rowH(z) + 18, 0) + 130;
  const K = new Karte(W, Math.min(H, 6000))
    .hintergrund()
    .kopf(`🏅 ${L.name}`, tn('tr.eintraege', E.length, {n: E.length}), {gross: 76, klein: 52});
  const {x} = K,
    bild = (src: string) =>
      new Promise<HTMLImageElement | null>(r => {
        const i = new Image();
        i.onload = () => r(i);
        i.onerror = () => r(null);
        i.src = src;
      });
  let y = 300;
  for (let i = 0; i < R.length; i++) {
    const h = rowH(zeilen[i]);
    x.fillStyle = 'rgba(255,255,255,.09)';
    x.beginPath();
    x.roundRect ? x.roundRect(72, y, W - 144, h, 22) : x.rect(72, y, W - 144, h);
    x.fill();
    x.save();
    x.beginPath();
    x.roundRect ? x.roundRect(72, y, lab, h, [22, 0, 0, 22]) : x.rect(72, y, lab, h);
    x.clip();
    x.fillStyle = TIER_FARBEN[i];
    x.fillRect(72, y, lab, h);
    x.restore();
    x.fillStyle = '#1b0b07';
    K.schrift(L.reihen[i].length <= 2 ? 64 : 26, 800);
    x.textAlign = 'center';
    K.zeilen(L.reihen[i], lab - 16, 3).forEach((z, j, A) =>
      x.fillText(z, 72 + lab / 2, y + h / 2 + (L.reihen[i].length <= 2 ? 22 : (j - (A.length - 1) / 2) * 30 + 9))
    );
    x.textAlign = 'left';
    const es = R[i];
    for (let j = 0; j < es.length; j++) {
      const e = es[j],
        cx = 72 + lab + 24 + (j % pro) * (cw + gap),
        cy = y + 16 + Math.floor(j / pro) * (nameH + ch + 20);
      x.fillStyle = '#fff';
      K.schrift(22, 700);
      x.textAlign = 'center';
      K.zeilen(e.name, cw + 10, 2).forEach((z, k) => x.fillText(z, cx + cw / 2, cy + 24 + k * 26));
      x.textAlign = 'left';
      const iy = cy + nameH;
      if (L.art === 'buch') {
        const d = covDaten(e.ids[0]),
          img = d ? await bild(d) : null;
        x.save();
        x.beginPath();
        x.roundRect ? x.roundRect(cx, iy, cw, ch, 10) : x.rect(cx, iy, cw, ch);
        x.clip();
        if (img) {
          /* Cover einpassen (Mitte) */
          const s = Math.max(cw / img.width, ch / img.height),
            w = img.width * s,
            hh = img.height * s;
          x.drawImage(img, cx + (cw - w) / 2, iy + (ch - hh) / 2, w, hh);
        } else {
          x.fillStyle = farbeVon(e.key);
          x.fillRect(cx, iy, cw, ch);
        }
        x.restore();
      } else {
        x.fillStyle = farbeVon(e.key);
        x.beginPath();
        x.arc(cx + cw / 2, iy + ch / 2, ch / 2, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = '#fff';
        K.schrift(44, 800);
        x.textAlign = 'center';
        x.fillText(kuerzel(e.name), cx + cw / 2, iy + ch / 2 + 16);
        x.textAlign = 'left';
      }
    }
    y += h + 18;
  }
  K.fuss(today().split('-').reverse().join('.'));
  return K.blob();
}
async function teilen(L: TierListe) {
  const f = new TeilenFenster('trsh');
  f.neuZeichnen = () => teilen(L);
  f.oeffnen(`<h3>🏅 ${esc(L.name)}</h3><div id="trimg" class="gimgs"><p><span class="spin"></span></p></div>
  <div class="acts"><button class="btn pri" data-trakt="teilen">${t('sh.teilen')}</button><button class="btn" data-trakt="speichern">${t('sh.speichern')}</button><button class="btn" data-close>${t('sh.schliessen')}</button></div>`);
  let b: Blob | null = null;
  try {
    b = await tierBild(L);
  } catch (e) {}
  f.setzeBilder([{blob: b, file: `buchzeit-tiers-${L.id}.png`}]);
  const el = $('#trimg');
  if (el)
    el.innerHTML = b
      ? `<img src="${f.url}" alt="${esc(L.name)}" class="cardimg">`
      : `<p class="meta">${t('sh.keinBild')}</p>`;
  for (const k of document.querySelectorAll('[data-trakt]'))
    (k as HTMLElement).onclick = () => f.aktion((k as HTMLElement).dataset.trakt as 'teilen', L.name);
}

/** Zeile im Buch-Fenster: „🏅 Gesamt S · Spannung A“ – nur für fertige Bücher und Buch-Listen */
export function buchTierZeile(id: string) {
  if (!S.hat('entdecken')) return '';
  const b = find(id);
  if (!b || b.status !== 'done') return '';
  const root = b.reOf || b.id,
    T = listen()
      .filter(L => L.art === 'buch' && L.eintraege(buecher(), reiheVon).some(e => e.key === root))
      .map(L => {
        const p = L.platz[root];
        return `<button type="button" class="lnk" data-tgo="${L.id}" data-tgk="${esc(root)}">${esc(L.name)} ${p === undefined ? '–' : esc(L.reihen[p])}</button>`;
      });
  return `<p class="tier-buch">🏅 ${T.length ? T.join(' · ') : `<button type="button" class="lnk" data-teinordnen="${esc(root)}">${t('tr.einordnen')}</button>`}</p>`;
}
/** Fenster „Einordnen“ (nach dem Abhaken): Buch in jeder passenden Liste einordnen, sonst „Gesamt“ anlegen */
export function einordnen(id: string) {
  const b = find(id);
  if (!b) return;
  const root = b.reOf || b.id,
    T = listen().filter(L => L.art === 'buch' && L.eintraege(buecher(), reiheVon).some(e => e.key === root));
  openSheet2(`<h3>🏅 ${esc(t('tr.einordnenX', {x: b.title}))}</h3>
  ${
    T.length
      ? T.map(
          L =>
            `<div class="tier-ein"><b>${esc(L.name)}</b><div class="tier-reihen">${L.reihen.map((r, i) => `<button type="button" data-tein="${L.id}" data-ti="${i}" data-tk="${esc(root)}" style="background:${TIER_FARBEN[i]}" aria-pressed="${L.platz[root] === i}">${esc(r)}</button>`).join('')}</div></div>`
        ).join('')
      : `<p class="meta">${t('tr.nochKeine')}</p><div class="acts"><button type="button" class="btn pri" data-tvl="gesamt" data-tvlbuch="${esc(root)}">${esc(vorlageName('gesamt'))}</button></div>`
  }
  <div class="acts"><button type="button" class="btn" data-close>${t('sh.schliessen')}</button></div>`);
}
/* .44: auf „Buch abgehakt“ hören */
EREIGNISSE.an(BuchAbgehaktEvent, e => {
  const b = find(e.bookId);
  if (b) nachAbhaken(e.bookId, t('m.abgehakt', {t: b.title}));
});
/** nach dem Abhaken: Meldung mit „Einordnen“ (nur mit der Gruppe Entdecken) */
export function nachAbhaken(id: string, msg: string) {
  if (!S.hat('entdecken')) return;
  toast(msg, true, {l: t('tr.einordnen'), f: () => einordnen(id)});
}

function zeichnen() {
  const v = $('#vstats');
  if (!v) return;
  const tl = v.querySelector('.tier-rahmen');
  if (tl) tl.innerHTML = tierHTML();
}
/* ---------- Ziehen (Maus: sofort, Finger: kurz halten) ---------- */
let zug: {
  key: string;
  el: HTMLElement;
  geist: HTMLElement | null;
  x0: number;
  y0: number;
  an: boolean;
  timer: ReturnType<typeof setTimeout> | null;
} | null = null;
function zugStart(el: HTMLElement, x: number, y: number) {
  const g = el.cloneNode(true) as HTMLElement;
  g.classList.add('tier-geist');
  g.style.left = x - 30 + 'px';
  g.style.top = y - 40 + 'px';
  document.body.appendChild(g);
  if (zug) {
    zug.geist = g;
    zug.an = true;
  }
  el.classList.add('tier-zieht');
}
function zugBewegen(x: number, y: number) {
  if (!zug || !zug.geist) return;
  zug.geist.style.left = x - 30 + 'px';
  zug.geist.style.top = y - 40 + 'px';
  for (const r of document.querySelectorAll('.tier-zeile.tier-ziel')) r.classList.remove('tier-ziel');
  const u = document.elementFromPoint(x, y),
    r = u && (u.closest('.tier-zeile') as HTMLElement | null);
  if (r) r.classList.add('tier-ziel');
}
function zugEnde(x: number, y: number) {
  if (!zug) return;
  const z = zug;
  zug = null;
  clearTimeout(z.timer);
  if (z.geist) z.geist.remove();
  z.el.classList.remove('tier-zieht');
  for (const r of document.querySelectorAll('.tier-zeile.tier-ziel')) r.classList.remove('tier-ziel');
  if (!z.an) return;
  const u = document.elementFromPoint(x, y),
    r = u && (u.closest('.tier-zeile') as HTMLElement | null),
    L = aktuelle();
  if (!r || !L) return;
  L.setzen(z.key, +(r.dataset.tr as string));
  V.tierSel = '';
  V.tierGezogen = Date.now();
  persist();
  zeichnen();
}

export function init() {
  document.addEventListener('click', async (e: MouseEvent) => {
    const x = e.target as HTMLElement;
    const L = aktuelle();
    const vl = x.closest('[data-tvl]') as HTMLElement | null;
    if (vl && vl.dataset.tvl === 'gesamt' && !vl.dataset.tvlbuch) return zeitraumFenster();
    const tz = x.closest('[data-tzeit]') as HTMLElement | null;
    if (tz) {
      const w = tz.dataset.tzeit as ZeitWahl,
        z = w === 'eigen' ? vonBisLesen() : zeitraumFuer(w, today());
      if (w === 'eigen' && !zeitText(z)) {
        $('#tr_zf').classList.remove('hide');
        $('#tr_von').focus();
        return;
      }
      const N = neueListe('gesamt', z);
      closeSheet2();
      zeigeTiers(N.id);
      return;
    }
    if (vl) {
      const N = neueListe(vl.dataset.tvl as string),
        bk = vl.dataset.tvlbuch;
      closeSheet2();
      if (bk) {
        V.tierSel = bk;
      }
      zeigeTiers(N.id);
      return;
    }
    if (x.closest('[data-tneu]')) {
      openSheet2(`<h3>${t('tr.neuTitel')}</h3><p class="meta">${t('tr.neuInfo')}</p>${vorlagenHTML()}`);
      return;
    }
    const tl = x.closest('[data-tlist]') as HTMLElement | null;
    if (tl) {
      V.tierId = tl.dataset.tlist;
      V.tierSel = '';
      zeichnen();
      return;
    }
    const go = x.closest('[data-tgo]') as HTMLElement | null;
    if (go) {
      V.tierSel = go.dataset.tgk;
      zeigeTiers(go.dataset.tgo as string);
      return;
    }
    const en = x.closest('[data-teinordnen]') as HTMLElement | null;
    if (en) {
      einordnen(en.dataset.teinordnen as string);
      return;
    }
    const ein = x.closest('[data-tein]') as HTMLElement | null;
    if (ein) {
      const T = S.tiers.find(y => y.id === ein.dataset.tein);
      if (T) {
        T.setzen(ein.dataset.tk as string, +(ein.dataset.ti as string));
        persist();
        for (const b of document.querySelectorAll(`[data-tein="${T.id}"]`))
          b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.ti === ein.dataset.ti));
        toast(t('tr.eingeordnet', {x: T.reihen[+(ein.dataset.ti as string)], l: T.name}));
      }
      return;
    }
    if (!L) return;
    const it = x.closest('.tier-raster [data-tk]') as HTMLElement | null;
    if (it) {
      if (V.tierGezogen && Date.now() - V.tierGezogen < 400) return;
      V.tierSel = V.tierSel === it.dataset.tk ? '' : it.dataset.tk;
      zeichnen();
      const p = document.querySelector('.tier-wahl button') as HTMLElement | null;
      if (p && V.tierSel) p.focus();
      return;
    }
    const st = x.closest('[data-tset]') as HTMLElement | null;
    if (st && V.tierSel) {
      const k = V.tierSel;
      L.setzen(k, +(st.dataset.tset as string));
      V.tierSel = '';
      persist();
      zeichnen();
      const b = document.querySelector(`.tier-raster [data-tk="${CSS.escape(k)}"]`) as HTMLElement | null;
      if (b) b.focus();
      return;
    }
    if (x.closest('[data-traus]') && V.tierSel) {
      L.herausnehmen(V.tierSel);
      V.tierSel = '';
      persist();
      zeichnen();
      return;
    }
    if (x.closest('[data-tselx]')) {
      V.tierSel = '';
      zeichnen();
      return;
    }
    if (x.closest('[data-tstern]')) {
      const n = L.ausSternen(L.eintraege(buecher(), reiheVon));
      persist();
      zeichnen();
      toast(tn('tr.vorgeschlagen', n, {n}));
      return;
    }
    if (x.closest('[data-tauswahl]')) return auswaehlen(L);
    if (x.closest('[data-tfwok]')) {
      delete L.fw;
      L.t = Date.now();
      persist();
      zeichnen();
      return;
    }
    if (x.closest('[data-tshare]')) return teilen(L);
    if (x.closest('[data-tedit]')) return bearbeiten(L);
    /* im Bearbeiten-Fenster */
    if (x.closest('[data-trdazu]')) {
      bearbeitenUebernehmen(L);
      L.reiheDazu(String.fromCharCode(65 + L.reihen.length - 1));
      persist();
      return bearbeiten(L);
    }
    const rw = x.closest('[data-trweg]') as HTMLElement | null;
    if (rw) {
      bearbeitenUebernehmen(L);
      L.reiheWeg(+(rw.dataset.trweg as string));
      persist();
      return bearbeiten(L);
    }
    const rr = x.closest('[data-trrein]') as HTMLElement | null;
    if (rr) {
      bearbeitenUebernehmen(L);
      L.dazunehmen(rr.dataset.trrein as string);
      persist();
      return bearbeiten(L);
    }
    if (x.id === 'tr_ok') {
      bearbeitenUebernehmen(L);
      persist();
      closeSheet2();
      zeichnen();
      return;
    }
    if (x.id === 'tr_del') {
      if (!(await ask(t('tr.loeschenFrage'), t('tr.loeschenText', {x: L.name}), t('tr.loeschen'), t('allg.abbrechen'))))
        return;
      L.weg = true;
      L.t = Date.now();
      V.tierId = '';
      V.tierSel = '';
      persist();
      closeSheet2();
      zeichnen();
    }
  });
  document.addEventListener('change', e => {
    const x = e.target as HTMLSelectElement;
    if (x.id === 'tr_z') $('#tr_zeig').classList.toggle('hide', x.value !== 'eigen');
  });
  /* Ziehen */
  document.addEventListener('pointerdown', (e: PointerEvent) => {
    const el = (e.target as HTMLElement).closest('.tier-raster [data-tk]') as HTMLElement | null;
    if (!el || e.button > 0) return;
    zug = {key: el.dataset.tk as string, el, geist: null, x0: e.clientX, y0: e.clientY, an: false, timer: null};
    if (e.pointerType === 'touch') zug.timer = setTimeout(() => zug && !zug.an && zugStart(el, zug.x0, zug.y0), 320);
  });
  document.addEventListener('pointermove', (e: PointerEvent) => {
    if (!zug) return;
    if (!zug.an) {
      if (e.pointerType === 'touch') {
        /* Finger bewegt, bevor das Halten erkannt wurde: scrollen statt ziehen */
        if (Math.hypot(e.clientX - zug.x0, e.clientY - zug.y0) > 10) {
          clearTimeout(zug.timer);
          zug = null;
        }
        return;
      }
      if (Math.hypot(e.clientX - zug.x0, e.clientY - zug.y0) < 8) return;
      zugStart(zug.el, e.clientX, e.clientY);
    }
    zugBewegen(e.clientX, e.clientY);
  });
  document.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (zug && zug.an) {
        e.preventDefault();
        const p = e.touches[0];
        if (p) zugBewegen(p.clientX, p.clientY);
      }
    },
    {passive: false}
  );
  document.addEventListener('touchend', (e: TouchEvent) => {
    if (!zug) return;
    const p = e.changedTouches[0];
    if (zug.an && p) {
      V.tierGezogen = Date.now();
      zugEnde(p.clientX, p.clientY);
    } else {
      clearTimeout(zug.timer);
      zug = null;
    }
  });
  document.addEventListener('pointerup', (e: PointerEvent) => {
    if (!zug || e.pointerType === 'touch') return;
    if (zug.an) V.tierGezogen = Date.now();
    zugEnde(e.clientX, e.clientY);
  });
}
/** zu Statistik → 🏅 Tiers springen (optional eine Liste) */
export let zeigeTiers = (id: string) => {
  V.tierId = id;
};
export const setzeZeigeTiers = (f: (id: string) => void) => (zeigeTiers = f);
