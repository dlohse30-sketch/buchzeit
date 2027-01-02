/* BuchZeit – import */
import {toWish} from './grundlagen.js';
import {norm} from './grundlagen.js';
import {colKids} from './grundlagen.js';
import {IMPORT_ZIEL} from './ziel.js';
import {datum, t, tn} from './sprache.js';
import {Book, str} from './modell.js';
import {rem} from './grundlagen.js';

import {covCut, covOf, covPick, covSet} from './cover.js';
import {isOpenW} from './grundlagen.js';
import {V} from './zustand.js';
import {parseBooksText} from './text.js';
import {OCR_MAX} from './ocr.js';
import {ERKENNUNG} from './erkennung.js';
import {ImportVorschau} from './vorschau.js';
import {
  $,
  S,
  curK,
  endOrder,
  esc,
  find,
  findDup,
  AEHNLICH,
  dupText,
  hm,
  isEst,
  isOpen,
  kOf,
  mk,
  preferOpen,
  srcName,
  today
} from './grundlagen.js';
import {Fenster, closeSheet2, openSheet2, sheetOnly, toast} from './fenster.js';
import {change} from './speichern.js';
import {colApply, colByTitle, colIdOf, colNext, colOwned, colPos, colTot, colWhere} from './sammelband.js';
/* ---------- Import per Screenshot ---------- */

