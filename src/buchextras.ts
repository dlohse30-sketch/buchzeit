/* BuchZeit – buchextras (Etappe 22, .34): Ausgabe (ISBN, Plattform, Einband, Besonderheiten), eigene Tags
   und Lieblingszitate im Buch-Fenster. Säubern und Prüfen steckt im Datenmodell (modell: tagsAus, zitateAus,
   isbnOk, PLATTFORMEN …); hier wird nur gezeichnet und der Entwurf geändert. */
import type {Schluessel} from './lang/de.js';
import {t} from './sprache.js';
import {$, S, esc, today} from './grundlagen.js';
import {ABGLEICH} from './ablage.js';
import {BESONDERHEITEN, EINBAENDE, EINDRUECKE, PLATTFORMEN, isbnOk, tagsAus, zitateAus} from './modell.js';
import {eindrAus, freieEindruecke} from './eindruecke.js';
import type {Zitat} from './modell.js';
import {closeSheet2, openSheet2, toast} from './fenster.js';
import {codeAusFoto} from './scanner.js';
import {ERKENNUNG} from './erkennung.js';
import {Ausgabe} from './ausgabe.js';
import {BUCH} from './buchentwurf.js';

/** Entwurf, wie ihn das Buch-Fenster bearbeitet (Felder wie Book) */
export type Entwurf = {
  id?: string;
  title?: string;
  author?: string;
  medium?: string;
  fmt?: string;
  isbn?: string;
  plat?: string;
  einb?: string;
  bes?: string[];
  tags?: string[];
  eindr?: string[];
  zitate?: Zitat[];
};
const chip = (attr: string, k: string, an: boolean, text: string) =>
  `<button type="button" class="chip" ${attr}="${esc(k)}" aria-pressed="${an}">${esc(text)}</button>`;

/** eigene Listen (hardcover-ideen 1b) in eigener Reihenfolge – früher „alle verwendeten Tags“; Tags ohne
 * Verzeichnis-Eintrag (vor dem ersten Abgleich) hängen hinten an */
export function alleTags() {
  const L = S.listen()
      .aktive()
      .map(([, l]) => l.n),
    k = new Set(L.map(x => x.toLowerCase()));
  for (const b of S.books)
    for (const x of b.tags || [])
      if (!k.has(x.toLowerCase())) {
        k.add(x.toLowerCase());
        L.push(x);
      }
  return L;
}

/* ---------- Ausgabe ---------- */
export function ausgabeHTML(d: Entwurf) {
  const L = d.medium === 'lese',
    eb = d.fmt === 'ebook';
  return `<details class="bcd fextra" id="f_ausg"${d.isbn || d.plat || d.einb || (d.bes && d.bes.length) ? ' open' : ''}><summary><span class="bcn">${t('f.ausgabe')}</span></summary>
  <label class="f" for="f_isbn">${t('f.isbn')}</label><div class="row2"><input type="text" id="f_isbn" inputmode="numeric" autocomplete="off" value="${esc(d.isbn || '')}" aria-describedby="f_isbnw"><label class="btn filebtn">${t('f.isbnScan')}<input type="file" id="f_isbnf" accept="image/*" capture="environment" aria-label="${t('f.isbnScan')}"></label></div>
  <p class="meta w2${d.isbn && !isbnOk(d.isbn) && d.isbn.length >= 10 ? '' : ' hide'}" id="f_isbnw" role="alert">${t('f.isbnFalsch')}</p>
  ${
    L
      ? `<div id="f_platw"${eb ? '' : ' class="hide"'}><span class="lbl">${t('f.plattform')}</span><div class="chips wrap" id="f_plat">${PLATTFORMEN.map(k => chip('data-plat', k, d.plat === k, t(('pf.' + k) as Schluessel))).join('')}</div></div>
  <div id="f_druckw"${eb ? ' class="hide"' : ''}><span class="lbl">${t('f.einband')}</span><div class="chips wrap" id="f_einb">${EINBAENDE.map(k => chip('data-einb', k, d.einb === k, t(('eb.' + k) as Schluessel))).join('')}</div>
  <span class="lbl">${t('f.besonders')}</span><div class="chips wrap" id="f_bes">${BESONDERHEITEN.map(k => chip('data-bes', k, (d.bes || []).includes(k), t(('bs.' + k) as Schluessel))).join('')}</div></div>`
      : ''
  }</details>`;
}

