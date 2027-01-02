/* BuchZeit – buchfenster: das Fenster „Buch“: öffnen, speichern, Medium wechseln, Klicks (Etappe 54) */
import {kaufFenster} from './buchungsfenster.js';
import {placeNear} from './planhelfer.js';
import {toWish} from './grundlagen.js';
import {anschliessen} from './anschluss.js';

import {preisAus} from './ausgaben.js';
import {BUCH} from './buchentwurf.js';
import {extrasAufraeumen, extrasKlick, isbnAusFeld, isbnFoto, tagAusFeld, zitatFenster} from './buchextras.js';
import {
  extrasNeu,
  fillMonths,
  paint,
  readHM,
  sheetZeichnen,
  sptOf,
  syncProg,
  wishUI,
  gruppeMerken
} from './buchformular.js';
import {covCut, covFromFile, covSet, covSliders} from './cover.js';
import {openAgain} from './erfolge.js';
import {ask, toast} from './fenster.js';
import {BandErkennung} from './naechsterband.js';
import {$, AEHNLICH, S, esc, dupText, serKey, endOrder, find, findDup, mk, srcListe, today} from './grundlagen.js';
import {icsSpeichern} from './kalender.js';
import {wishPlanSheet} from './merkliste.js';
import {Book, EINDRUECKE, WM, WY, isbnOk} from './modell.js';
import {moveStep} from './planliste.js';
import {colJoin, colOwned, openSplit} from './sammelband.js';
import {change} from './speichern.js';
import {t} from './sprache.js';
import {giftedSheet, tellShare} from './wunsch.js';
import {zitatKarteTeilen} from './zitatkarte.js';
import {V} from './zustand.js';
export function openSheet(id: string, preset?: any) {
  const b = id ? find(id) : null;
  BUCH.beginnen(b, preset);
  if (!b && !(preset && preset.medium) && S.defMed === 'lese') BUCH.entwurf.medium = 'lese';
  if (BUCH.entwurf.medium === 'lese' && !b && !(preset && preset.src)) BUCH.entwurf.src = '';
  sheetZeichnen(b);
  $('#ov').classList.remove('hide');
  document.body.style.overflow = 'hidden';
  /* Titel fokussieren – aber nicht, wenn inzwischen schon ein anderes Feld gewählt ist (sonst landet Getipptes im Titel) */
  if (!b)
    setTimeout(() => {
      const a = document.activeElement as HTMLElement | null,
        sh = $('#shc');
      if (!a || a === document.body || !sh || !sh.contains(a)) ($('#f_t') as HTMLElement | null)?.focus();
    }, 60);
}
export function closeSheet() {
  $('#ov').classList.add('hide');
  document.body.style.overflow = '';
  BUCH.verwerfen();
}
/* Eingaben ins Bearbeiten-Fenster übernehmen (ohne zu prüfen) – beim Speichern und beim Umschalten Hören/Lesen */
export function formNachEntwurf() {
  const d = BUCH.entwurf,
    L = d.medium === 'lese';
  d.title = $('#f_t').value.trim();
  d.author = $('#f_a').value.trim();
  if (L) d.uebers = $('#f_n').value.trim();
  else d.narrator = $('#f_n').value.trim();
  if (L) {
    d.fmt = $('#f_eb').checked ? 'ebook' : '';
    d.pct = d.fmt === 'ebook' && $('#f_pc').checked;
    d.rueck = (d.src === 'bib' || d.src === 'leih') && $('#f_rk') ? $('#f_rk').value : '';
  }
}
/* Hören ↔ Lesen: Länge und Stand passen nicht zueinander (Minuten/Seiten) und werden geleert */
export function mediumWechseln(m: 'hoer' | 'lese') {
  const d = BUCH.entwurf;
  if (!d || d.medium === m) return;
  formNachEntwurf();
  d.series = $('#f_s') ? $('#f_s').value.trim() : d.series;
  d.genre = $('#f_g') ? $('#f_g').value.trim().slice(0, 60) : d.genre;
  d.medium = m;
  d.umfang = 0;
  d.stand = 0;
  if (!srcListe(d).some(x => x[0] === d.src)) d.src = '';
  if (m === 'lese') {
    d.fmt = d.fmt || '';
    d.pct = !!d.pct;
    d.uebers = d.uebers || '';
  }
  sheetZeichnen(find(d.id) || null);
}
export async function saveSheet() {
  const d = BUCH.entwurf;
  d.title = $('#f_t').value.trim();
  if (!d.title) {
    $('#f_t').setAttribute('aria-invalid', 'true');
    $('#f_t').focus();
    return;
  }
  formNachEntwurf();
  tagAusFeld(d);
  if (!isbnAusFeld(d)) return;
  extrasAufraeumen(d);
  d.series = $('#f_s').value.trim();
  d.rel = $('#f_rel') && /^\d{4}-\d\d-\d\d$/.test($('#f_rel').value) ? $('#f_rel').value : '';
  if ($('#f_pr')) d.preis = preisAus($('#f_pr').value);
  d.genre = $('#f_g').value.trim().slice(0, 60);
  syncProg();
  d.year = +$('#f_y').value;
  d.month = d.year === WY ? WM : +$('#f_m').value;
  if (d.year === WY && d.status !== 'open') {
    /* begonnene oder fertige Bücher gehören in einen Monat */
    toast(t('m.merkNurOffen'));
    return;
  }
  if (d.src === 'spo') {
    const t = sptOf(d);
    d.owned = t === 'own';
    d.spoT = t === 'album' ? 'album' : '';
  } else d.owned = $('#f_o').checked;
  d.gift = !d.owned && $('#f_gift').checked;
  d.thought = $('#f_th').value.trim();
  if (V.fcovD != null) covSet(d.id, V.fcovD);
  d.lang = $('#f_en').checked ? 'en' : '';
  d.pinned = $('#f_pin').checked;
  d.note = $('#f_x').value.trim();
  d.done = d.status === 'done' || d.status === 'dnf' ? $('#f_d').value : '';
  if (d.status === 'done') d.stand = d.umfang;
  if (!find(d.id) || find(d.id).stand !== d.stand) d.upd = today();
  const ex = find(d.id),
    c = {...d} as Book,
    ii = BUCH.einfuegen;
  if (!ex) {
    /* Etappe 61: auch die deutsche bzw. englische Ausgabe */
    const aehn = findDup(c) ? null : AEHNLICH.finde(c, S.books),
      dup = findDup(c) || aehn?.buch,
      was = dup ? (aehn ? t('dup.aehnlich', {x: dupText(dup)}) : dupText(dup)) : '';
    if (dup && !(await ask(t('m.doppelt'), `${was}. ${t('m.doppeltText')}`, t('m.doppeltOk')))) return;
  }
  change(
    () => {
      if (ex) {
        const moved = ex.year !== c.year || ex.month !== c.month,
          ow = ex.owned !== c.owned;
        Object.assign(ex, c);
        if (moved) ex.order = endOrder(c.year, c.month, ex.id);
        if (ow) colOwned(ex);
      } else {
        const r = ii && find(ii.ref);
        if (r && r.year === c.year && r.month === c.month) placeNear(c, r, ii.after);
        else c.order = endOrder(c.year, c.month);
        S.books.push(mk(c));
      }
    },
    ex ? t('m.gespeichert') : t('m.hinzu', {t: c.title})
  );
  closeSheet();
}
/** Etappe 61: unter dem Titel eines neuen Buchs – gibt es das schon ähnlich, gehört es zu einer Reihe? Nur Hinweise */
function aehnlichZeigen() {
  const w = $('#f_aehn') as HTMLElement | null;
  if (!w) return;
  const title = $('#f_t').value.trim(),
    author = $('#f_a').value.trim(),
    reihe = $('#f_s') as HTMLInputElement | null,
    c = {title, author, series: reihe ? reihe.value.trim() : ''},
    a = title && author ? AEHNLICH.finde(c, S.books) : null,
    r = title && author && reihe && !c.series ? AEHNLICH.reiheAus(title, author, S.books, BandErkennung.nummer) : '';
  w.innerHTML =
    (a ? `<p class="meta aehn">⚠️ ${esc(t('dup.aehnlich', {x: dupText(a.buch)}))}</p>` : '') +
    (r
      ? `<p class="meta aehn">📚 ${esc(t('dup.reihe', {r: serKey({series: r}), n: r.replace(/^.* /, '')}))} <button type="button" class="lnk" data-reihe="${esc(r)}">${t('allg.uebernehmen')}</button></p>`
      : '');
}
export function init() {
  /* offene Gruppen merken (toggle steigt nicht auf, deshalb in der Fangphase) */
  $('#shc').addEventListener(
    'toggle',
    (e: Event) => {
      const g = e.target as HTMLDetailsElement;
      if (g.dataset && g.dataset.fg) gruppeMerken(g.dataset.fg, g.open);
    },
    true
  );
  $('#shc').addEventListener('click', (e: any) => {
    if (BUCH.entwurf && extrasKlick(e.target, BUCH.entwurf, extrasNeu)) return;
    const rb = e.target.closest('[data-reihe]');
    if (rb) {
      $('#f_s').value = rb.dataset.reihe;
      aehnlichZeigen();
      $('#f_s').dispatchEvent(new Event('change', {bubbles: true}));
      return;
    }
    if (e.target.closest('#f_ztneu')) return zitatFenster(BUCH.entwurf, extrasNeu);
    const zk = e.target.closest('[data-ztkarte]');
    if (zk) return zitatKarteTeilen(BUCH.entwurf, +zk.dataset.ztkarte);
    if (e.target.id === 'f_ics') {
      const dt = $('#f_rk') && $('#f_rk').value,
        ti = $('#f_t').value.trim() || t('allg.buch');
      if (!dt) {
        toast(t('m.rueckErst'));
        $('#f_rk') && $('#f_rk').focus();
        return;
      }
      icsSpeichern(`rueckgabe-${ti}`, {
        titel: `📚 ${t('m.rueckTitel', {t: ti})}`,
        datum: dt,
        text: t('m.rueckText', {t: ti, q: t(BUCH.entwurf.src === 'bib' ? 'src.bib' : 'src.leih')}),
        vorher: 2,
        uid: 'bz-rueck-' + BUCH.entwurf.id
      });
      return;
    }
    const md = e.target.closest('[data-med]');
    if (md) {
      mediumWechseln(md.dataset.med === 'lese' ? 'lese' : 'hoer');
      return;
    }
    const sr = e.target.closest('[data-src]');
    if (sr) {
      BUCH.entwurf.src = BUCH.entwurf.src === sr.dataset.src ? '' : sr.dataset.src;
      for (const c of document.querySelectorAll('#f_src [data-src]'))
        c.setAttribute('aria-pressed', String(c.dataset.src === BUCH.entwurf.src));
      $('#f_spw').classList.toggle('hide', BUCH.entwurf.src !== 'spo');
      $('#f_ow').classList.toggle('hide', BUCH.entwurf.src === 'spo' || BUCH.entwurf.medium === 'lese');
      /* Lesen: „gekauft“ heißt vorhanden; Bücherei/geliehen: Rückgabedatum */
      if (BUCH.entwurf.medium === 'lese') {
        BUCH.entwurf.owned = BUCH.entwurf.src === 'kauf';
        if ($('#f_rw'))
          $('#f_rw').classList.toggle('hide', !(BUCH.entwurf.src === 'bib' || BUCH.entwurf.src === 'leih'));
      }
      return;
    }
    if (e.target.id === 'f_covdel') {
      V.fcovD = '';
      $('[data-covimg="f"]').outerHTML =
        `<span class="cv cvl cvn" aria-hidden="true" data-covimg="f">${BUCH.entwurf.medium === 'lese' ? '📖' : '🎧'}</span>`;
      e.target.remove();
      return;
    }
    const spt = e.target.closest('[data-spt]');
    if (spt) {
      BUCH.entwurf.owned = spt.dataset.spt === 'own';
      BUCH.entwurf.spoT = spt.dataset.spt === 'album' ? 'album' : '';
      $('#f_o').checked = BUCH.entwurf.owned;
      $('#f_gw').classList.toggle('hide', BUCH.entwurf.owned);
      for (const c of document.querySelectorAll('#f_spt [data-spt]'))
        c.setAttribute('aria-pressed', String(c.dataset.spt === sptOf(BUCH.entwurf)));
      return;
    }
    const st = e.target.closest('[data-st]');
    if (st) {
      BUCH.entwurf.status = st.dataset.st;
      if (BUCH.entwurf.status === 'done') {
        BUCH.entwurf.stand = readHM('#f_dh', '#f_dm');
        if (!$('#f_d').value) $('#f_d').value = today();
      }
      syncProg();
      return;
    }
    const r = e.target.closest('#f_r button');
    if (r) {
      const i = [...r.parentNode.children].indexOf(r) + 1;
      /* Etappe 22: tippen = ganzer Stern, nochmal = halber, nochmal = keiner */
      BUCH.entwurf.rating = BUCH.entwurf.rating === i ? i - 0.5 : BUCH.entwurf.rating === i - 0.5 ? 0 : i;
      paint();
      return;
    }
    const ei = e.target.closest('#f_ei [data-ei]');
    if (ei) {
      const k = ei.dataset.ei,
        a = new Set(BUCH.entwurf.eindr || []);
      if (a.has(k)) a.delete(k);
      else a.add(k);
      BUCH.entwurf.eindr = [...EINDRUECKE.filter(x => a.has(x)), ...[...a].filter(x => !EINDRUECKE.includes(x))];
      paint();
      return;
    }
    if (e.target.id === 'f_save') return saveSheet();
    if (e.target.id === 'f_cancel' || e.target.id === 'f_close') return closeSheet();
    const a = e.target.closest('[data-a]');
    if (!a) return;
    const b = find(BUCH.entwurf.id);
    if (!b) return;
    const act = a.dataset.a;
    closeSheet();
    if (act === 'before' || act === 'after')
      openSheet(null, {year: b.year, month: b.month, ref: b.id, after: act === 'after'});
    else if (act === 'up') moveStep(b, -1);
    else if (act === 'down') moveStep(b, 1);
    else if (act === 'again') openAgain(b);
    else if (act === 'del')
      change(
        () => {
          S.entfernen(x => x.id === b.id);
        },
        t('m.geloescht', {t: b.title})
      );
    else if (act === 'split') openSplit(b);
    else if (act === 'wish') change(() => toWish(b), t('m.aufMerk', {t: b.title}));
    else if (act === 'plan') wishPlanSheet(b);
    else if (act === 'gifted') giftedSheet(b);
    else if (act === 'kauf') kaufFenster(b);
    else if (act === 'thank')
      change(
        () => (b.thankAt = b.thankAt ? '' : today()),
        b.thankAt ? t('m.dankeZur', {t: b.title}) : `💝 ${t('m.dankeOk', {t: b.title})}`
      );
    else if (act === 'tell')
      change(
        () => (b.toldAt = b.toldAt ? '' : today()),
        b.toldAt ? t('m.erzZur', {t: b.title}) : `💬 ${t('m.erzOk', {t: b.title})}`
      );
    else if (act === 'tellw') tellShare(b.giftFrom, b.id);
    else if (act === 'join') colJoin(b);
  });
  $('#shc').addEventListener('input', (e: any) => {
    const id = e.target.id;
    if (id === 'f_isbn') {
      const x = e.target.value.replace(/[\s-]/g, '');
      const w = $('#f_isbnw');
      if (w) w.classList.toggle('hide', !(x.length >= 10 && !isbnOk(x)));
    }
    if (id === 'f_t') e.target.removeAttribute('aria-invalid');
    if (id === 'f_t' || id === 'f_a' || id === 'f_s') aehnlichZeigen();
    if (id === 'f_dh' || id === 'f_dm' || id === 'f_dp') syncProg('d');
    if (id === 'f_sp') syncProg('h');
    if (id === 'f_rp') syncProg('r');
    if (id === 'f_hh' || id === 'f_hm') syncProg('h');
    if (id === 'f_rh' || id === 'f_rm') syncProg('r');
    if (id === 'f_p') syncProg('p');
  });
  $('#shc').addEventListener('keydown', (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).id === 'f_tagi' && (e.key === 'Enter' || e.key === ',')) {
      e.preventDefault();
      tagAusFeld(BUCH.entwurf);
      extrasNeu();
      ($('#f_tagi') as HTMLInputElement | null)?.focus();
    }
  });
  $('#shc').addEventListener('change', (e: any) => {
    if (e.target.id === 'f_isbnf' && e.target.files && e.target.files[0]) {
      isbnFoto(e.target.files[0]);
      e.target.value = '';
      return;
    }
    if (e.target.id === 'f_eb') {
      if (BUCH.entwurf) BUCH.entwurf.fmt = e.target.checked ? 'ebook' : '';
      $('#f_platw')?.classList.toggle('hide', !e.target.checked);
      $('#f_druckw')?.classList.toggle('hide', e.target.checked);
      $('#f_pcw').classList.toggle('hide', !e.target.checked);
      if (!e.target.checked && $('#f_pc').checked) {
        $('#f_pc').checked = false;
        BUCH.entwurf.pct = false;
        syncProg();
      }
    }
    if (e.target.id === 'f_pc') {
      BUCH.entwurf.pct = e.target.checked;
      const l = $('#f_sp').parentNode.previousElementSibling;
      if (l) l.textContent = t(BUCH.entwurf.pct ? 'f.gelProz' : 'f.gelSeite');
      $('#f_sp').setAttribute('aria-label', t(BUCH.entwurf.pct ? 'f.gelProzAl' : 'f.gelSeite'));
      syncProg();
    }
    if (e.target.id === 'f_q') fillMonths(+e.target.value, 0);
    if (e.target.id === 'f_y') wishUI();
    if (e.target.id === 'f_covf' && e.target.files[0]) {
      const f = e.target.files[0];
      e.target.value = '';
      covFromFile(f).then(c => {
        V.fcov = c;
        V.fcovD = covCut(c.img, c.r);
        $('[data-covimg="f"]').outerHTML = `<img src="${V.fcovD}" alt="Cover" class="cv cvl" data-covimg="f">`;
        $('[data-covsl="f"]').innerHTML = covSliders(c, 'f');
        $('#f_covadj').classList.remove('hide');
        if (!c.auto) {
          $('[data-covsl="f"]').classList.remove('hide');
          toast(t('m.covUnsicher'));
        }
      });
    }
    if (e.target.id === 'f_o') $('#f_gw').classList.toggle('hide', e.target.checked);
  });
  $('#ov').addEventListener('click', (e: any) => {
    if (e.target.id === 'ov') closeSheet();
  });
}
anschliessen({openSheet});