export async function runImport(files: string | any[]) {
  if (!files.length) return;
  const pics = [...files].slice(0, OCR_MAX);
  openSheet2(
    `<h3>${t('im.liest')}</h3><p><span class="spin"></span>${tn('im.liest', pics.length, {n: pics.length})}</p><div class="acts"><button class="btn" data-close id="impstop">${t('allg.abbrechen')}</button></div>`
  );
  const ctl = new AbortController();
  $('#impstop').onclick = () => ctl.abort();
  let items;
  try {
    items = await ERKENNUNG.buecher.lauf(pics, ctl.signal);
  } catch (e) {
    if (e && e.code === 'cancelled') {
      closeSheet2();
      return;
    }
    openSheet2(
      `<h3>${t('im.nicht')}</h3><p>${t('im.nichtText')}</p><div class="acts"><button class="btn" data-close>${t('sh.schliessen')}</button></div>`
    );
    return;
  }
  buildImport(items);
}
/** .46: das Fenster „Import-Vorschau“ – erkannte Zeilen (schon da · neu · geändert …) */
export class ImportFenster extends Fenster {
  rows: any[];
  /** @param rows Vorschau-Zeilen */
  constructor(rows: any[]) {
    super('imp');
    this.rows = rows;
  }
}
export function buildImport(items: any) {
  const rows: any[] = [],
    seen = new Set();
  /* Restzeit aus einer Player-Leiste ohne lesbaren Titel: fragen, zu welchem laufenden Buch sie gehört */
  for (const it of items)
    if (it && Number.isFinite(+it.playerRem) && !rows.some(r => r.kind === 'pr'))
      rows.push({
        kind: 'pr',
        rem: Math.max(0, Math.round(+it.playerRem)),
        d: [],
        title: t('im.prTitel')
      });
  /* Audible-Guthaben aus dem Screenshot */
  const cr = items && items.credits;
  if (cr && (cr.n != null || cr.next)) {
    const d: string[] = [],
      a = S.guthabenAenderung(cr),
      tag = a.tag;
    if (a.n != null) d.push(t('im.credJetzt', {n: a.n, a: S.cred.n}));
    if (tag) d.push(t('im.credNext', {d: datum(cr.next)}));
    if (d.length) rows.push({kind: 'cred', n: cr.n, tag, d, title: t('im.cred')});
  }
  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    const title = str(it.title).trim();
    if (!title) continue;
    {
      const cid = colIdOf(it.matchId) || (!it.matchId || !find(String(it.matchId)) ? colByTitle(title) : null);
      if (cid && colKids(cid).length) {
        if (seen.has('col:' + cid)) continue;
        seen.add('col:' + cid);
        const k = colKids(cid),
          f = k[0],
          R =
            Number.isFinite(+it.remainingMin) && it.remainingMin !== null
              ? Math.max(0, Math.round(+it.remainingMin))
              : null,
          d = [];
        let pos = null;
        if (it.finished === true && k.some(x => x.status !== 'done')) {
          pos = colTot(cid);
          d.push(t('im.alleAbhaken'));
        } else if (R !== null) {
          const p0 = Math.max(0, colTot(cid) - R);
          if (Math.abs(p0 - colPos(cid)) > 1) {
            pos = p0;
            const w = colWhere(cid, R);
            d.push(t('im.fortBuch', {i: w.b.ci, n: k.length, t: w.b.title}));
          }
        }
        const own = typeof it.owned === 'boolean' && it.owned && !k.some(x => x.owned);
        if (own) d.push(t('im.vorhanden'));
        rows.push({kind: d.length ? 'col' : 'same', cid, pos, own, d, title: f.ct + ' (' + t('im.sammelband') + ')'});
        continue;
      }
    }
    let b = it.matchId && find(String(it.matchId));
    if (!b) {
      const n = norm(title);
      b = S.books.find(x => norm(x.title) === n && isOpenW(x)) || S.books.find(x => norm(x.title) === n);
    }
    if (!b) b = findDup({title, author: str(it.author), series: str(it.series)});
    b = preferOpen(b);
    if (b && seen.has(b.id)) continue;
    if (b) seen.add(b.id);
    const L = Number.isFinite(+it.lengthMin) && +it.lengthMin > 0 ? Math.round(+it.lengthMin) : null;
    const R =
      Number.isFinite(+it.remainingMin) && it.remainingMin !== null ? Math.max(0, Math.round(+it.remainingMin)) : null;
    const fin = it.finished === true,
      own = typeof it.owned === 'boolean' ? it.owned : null;
    if (b) {
      const p: Record<string, any> = {},
        d = [];
      if (L && (isEst(b.note) || !b.umfang || Math.abs(b.umfang - L) > 3)) {
        p.umfang = L;
        d.push(`Länge ${hm(b.umfang)} → ${hm(L)}`);
        if (isEst(b.note)) p.note = '';
      }
      const tot = p.umfang ?? b.umfang;
      if (fin && b.status !== 'done') {
        p.status = 'done';
        p.stand = tot;
        p.done = today();
        p.upd = today();
        d.push(t('im.abhaken'));
      } else if (R !== null && b.status !== 'done') {
        const h = Math.max(0, tot - R);
        if (Math.abs(h - b.stand) > 1) {
          p.stand = h;
          p.upd = today();
          p.status = h >= tot ? 'done' : h > 0 ? 'run' : 'open';
          if (p.status === 'done') p.done = today();
          d.push(t('im.fortNoch', {x: hm(Math.min(R, tot))}));
        }
      }
      if (own !== null && own !== b.owned) {
        p.owned = own;
        d.push(t(own ? 'im.vorhanden' : 'im.nichtVorhanden'));
      }
      if (it.narrator && !b.narrator) {
        p.narrator = str(it.narrator);
        d.push(t('im.sprecher', {x: p.narrator}));
      }
      if (it.series && !b.series) {
        p.series = str(it.series);
        d.push(t('im.reihe', {x: p.series}));
      }
      {
        const a = it.app === 'spotify' ? 'spo' : it.app === 'audible' ? 'aud' : '';
        if (a && a !== b.src) {
          p.src = a;
          d.push(t('im.quelle', {x: srcName(a)}));
        }
      }
      if (it.cov && !covOf(b.id)) d.push(t('im.cover'));
      rows.push({
        kind: d.length ? 'upd' : 'same',
        b,
        p,
        d,
        title: b.title,
        cov: it.cov && !covOf(b.id) ? it.cov : null
      });
    } else {
      const n: any = {
        title,
        author: str(it.author),
        narrator: str(it.narrator),
        series: str(it.series),
        umfang: L || 0,
        owned: !!own,
        note: L ? '' : t('est.fehlt'),
        src: it.app === 'spotify' ? 'spo' : it.app === 'audible' ? 'aud' : S.defSrc
      };
      if (n.src === 'spo' && it.album) n.spoT = 'album';
      if (fin) {
        n.status = 'done';
        n.stand = n.umfang;
        n.done = today();
      } else if (R !== null && L) {
        n.stand = Math.max(0, L - R);
        n.status = n.stand > 0 ? 'run' : 'open';
        n.upd = today();
      }
      rows.push({
        kind: 'new',
        n,
        d: [
          [
            str(it.author),
            L ? hm(L) + ' ' + t('e.std') : t('im.laengeUnb'),
            fin ? t('stn.done') : own ? t('im.vorh') : ''
          ]
            .filter(Boolean)
            .join(' · ')
        ],
        title,
        cov: it.cov || null
      });
    }
  }
  /* Etappe 61: neue Bücher, die es ähnlich schon gibt (auch deutsch/englisch) – nur ein Hinweis */
  for (const r of rows)
    if (r.kind === 'new') {
      const a = AEHNLICH.finde(r.n, S.books);
      if (a) r.aehn = t('dup.aehnlich', {x: dupText(a.buch)});
    }
  sheetOnly('imp');
  V.imp = new ImportFenster(rows);
  const act = rows.filter(r => r.kind !== 'same'),
    same = ImportVorschau.ausZeilen(rows).schonDa; /* OOP 4: einheitliche Vorschau */
  if (!rows.length) {
    openSheet2(
      `<h3>${t('im.nichts')}</h3><p>${t('im.nichtsText')}</p><p class="meta">${t('im.nichtsTipp')}</p>${window.lastOcrText ? `<details class="bcd"><summary><span class="bcn">${t('im.text')}</span></summary><pre class="ocrt">${esc(window.lastOcrText.trim().slice(0, 3000))}</pre></details>` : ''}<div class="acts"><button class="btn" data-close>${t('sh.schliessen')}</button></div>`
    );
    return;
  }
  const li = rows
    .map((r, i) =>
      r.kind === 'pr'
        ? `<li class="prq"><input type="checkbox" checked data-i="${i}" class="hide" aria-hidden="true"><span><b><span class="k">${t('im.fragen')}</span>${t('im.prTitel')}</b><span class="meta">${t('im.prText', {x: hm(r.rem)})}</span><select class="sel" data-pr="${i}" aria-label="${t('im.prAl')}"><option value="">– ${t('im.keinem')} –</option>${prCands()
            .map(
              b =>
                `<option value="${esc(b.id)}">${esc(b.title)}${b.status === 'pause' ? ` (${t('stn.pause')})` : ''} · ${t('hs.noch', {x: hm(rem(b))})}</option>`
            )
            .join('')}</select></span></li>`
        : r.kind === 'same'
          ? ''
          : `<li><input type="checkbox" checked data-i="${i}" aria-label="${t('allg.uebernehmen')}"><span><b><span class="k${r.kind === 'new' ? ' n' : ''}">${t(r.kind === 'new' ? 'im.neu' : 'im.aendern')}</span>${esc(r.title)}</b><span class="meta">${r.d.map(esc).join(' · ')}</span>${r.aehn ? `<span class="meta aehn">⚠️ ${esc(r.aehn)}</span>` : ''}${r.kind === 'new' ? `<label class="colchk"><input type="checkbox" data-col="${i}"> ${t('im.aufteilen')}</label>` : ''}${r.cov ? covPick(i, r.cov) : ''}</span></li>`
    )
    .join('');
  const hasNew = rows.some(r => r.kind === 'new' && r.n.status !== 'done');
  openSheet2(`<h3>${t('im.vorschau')}</h3><p class="meta">${t('im.erkannt', {n: rows.filter(r => r.kind !== 'pr' && r.kind !== 'cred').length})}${same ? `, ${t('im.aktuell', {n: same})}` : ''}. ${t('im.pruefe')}</p>
  ${act.length ? `<ul class="chg">${li}</ul>` : `<p>${t('im.alles')}</p>`}
  ${hasNew ? `<label class="f" for="impwhere">${t('im.wohin')}</label><select id="impwhere" class="sel"><option value="end">${t('im.ende')}</option><option value="cur">${t('im.aktMonat')}</option><option value="wish"${IMPORT_ZIEL.nehmen() ? ' selected' : ''}>🔖 ${t('im.merk')}</option></select><p class="meta hide" id="impwn">${t('im.trotzdem')}</p>` : ''}
  <div class="acts">${act.length ? `<button class="btn pri" id="impgo">${t('allg.uebernehmen')}</button>` : ''}<button class="btn" data-close>${t(act.length ? 'allg.abbrechen' : 'sh.schliessen')}</button></div>`);
  if (act.length) $('#impgo').onclick = applyImport;
  if ($('#impwhere'))
    $('#impwhere').onchange = (e: any) =>
      $('#impwn').classList.toggle(
        'hide',
        e.target.value !== 'wish' || !rows.some(r => r.kind === 'new' && (r.n.status !== 'open' || r.n.stand))
      );
}
/* laufende Bücher (zuerst die zuletzt gehörten) als Auswahl für eine Restzeit ohne Titel */
export const prCands = () =>
  S.books
    .filter(b => (b.status === 'run' || b.status === 'pause') && !b.cid && b.umfang)
    .sort((a, b) => (b.upd || '').localeCompare(a.upd || '') || a.title.localeCompare(b.title, 'de'));