/* ---------- Tags ---------- */
export function tagsHTML(d: Entwurf) {
  const mein = d.tags || [],
    vor = alleTags().filter(x => !mein.some(m => m.toLowerCase() === x.toLowerCase()));
  return `<span class="lbl">${t('tg.titel')}</span><div class="chips wrap" id="f_tags">${mein.map(x => `<button type="button" class="chip" data-tagweg="${esc(x)}" aria-pressed="true" aria-label="${esc(t('tg.weg', {t: x}))}">${esc(x)} ✕</button>`).join('')}${vor
    .slice(0, 12)
    .map(x => chip('data-tagneu', x, false, '＋ ' + x))
    .join(
      ''
    )}</div><div class="row2"><input type="text" id="f_tagi" maxlength="30" autocomplete="off" placeholder="${t('tg.ph')}" aria-label="${t('tg.neu')}"><button type="button" class="btn" id="f_tagok">${t('tg.add')}</button></div>`;
}

/* ---------- freie Eindrücke (hardcover-ideen 2b) ---------- */
/** freie Eindrücke des Buchs als Chips im Block der festen Eindrücke (Antippen nimmt sie heraus/wieder rein) */
export function eindrFreiChips(d: Entwurf) {
  return (d.eindr || [])
    .filter(x => !EINDRUECKE.includes(x))
    .map(x => chip('data-ei', x, true, x))
    .join('');
}
/** Vorschläge aus anderen Büchern und Feld für ein neues Wort */
export function eindrFreiFeld(d: Entwurf) {
  const mein = new Set((d.eindr || []).map(x => x.toLowerCase())),
    vor = freieEindruecke(S.books, EINDRUECKE)
      .filter(x => !mein.has(x.toLowerCase()))
      .slice(0, 8);
  return `${vor.length ? `<div class="chips wrap" id="f_eivor">${vor.map(x => chip('data-einew', x, false, '＋ ' + x)).join('')}</div>` : ''}<div class="row2"><input type="text" id="f_eii" maxlength="24" autocomplete="off" placeholder="${t('ei.ph')}" aria-label="${t('ei.neu')}"><button type="button" class="btn" id="f_eiok">${t('tg.add')}</button></div>`;
}
/** Text aus dem Feld übernehmen (mehrere mit Komma) */
export function eindrAusFeld(d: Entwurf) {
  const i = $('#f_eii') as HTMLInputElement | null;
  if (!i || !i.value.trim()) return;
  d.eindr = eindrAus([...(d.eindr || []), ...i.value.split(',')], EINDRUECKE);
  i.value = '';
}
/** freie Chips und Vorschläge neu zeichnen (feste Chips zeigt das Buch-Fenster selbst) */
export function eindrNeu(d: Entwurf) {
  const c = $('#f_eif'),
    w = $('#f_eiw');
  if (c) c.innerHTML = eindrFreiChips(d);
  if (w) w.innerHTML = eindrFreiFeld(d);
}
/** Enter oder Komma im Feld übernimmt das Wort */
export function init() {
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (!el || el.id !== 'f_eii' || (e.key !== 'Enter' && e.key !== ',')) return;
    e.preventDefault();
    const d = BUCH.entwurf as Entwurf | null;
    if (d) {
      eindrAusFeld(d);
      eindrNeu(d);
      ($('#f_eii') as HTMLInputElement | null)?.focus();
    }
  });
}

