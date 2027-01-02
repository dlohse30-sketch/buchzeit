/* BuchZeit – quellen */
import {mLabel, mShort} from './grundlagen.js';
import {render} from './anschluss.js';
import {locale, t, tn} from './sprache.js';
import {$, S, SRC, audBuy, curK, kOf, persist, spoNeed} from './grundlagen.js';
import {int} from './modell.js';
import {preisAus, preisFeld} from './ausgaben.js';

/* ---------- Quellen: Audible & Spotify ---------- */
/* Audible-Abo pausiert: in diesen Monaten kommen keine neuen Guthaben */
export const credPaused = (k: number) => S.cpz.a >= 0 && k >= S.cpz.a && k <= (S.cpz.b >= 0 ? S.cpz.b : S.cpz.a);
export function credPlan(n: number) {
  const c = S.cred,
    cur = curK(),
    k0 = c.k >= 0 ? c.k : cur,
    out = [];
  let bal = c.n;
  for (let k = k0; k < cur + n; k++) {
    if (k > k0 && !credPaused(k)) bal += c.per;
    const need = S.books.filter(b => kOf(b) === k && audBuy(b)).length;
    bal -= need;
    if (k >= cur) out.push({k, need, bal, spo: spoNeed(k)});
  }
  return out;
}
export function monthBadges(k: number) {
  if (k < curK() || !S.hat('abos')) return ''; /* .34: Abo-Feinheiten nicht im einfachen Modus */
  let tx = '';
  const sp = spoNeed(k);
  if (sp)
    tx += !S.spoQ
      ? `<span class="mb warn">Spotify: ${t('qu.nichtGebucht')}</span>`
      : `<span class="mb${sp > S.spoQ * 60 ? ' warn' : ''}">Spotify ${Math.round(sp / 60)}/${S.spoQ} ${t('e.std')}${k === curK() && S.spoDay ? ` · ${t('qu.neuAm', {d: S.spoDay})}` : ''}</span>`;
  const need = S.books.filter(b => kOf(b) === k && audBuy(b)).length;
  if (need) {
    const r = credPlan(k - curK() + 1).find(x => x.k === k);
    tx += `<span class="mb${r && r.bal < 0 ? ' warn' : ''}">Audible: ${t('qu.kaufen', {n: need})}${r ? ` · ${t('qu.danach', {n: r.bal})}` : ''}</span>`;
  }
  return tx ? `<div class="mbs">${tx}</div>` : '';
}
export function credSum() {
  const rows = credPlan(12),
    neg = rows.find(r => r.bal < 0),
    last = rows[rows.length - 1],
    spo = rows.filter(r => r.spo > S.spoQ * 60).length;
  return {
    neg,
    last,
    spo,
    short: neg ? (neg.k === curK() ? t('qu.reichtNicht') : t('qu.reichtBis', {m: mShort(neg.k - 1)})) : t('qu.reicht12')
  };
}
export function credSumHTML() {
  const c = credSum(),
    L = [];
  if (c.neg) {
    const miss = -c.last.bal,
      mo = Math.max(1, c.last.k - c.neg.k + 1);
    L.push(
      t(c.neg.k === curK() ? 'qu.sumNicht' : 'qu.sumBis', {
        m: mLabel(c.neg.k - 1),
        l: mLabel(c.last.k),
        n: miss,
        x: (miss / mo).toLocaleString(locale(), {maximumFractionDigits: 1})
      })
    );
  } else L.push(t('qu.sum12'));
  if (c.spo) L.push(S.spoQ ? tn('qu.spo', c.spo, {n: c.spo, h: S.spoQ}) : t('qu.spoOhne'));
  return `<div class="box csum">${L.map(x => `<p>${x}</p>`).join('')}</div>`;
}
export const pzOpts = (sel: number, none: string, from?: number) => {
  const cur = curK(),
    lo = from >= 0 ? from : cur;
  return (
    `<option value="-1">${none}</option>` +
    Array.from({length: 24}, (_, i) => lo + i)
      .map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${mLabel(k)}</option>`)
      .join('')
  );
};
/** übliche Kontingente: 0 = nicht gebucht, 12 bzw. 15 Std. in Premium (je nach Land), mit Hörbücher+ je 15 mehr */
export const SPO_STUNDEN = [0, 12, 15, 27, 30];
const spoText = (v: number) =>
  v ? `${v} ${t('e.std')}${v >= 27 ? ` (${t('qu.mitPlus')})` : ' (Premium)'}` : t('qu.nichtGebucht');
export function srcSetHTML() {
  const rows = credPlan(12).filter(r => r.need || r.spo);
  return `<div class="g2"><div><label class="f" for="cq">${t('qu.cq')}</label><select id="cq" class="sel">${SPO_STUNDEN.map(
    v => `<option value="${v}"${v === S.spoQ ? ' selected' : ''}>${spoText(v)}</option>`
  )
    .concat(`<option value="frei"${SPO_STUNDEN.includes(S.spoQ) ? '' : ' selected'}>${t('qu.frei2')}</option>`)
    .join(
      ''
    )}</select><input type="number" id="cqf" class="sel${SPO_STUNDEN.includes(S.spoQ) ? ' hide' : ''}" min="0" max="200" inputmode="numeric" value="${S.spoQ}" aria-label="${t('qu.cq')}"></div>
  <div><label class="f" for="cday">${t('qu.cday')}</label><select id="cday" class="sel"><option value="0">${t('qu.ohneAngabe')}</option>${Array.from(
    {length: 31},
    (_, i) => i + 1
  )
    .map(d => `<option value="${d}"${d === S.spoDay ? ' selected' : ''}>${t('qu.tag', {d})}</option>`)
    .join('')}</select></div></div>
  <p class="meta">${t('qu.info')}${S.spoDay ? ' ' + t('qu.info2', {d: S.spoDay}) : ''}</p>
  <div class="g2"><div><label class="f" for="cdef">${t('qu.cdef')}</label><select id="cdef" class="sel">${SRC.map(([k, l]) => `<option value="${k}"${k === S.defSrc ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
  <div class="g2"><div><label class="f" for="cn">${t('qu.cn')}</label><input type="number" id="cn" class="sel" min="0" max="99" inputmode="numeric" value="${S.cred.n}"></div>
  <div><label class="f" for="cp">${t('qu.cp')}</label><input type="number" id="cp" class="sel" min="0" max="12" inputmode="numeric" value="${S.cred.per}"></div></div>${S.cred.tag ? `<p class="meta">${t('qu.audTag', {d: S.cred.tag})}</p>` : ''}
  <div class="g2"><div><label class="f" for="cpa">${t('qu.cpa')}</label><select id="cpa" class="sel">${pzOpts(S.cpz.a, '– ' + t('qu.keinePause') + ' –')}</select></div>
  <div><label class="f" for="cpb">${t('qu.cpb')}</label><select id="cpb" class="sel"${S.cpz.a < 0 ? ' disabled' : ''}>${pzOpts(S.cpz.b >= 0 ? S.cpz.b : S.cpz.a, '–', S.cpz.a)}</select></div></div>
  <div class="g2"><div><label class="f" for="kaud">${t('qu.kaud')} <small>(${t('qu.frei')})</small></label><input type="text" id="kaud" class="sel" inputmode="decimal" placeholder="${t('qu.kaudPh')}" value="${preisFeld(S.kosten.aud)}"></div>
  <div><label class="f" for="kspo">${t('qu.kspo')} <small>(${t('qu.frei')})</small></label><input type="text" id="kspo" class="sel" inputmode="decimal" placeholder="${t('qu.kspoPh')}" value="${preisFeld(S.kosten.spo)}"></div></div>
  ${S.books.some(b => b.medium === 'lese') ? `<div class="g2"><div><label class="f" for="kku">${t('qu.kku')} <small>(${t('qu.frei')})</small></label><input type="text" id="kku" class="sel" inputmode="decimal" placeholder="11,99" value="${preisFeld(S.kosten.ku || 0)}"></div></div>` : ''}
  <p class="meta">${t('qu.kostenInfo')}</p>
  <div class="acts"><button type="button" class="btn" data-buchungen>${t('bu.knopf')}</button></div>
  ${credSumHTML()}${rows.length ? `<details class="bcd"><summary><span class="bcn">${t('qu.monate')}</span><span class="meta">${rows.length}</span></summary><ul class="dl">${rows.map(r => `<li><span>${mLabel(r.k)}</span><small>${r.need ? `<span class="${r.bal < 0 ? 'w2' : ''}">${t('qu.kaufen', {n: r.need})} · ${t('sv.guthaben', {n: r.bal})}</span>` : ''}${r.need && r.spo ? ' · ' : ''}${r.spo ? `<span class="${r.spo > S.spoQ * 60 ? 'w2' : ''}">Spotify ${Math.round(r.spo / 60)}/${S.spoQ} ${t('e.std')}</span>` : ''}</small></li>`).join('')}</ul></details>` : `<p class="meta">${t('qu.nichts')}</p>`}`;
}

export function init() {
  $('#vset').addEventListener('change', (e: any) => {
    const id = e.target.id;
    if (!['cq', 'cqf', 'cdef', 'cn', 'cp', 'cday', 'cpa', 'cpb', 'kaud', 'kspo', 'kku'].includes(id)) return;
    if (id === 'kaud') S.kosten = {...S.kosten, aud: preisAus(e.target.value)};
    if (id === 'kspo') S.kosten = {...S.kosten, spo: preisAus(e.target.value)};
    if (id === 'kku') S.kosten = {...S.kosten, ku: preisAus(e.target.value)};
    if (id === 'cq' && e.target.value === 'frei') {
      /* eigene Zahl: Feld zeigen, gespeichert wird erst die Eingabe */
      $('#cqf').classList.remove('hide');
      $('#cqf').focus();
      return;
    }
    if (id === 'cq') S.spoQ = +e.target.value;
    if (id === 'cqf') S.spoQ = int(e.target.value, 0, 200, 0);
    if (id === 'cday') S.spoDay = int(e.target.value, 0, 31, 0);
    if (id === 'cpa') {
      const a = +e.target.value;
      S.cpz = a < 0 ? {a: -1, b: -1} : {a, b: Math.max(a, S.cpz.b)};
    }
    if (id === 'cpb') S.cpz = {a: S.cpz.a, b: +e.target.value < 0 ? S.cpz.a : Math.max(S.cpz.a, +e.target.value)};
    if (id === 'cdef') S.defSrc = e.target.value;
    if (id === 'cn') {
      S.cred.n = int(e.target.value, 0, 99, 0);
      S.cred.k = curK();
    }
    if (id === 'cp') S.cred.per = int(e.target.value, 0, 12, 1);
    persist();
    render();
  });
}