export function applyImport() {
  if (!V.imp) return;
  const on = new Set([...document.querySelectorAll('#sh2 [data-i]')].filter(x => x.checked).map(x => +x.dataset.i));
  const col = new Set(
      [...document.querySelectorAll('#sh2 [data-col]')].filter(x => x.checked).map(x => +x.dataset.col)
    ),
    colIds: string[] = [];
  const where = ($('#impwhere') || {}).value || 'end';
  const cur = curK();
  let n = 0;
  /* „Fertig“ im Screenshot sagt nicht, wann gehört wurde: nicht in den Hörkalender (auch nicht Längenkorrekturen gehörter Bücher) */
  V.nolog = new Set(
    V.imp.rows
      .filter(
        (r: any, i: number) =>
          on.has(i) && r.kind === 'upd' && (r.p.status === 'done' || (r.p.umfang != null && r.b.status === 'done'))
      )
      .map((r: any) => r.b.id)
  );
  change(() => {
    V.imp.rows.forEach((r: any, i: number) => {
      if (!on.has(i)) return;
      n++;
      if (r.kind === 'cred') {
        S.guthabenSetzen(r.n, r.tag, curK());
        return;
      }
      if (r.kind === 'pr') {
        const sel = document.querySelector(`#sh2 [data-pr="${i}"]`),
          b = sel && sel.value && find(sel.value);
        if (!b) {
          n--;
          return;
        }
        const st = Math.max(0, b.umfang - r.rem);
        if (st >= b.umfang) Book.prototype.fertigAm.call(b, today());
        else {
          b.stand = st;
          b.status = st > 0 ? 'run' : 'open';
        }
        b.upd = today();
        return;
      }
      if (r.kind === 'upd') Object.assign(r.b, r.p);
      else if (r.kind === 'col') {
        if (r.pos !== null) colApply(r.cid, r.pos, today());
        if (r.own) {
          const k = colKids(r.cid);
          k[0].owned = true;
          colOwned(k[0]);
        }
      } else if (r.kind === 'new') {
        let k = cur;
        if (r.n.status !== 'done' && where === 'end') {
          const ks = S.books.filter(b => isOpen(b)).map(b => kOf(b));
          k = ks.length ? Math.max(...ks, cur) : cur;
        }
        const y = Math.floor(k / 12),
          m = (k % 12) + 1,
          nb = mk({...r.n, year: y, month: m, order: endOrder(y, m)});
        S.books.push(nb);
        r.bid = nb.id;
        /* Merkliste nur für noch nicht begonnene Bücher */
        if (where === 'wish' && nb.status === 'open' && !nb.stand) toWish(nb);
        if (col.has(i)) colIds.push(nb.id);
      }
    });
  }, '');
  V.nolog = null;
  /* Cover speichern (ausgewählt und angehakt) */
  V.imp.rows.forEach((r: any, i: number) => {
    if (!on.has(i) || !r.cov) return;
    const c = document.querySelector(`#sh2 [data-cov="${i}"]`);
    if (!c || !c.checked) return;
    const id = r.kind === 'new' ? r.bid : r.b && r.b.id;
    if (id) covSet(id, covCut(r.cov.img, r.cov.r));
  });
  closeSheet2();
  toast(n ? tn('im.ueb', n, {n}) : t('im.nichtsUeb'), !!n);
  if (colIds.length) {
    V.colQueue = colIds;
    colNext();
  }
}
/* ---------- Text einfügen (z. B. aus Google Lens kopiert) ---------- */
export function openPaste() {
  openSheet2(
    `<h3>${t('im.einfuegen')}</h3><p class="meta">${t('im.einfInfo')}</p><textarea class="pastea" id="pastet" placeholder="${t('im.einfPh')}" aria-label="${t('im.einfAl')}"></textarea><div class="acts"><button class="btn pri" id="pastego">${t('im.auswerten')}</button><button class="btn" data-close>${t('allg.abbrechen')}</button></div>`
  );
}

export function init() {
  document.addEventListener('click', e => {
    if (e.target.id === 'pasteb') {
      openPaste();
      return;
    }
    if (e.target.id === 'pastego') {
      const tx = ($('#pastet') || {}).value || '';
      const items = parseBooksText(tx, S.books);
      if (!items.length) {
        toast(t('im.keinBuch'));
        return;
      }
      buildImport(items);
    }
  });
}