/* ---------- Lieblingszitate ---------- */
export function zitateHTML(d: Entwurf) {
  const Z = d.zitate || [];
  return `<span class="lbl">${t('zt.titel')}</span>${Z.length ? `<ul class="dl ztl">${Z.map((z, i) => `<li><q>${esc(z.t)}</q><small class="meta">${z.s ? esc(z.s) : ''}</small><span class="acts"><button type="button" class="lnk" data-ztkarte="${i}">${t('zt.karte')}</button><button type="button" class="lnk" data-ztweg="${i}">${t('zt.weg')}</button></span></li>`).join('')}</ul>` : ''}
  <button type="button" class="btn sm" id="f_ztneu">＋ ${t('zt.neu')}</button>`;
}
/** Fenster „Zitat hinzufügen“: abtippen oder per Foto (Texterkennung auf dem Gerät) */
export function zitatFenster(d: Entwurf, fertig: () => void) {
  openSheet2(`<h3>❝ ${t('zt.neu')}</h3>
  <label class="f" for="zt_t">${t('zt.text')}</label><textarea id="zt_t" maxlength="600" rows="5"></textarea>
  <div class="acts"><label class="btn filebtn">📷 ${t('zt.foto')}<input type="file" id="zt_f" accept="image/*" capture="environment" aria-label="${t('zt.foto')}"></label></div>
  <p class="meta" id="zt_info">${t('zt.fotoInfo')}</p>
  <label class="f" for="zt_s">${t('zt.stelle')}</label><input type="text" id="zt_s" maxlength="20" placeholder="${t('zt.stellePh')}">
  <div class="acts"><button type="button" class="btn pri" id="zt_ok">${t('jz.speichern')}</button><button type="button" class="btn" data-close>${t('allg.abbrechen')}</button></div>`);
  const ok = $('#zt_ok') as HTMLButtonElement;
  ok.onclick = () => {
    const tx = ($('#zt_t') as HTMLTextAreaElement).value.trim();
    if (!tx) {
      ($('#zt_t') as HTMLTextAreaElement).focus();
      return;
    }
    d.zitate = zitateAus([...(d.zitate || []), {t: tx, s: ($('#zt_s') as HTMLInputElement).value, d: today()}]);
    closeSheet2();
    fertig();
  };
  ($('#zt_f') as HTMLInputElement).onchange = async (e: Event) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    const info = $('#zt_info');
    if (info) info.innerHTML = `<span class="spin"></span> ${t('zt.liest')}`;
    try {
      const tx = await ERKENNUNG.buchseite.lauf([f]);
      const ta = $('#zt_t') as HTMLTextAreaElement;
      if (ta && tx.trim()) ta.value = zitatAusOcr(tx);
      if (info) info.textContent = tx.trim() ? t('zt.pruefen') : t('zt.nichts');
    } catch (err) {
      if (info) info.textContent = t('zt.nichts');
    }
  };
}
/** OCR-Text eines Buchfotos zu einem Zitat: Zeilen zusammenfügen, Trennstriche am Zeilenende auflösen */
export function zitatAusOcr(s: string) {
  return s
    .replace(/(\w)[-‐]\n(\w)/g, '$1$2')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 600);
}

/* ---------- Klicks im Buch-Fenster ---------- */
/** @returns true, wenn der Klick hier behandelt wurde @param neu Bereich neu zeichnen */
export function extrasKlick(tg: HTMLElement, d: Entwurf, neu: () => void): boolean {
  /* hardcover-ideen 2b: freie Eindrücke vorschlagen / eintragen */
  const en = tg.closest('[data-einew]') as HTMLElement | null;
  if (en) {
    d.eindr = eindrAus([...(d.eindr || []), en.dataset.einew], EINDRUECKE);
    eindrNeu(d);
    return true;
  }
  if (tg.closest('#f_eiok')) {
    eindrAusFeld(d);
    eindrNeu(d);
    return true;
  }
  const p = tg.closest('[data-plat]') as HTMLElement | null;
  if (p) {
    d.plat = d.plat === p.dataset.plat ? '' : p.dataset.plat;
    neu();
    return true;
  }
  const e = tg.closest('[data-einb]') as HTMLElement | null;
  if (e) {
    d.einb = d.einb === e.dataset.einb ? '' : e.dataset.einb;
    neu();
    return true;
  }
  const b = tg.closest('[data-bes]') as HTMLElement | null;
  if (b) {
    const s = new Set(d.bes || []),
      k = b.dataset.bes as string;
    if (s.has(k)) s.delete(k);
    else s.add(k);
    d.bes = BESONDERHEITEN.filter(x => s.has(x));
    neu();
    return true;
  }
  const tw = tg.closest('[data-tagweg]') as HTMLElement | null;
  if (tw) {
    d.tags = (d.tags || []).filter(x => x !== tw.dataset.tagweg);
    neu();
    return true;
  }
  const tn = tg.closest('[data-tagneu]') as HTMLElement | null;
  if (tn) {
    d.tags = tagsAus([...(d.tags || []), tn.dataset.tagneu]);
    neu();
    return true;
  }
  if (tg.closest('#f_tagok')) {
    tagAusFeld(d);
    neu();
    return true;
  }
  const zw = tg.closest('[data-ztweg]') as HTMLElement | null;
  if (zw) {
    d.zitate = (d.zitate || []).filter((_, i) => i !== +(zw.dataset.ztweg as string));
    neu();
    return true;
  }
  return false;
}
/** Text aus dem Tag-Feld übernehmen (mehrere mit Komma) */
export function tagAusFeld(d: Entwurf) {
  const i = $('#f_tagi') as HTMLInputElement | null;
  if (!i || !i.value.trim()) return;
  d.tags = tagsAus([...(d.tags || []), ...i.value.split(',')]);
  i.value = '';
}
/** ISBN aus dem Feld lesen; false, wenn sie nicht stimmt @param d */
export function isbnAusFeld(d: Entwurf) {
  const i = $('#f_isbn') as HTMLInputElement | null;
  if (!i) return true;
  const x = i.value.replace(/[\s-]/g, '').toUpperCase();
  if (x && !isbnOk(x)) {
    const w = $('#f_isbnw');
    if (w) w.classList.remove('hide');
    const det = $('#f_ausg') as HTMLDetailsElement | null;
    if (det) det.open = true;
    const gr = i.closest('.fmore') as HTMLDetailsElement | null;
    if (gr) gr.open = true;
    i.focus();
    toast(t('f.isbnFalsch'));
    return false;
  }
  d.isbn = x || undefined;
  return true;
}
/** ISBN per Foto des Strichcodes */
export async function isbnFoto(f: File) {
  const c = await codeAusFoto(f);
  const i = $('#f_isbn') as HTMLInputElement | null;
  if (c && c.art === 'isbn' && i) {
    i.value = c.code;
    const w = $('#f_isbnw');
    if (w) w.classList.add('hide');
  } else toast(t('sc.keinCode'));
}
/** Felder passend zum Format aufräumen: Plattform nur bei E-Books, Einband/Besonderheiten nur gedruckt */
export function extrasAufraeumen(d: Entwurf) {
  Ausgabe.von(d).anwenden(d); /* OOP 5: die Regel steht in der Ausgabe */
  /* Etappe 51: ein eingetipptes, noch nicht hinzugefügtes Wort geht beim Speichern nicht verloren */
  eindrAusFeld(d);
  eindrNeu(d);
  if (d.tags && !d.tags.length) delete d.tags;
  /* hardcover-ideen 1b: neue Listennamen anlegen, gelöschte bewusst zurückholen (sonst entfernt der Abgleich sie) */
  for (const x of d.tags || []) if (S.listen().anlegenFallsNeu(x)) ABGLEICH.offen = true;
  if (d.zitate && !d.zitate.length) delete d.zitate;
}
