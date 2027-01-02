/* BuchZeit – statistikansicht (.45): der Reiter Statistik (früher in ansichten.ts) */
import {TEMPO_TAGE, MIN_MENGE, berechneTempo, terminAus} from './tempofenster.js';
import {exportKnopf} from './exportfenster.js';
import {dayNum, mLabel, mShort, today, ymStr} from './grundlagen.js';
import {GERAET} from './ablage.js';
import {locale, t, tn} from './sprache.js';
import type {Schluessel} from './lang/de.js';
import type {Buchartig} from './typen.js';
import {Book, sterne} from './modell.js';
import {hlHTML, tempoHTML, wdHTML} from './verlauf.js';
import {hrs, DEMO, isWish} from './grundlagen.js';
import {STAT_Z} from './zustand.js';
import {Ansicht} from './ansicht.js';
import {anteil} from './heroheader.js';
import type {HeroHeaderDaten} from './heroheader.js';
import {MonatKey} from './werte.js';
import {
  $,
  persist,
  MN,
  MS,
  S,
  SRC,
  T,
  esc,
  fdate,
  fmt,
  heardOf,
  hm,
  kOf,
  planOf,
  spT,
  srcName,
  sum,
  ymi
} from './grundlagen.js';
import {achHTML} from './erfolge.js';
import {dayMap, dnDate, genreBars, heatHTML, keyBars} from './auswertung.js';
import {narHTML} from './reihen.js';
import {Statistik} from './statistik.js';
import {beideUeberblick, beideVerlauf, beideVerteilung} from './beides.js';
import {lesetempo} from './praesenter.js';
import {ausgabenHTML} from './ausgaben.js';
import {tierHTML} from './tiers.js';
import {EREIGNISSE, AnsichtGezeigtEvent} from './ereignisse.js';

/* Ausgewählte Säule im Diagramm „geplant / gehört“: Werte als Text statt nur als Höhe */
export function setColSel(k: number) {
  STAT_Z.spalte = STAT_Z.spalte === k ? null : k;
}
export function colInfo(c: any, step: number) {
  const h = c.h / 60,
    p = c.p / 60,
    pc = p ? ` (${Math.round((c.h / c.p) * 100)} %)` : '';
  const name = step === 1 ? MN[c.k % 12] + ' ' + Math.floor(c.k / 12) : c.lab.replace(/ (\d\d)$/, ' 20$1');
  return `<b>${name}:</b> ${t('col.info', {a: hm(c.h), b: hm(c.p)})}${pc}${h > p + 0.05 ? t('col.mehr') : ''} <button class="lnk" data-ym="${c.k}">${t('allg.imPlanZeigen')}</button>`;
}

/** Leihfristen: Hinweis ab 3 Tagen vor der Rückgabe (und überfällig) */
export const MODES = [
  ['month', 'stat.monat'],
  ['quarter', 'stat.quartal'],
  ['year', 'stat.jahr'],
  ['all', 'stat.gesamt'],
  ['custom', 'stat.zeitraum']
];
export const ymParse = (s: unknown) => {
  const m = MonatKey.ausText(s);
  return m ? m.k : null;
};
/** Zeitraum der Statistik als [erster Monat, letzter Monat, Beschriftung] */
export function range(): [number, number, string] {
  /* .46: die Grenzen rechnet die Fachklasse; hier kommt nur die Beschriftung dazu */
  const z = STAT_Z.zeitraum,
    [a, b] = Statistik.grenzen(
      z,
      S.books.filter(x => !isWish(x)).map(x => kOf(x))
    );
  if (z.mode === 'month') return [a, b, MN[a % 12] + ' ' + Math.floor(a / 12)];
  if (z.mode === 'quarter') return [a, b, `Q${(a % 12) / 3 + 1} ${Math.floor(a / 12)}`];
  if (z.mode === 'year') return [a, b, String(Math.floor(a / 12))];
  return [a, b, a === b && z.mode !== 'all' ? mLabel(a) : `${mLabel(a)} – ${mLabel(b)}`];
}
export function cmpHTML(B: Book[] | Buchartig[], Bp: Book[] | Buchartig[], pa: number, pb: number) {
  const f = (X: Buchartig[]) => {
    const d = X.filter(x => x.status === 'done'),
      r = d.filter(x => x.rating);
    return {h: sum(X, heardOf), p: sum(X, planOf), n: d.length, r: r.length ? sum(r, x => x.rating) / r.length : 0};
  };
  const c = f(B),
    p = f(Bp),
    dl = (x: number, y: number, fm: any) => {
      const d = x - y;
      return d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${fm(Math.abs(d))}</em>` : '<em>±0</em>';
    };
  const H = (v: number) => Math.round(v / 60) + ' ' + t('e.std'),
    N = (v: any) => String(v),
    R = (v: number) => v.toLocaleString(locale(), {maximumFractionDigits: 1});
  return `<div class="cmp"><div class="cmh"><span></span><b>${t('cmp.jetzt')}</b><b>${pa === pb ? mShort(pa) : mShort(pa) + '–' + mShort(pb)}</b><b>${t('cmp.diff')}</b></div>
  <div><span>${t('cmp.gehoert')}</span><b>${H(c.h)}</b><b>${H(p.h)}</b>${dl(c.h, p.h, H)}</div>
  <div><span>${t('cmp.geplant')}</span><b>${H(c.p)}</b><b>${H(p.p)}</b>${dl(c.p, p.p, H)}</div>
  <div><span>${t('cmp.fertig')}</span><b>${c.n}</b><b>${p.n}</b>${dl(c.n, p.n, N)}</div>
  <div><span>${t('cmp.bew')}</span><b>${c.r ? R(c.r) + ' ★' : '–'}</b><b>${p.r ? R(p.r) + ' ★' : '–'}</b>${c.r && p.r ? dl(c.r, p.r, R) : '<em>–</em>'}</div></div>`;
}
/** Unterpunkt der Statistik setzen (Anleitung, Tests) */
export const setStatSub = (k: string) => (STAT_Z.sub = k);
/* Statistik: welches Medium (nur wählbar, wenn es Bücher zum Lesen gibt) */
export function statMedium(): 'hoer' | 'lese' | 'beide' {
  /* .37: Wahl am Schalter wird gemerkt; sonst „Beides“, wenn es Hören und Lesen gibt */
  return new Statistik(S.books).startMedium(STAT_Z.medium || S.statMed || '');
}
function medStatHTML(sm: string) {
  if (!S.books.some(b => b.medium === 'lese')) return '';
  return `<div class="seg" id="smed" role="group" aria-label="${t('stat.medium')}">${[
    ['hoer', 'h.hoeren'],
    ['lese', 'h.lesen'],
    ['beide', 'h.beides']
  ]
    .map(
      ([k, l]) =>
        `<button type="button" class="chip" data-smed="${k}" aria-pressed="${k === sm}">${t(l as Schluessel)}</button>`
    )
    .join('')}</div>`;
}
/** Kacheln für „Beides“: Bücher zusammen, Stunden und Seiten getrennt, Format */
export function beideHTML(BA: Buchartig[]) {
  const fertig = BA.filter(x => x.status === 'done'),
    H = BA.filter(x => x.medium !== 'lese'),
    Le = BA.filter(x => x.medium === 'lese'),
    fmtZ = formatZahlen(fertig);
  return `<div class="kp">
    <div><b>${fertig.length} / ${BA.length}</b><span>${t('bd.fertig')}</span></div>
    <div><b>${Math.round(sum(H, heardOf) / 60)} ${t('e.std')}</b><span>${t('bd.gehoert', {n: Math.round(sum(H, planOf) / 60) + ' ' + t('e.std')})}</span></div>
    <div><b>${sum(Le, heardOf).toLocaleString(locale())} ${t('e.s')}</b><span>${t('bd.gelesen', {n: sum(Le, planOf).toLocaleString(locale()) + ' ' + t('e.s')})}</span></div>
    <div><b>${fmtZ.druck} · ${fmtZ.ebook} · ${fmtZ.hoer}</b><span>${t('bd.format')}</span></div></div>`;
}
/** fertige Bücher nach Format */
export function formatZahlen(fertig: Buchartig[]) {
  return {
    druck: fertig.filter(x => x.medium === 'lese' && x.fmt !== 'ebook').length,
    ebook: fertig.filter(x => x.medium === 'lese' && x.fmt === 'ebook').length,
    hoer: fertig.filter(x => x.medium !== 'lese').length
  };
}
/** Tempo-Fenster (14 oder 30 Tage), auf dem Gerät gemerkt */
const tempoTage = () => (GERAET.text('buchzeit.tempofenster') === '14' ? 14 : 30);
const fensterWahl = () =>
  `<span class="tfw" role="group" aria-label="${esc(t('fc.fenster'))}">${TEMPO_TAGE.map(n => `<button type="button" class="chip" data-tf="${n}" aria-pressed="${n === tempoTage()}">${esc(t('fc.tage', {n}))}</button>`).join('')}</span>`;
/** „Ø letzte 30 Tage …“: Termin aus dem gleitenden Fenster, bei zu wenig Daten ohne Datum */
function tempoSatz(L: boolean, rest: number, ende: Date, ZF: (x: number) => string, spd: number) {
  const heute = dayNum(today()),
    logs: Record<string, number> = L
      ? Object.fromEntries(Object.entries(S.leseLog).map(([k, v]) => [dayNum(k), v]))
      : dayMap().o,
    f = berechneTempo(logs, heute, {fensterTage: tempoTage(), minMenge: L ? MIN_MENGE.lese : MIN_MENGE.hoer}),
    n = f.tage && f.tage < tempoTage() ? f.tage : tempoTage(),
    d = terminAus(f, rest, heute);
  if (d === null) return t('fc.zuWenig', {n});
  const tag = dnDate(d);
  return t(
    d <= dayNum(ymStr(ende.getFullYear() * 12 + ende.getMonth()) + '-' + String(ende.getDate()).padStart(2, '0'))
      ? 'fc.fensterOk'
      : 'fc.fensterSpaet',
    {
      n,
      x: ZF(f.jeTag / spd),
      d: tag.toLocaleDateString(locale(), {timeZone: 'UTC'})
    }
  );
}
export function renderStats() {
  const el = $('#vstats');
  if (!S.books.some(b => !isWish(b))) {
    /* .38: leere Statistik erklärt, was hier entsteht, und bietet den ersten Schritt an */
    el.innerHTML = `<div class="leer"><span class="leeri" aria-hidden="true">📊</span><h2>${t('leer.statsT')}</h2><p class="meta">${t('leer.stats')}</p><div class="acts"><button type="button" class="btn pri" data-leerneu>${t('leer.buchNeu')}</button>${DEMO ? '' : `<button type="button" class="btn" data-demo>${t('ob.demo')}</button>`}</div></div>`;
    return;
  }
  const tabs = [
    ['ov', t('stat.ov')],
    ['ver', t('stat.ver')],
    ['vt', t('stat.vt')],
    ['hl', t('stat.hl')],
    /* .41: Tier-Listen (Gruppe Entdecken) */
    ...(S.hat('entdecken') ? [['tier', t('tr.tab')]] : [])
  ];
  const few = !S.hat('statistik') && !STAT_Z.alle;
  if (few && !['ov', 'hl', 'tier'].includes(STAT_Z.sub)) STAT_Z.sub = 'ov';
  if (STAT_Z.sub === 'tier' && !S.hat('entdecken')) STAT_Z.sub = 'ov';
  const tabHTML = `<div class="asub" role="tablist">${tabs
    .filter(([k]) => !few || k === 'ov' || k === 'hl' || k === 'tier')
    .map(
      ([k, ti]) =>
        `<button role="tab" aria-selected="${STAT_Z.sub === k}" class="${STAT_Z.sub === k ? 'on' : ''}" data-ssub="${k}">${ti}</button>`
    )
    .join('')}${few ? `<button type="button" class="lnk smore" data-sall>${t('stat.mehr')}</button>` : ''}</div>`;
  if (STAT_Z.sub === 'hl') {
    el.innerHTML = tabHTML + hlHTML();
    return;
  }
  if (STAT_Z.sub === 'tier') {
    el.innerHTML = tabHTML + `<div class="tier-rahmen">${tierHTML()}</div>`;
    return;
  }
  const [a, b, label] = range(),
    m = STAT_Z.zeitraum.mode;
  let ctl = `<div class="chips" id="smode">${MODES.map(([k, l]) => `<button class="chip" data-sm="${k}" aria-pressed="${k === m}">${t(l as Schluessel)}</button>`).join('')}</div>`;
  if (m === 'month' || m === 'quarter' || m === 'year')
    ctl += `<div class="snav"><button class="ib2" data-step="-1" aria-label="${t('allg.zurueck')}">‹</button><b>${esc(label)}</b><button class="ib2" data-step="1" aria-label="${t('allg.weiter')}">›</button></div>`;
  else if (m === 'custom')
    ctl += `<div class="g2 snav2"><label>${t('stat.von')}<input type="month" id="sfrom" value="${ymStr(a)}"></label><label>${t('stat.bis')}<input type="month" id="sto" value="${ymStr(b)}"></label></div>`;
  else ctl += `<div class="snav"><b>${esc(label)}</b></div>`;
  if (m !== 'all')
    ctl += `<label class="chk"><input type="checkbox" id="scmp"${STAT_Z.zeitraum.cmp ? ' checked' : ''}> ${t('stat.vergleich')}</label>`;
  /* Medium (Etappe 14b): Hören, Lesen oder beides – Minuten und Seiten werden nie zusammengezählt */
  const SM = statMedium(),
    L = SM === 'lese',
    passt = (x: Buchartig) => (SM === 'lese' ? x.medium === 'lese' : x.medium !== 'lese'),
    imZeitraum = (x: Buchartig) => {
      const k = kOf(x);
      return k >= a && k <= b && !isWish(x);
    },
    BA = S.books.filter(imZeitraum),
    /* „Beides“: Kacheln über alle Bücher, Diagramme und Listen über die Hörbücher */
    B = BA.filter(passt),
    Z = (x: number) =>
      L ? `${Math.round(x).toLocaleString(locale())} ${t('e.s')}` : `${Math.round(x / 60)} ${t('e.std')}`,
    ZF = (x: number) => (L ? `${Math.round(x).toLocaleString(locale())} ${t('e.seiten')}` : fmt(x)),
    spd = L ? 1 : S.speed;
  ctl = medStatHTML(SM) + ctl;
  const pa = a - (b - a + 1),
    pb = a - 1,
    Bp =
      STAT_Z.zeitraum.cmp && m !== 'all'
        ? S.books.filter(x => {
            const k = kOf(x);
            return k >= pa && k <= pb && !isWish(x) && passt(x);
          })
        : null;
  if (!B.length && !(SM === 'beide' && BA.length)) {
    el.innerHTML = ctl + tabHTML + `<p class="meta" style="padding:20px 0">${t('stat.keineZeitraum')}</p>`;
    return;
  }
  const ST = new Statistik(B),
    kz = ST.kennzahlen(planOf, heardOf, x => x.rating || 0),
    {P, H, R} = kz,
    done = kz.fertig,
    dnf = kz.abgebrochen,
    rated = kz.bewertet,
    avg = kz.schnitt;
  const start = new Date(Math.floor(a / 12), a % 12, 1),
    end = new Date(Math.floor(b / 12), (b % 12) + 1, 0);
  /* .46: Prognose rechnet die Fachklasse, hier nur der Text */
  const pg = Statistik.prognose(P, H, start, end, new Date(), spd);
  let fc: string;
  if (pg.art === 'alles') fc = t(L ? 'fc.allesL' : 'fc.allesH');
  else if (pg.art === 'beginnt') fc = t('fc.beginnt', {d: start.toLocaleDateString(locale()), x: ZF(pg.jeTag)});
  else if (pg.art === 'vorbei') fc = t('fc.vorbei', {x: ZF(pg.offen)});
  else {
    fc = t('fc.bis', {d: end.toLocaleDateString(locale()), x: ZF(pg.noetig)});
    fc += ' ' + tempoSatz(L, R, end, ZF, spd);
  }
  const span = b - a + 1;
  let rows = '',
    rt;
  if (span === 1) {
    rt = t('stat.buecher');
    rows = B.slice()
      .sort((x, y) => x.order - y.order)
      .map(x => {
        const h = heardOf(x),
          p = x.umfang || 1;
        return `<button class="br wide" data-bid="${esc(x.id)}"><span>${esc(x.title)}</span><span class="t"><i style="width:${Math.min(100, (h / p) * 100)}%"></i></span><em>${L ? `${h} / ${x.umfang} ${t('e.s')}` : `${hm(h)} / ${hm(x.umfang)}`}</em></button>`;
      })
      .join('');
  } else {
    const sl = ST.saeulen(a, b, x => kOf(x), planOf, heardOf),
      step = sl.step;
    rt = t(step === 1 ? 'stat.monate' : 'stat.quartale');
    /* .46: Achse ohne Überlappung – Jahr in eigener Zeile (nur wenn der Zeitraum über ein Jahr hinausgeht:
       an der ersten Säule und im Januar bzw. Q1), bei mehr als 12 Säulen nur jede n-te beschriftet */
    const jahre = Math.floor(a / 12) !== Math.floor(b / 12),
      jede = Math.ceil(sl.cols.length / 12),
      yy = (k: number) => String(Math.floor(k / 12)).slice(2);
    const cols = sl.cols.map((c, i) => {
      const neuJahr = jahre && (!i || c.k % 12 === 0 || (step === 3 && c.k % 12 < 3)),
        kurz = step === 1 ? MS[c.k % 12] : `Q${Math.floor((c.k % 12) / 3) + 1}`;
      return {
        ...c,
        lab: `${kurz} ${yy(c.k)}`,
        achse: i % jede ? '' : `${esc(kurz)}${neuJahr ? `<br>${yy(c.k)}` : ''}`
      };
    });
    const mx = Math.max(1, ...cols.map(c => Math.max(c.p, c.h)));
    const sel = cols.find(c => c.k === STAT_Z.spalte);
    rows = `<div class="cols" style="--n:${cols.length}">${cols.map(c => `<button class="col${c.k === STAT_Z.spalte ? ' on' : ''}" data-colk="${c.k}" aria-pressed="${c.k === STAT_Z.spalte}" aria-label="${c.lab}: ${t('stat.von2', {a: Z(c.h), b: Z(c.p)})}"><em>${L ? Math.round(c.h) : Math.round(c.h / 60)}</em><span class="cb"><i class="cp" style="height:${(c.p / mx) * 100}%"></i><i class="ch" style="height:${(c.h / mx) * 100}%"></i></span><small>${c.achse}</small></button>`).join('')}</div><p class="meta clegende">${t(L ? 'stat.legendeL' : 'stat.legendeH')}</p><p class="colsel" aria-live="polite">${sel ? colInfo(sel, step) : t('stat.saeule')}</p>`;
  }
  const top = ST.spitze(x => x.author || '', planOf).map(([n, v]) => [n || t('stat.unbekannt'), v] as [string, number]),
    mx = top.length ? top[0][1] : 1;
  const fin = done
    .filter(x => x.done)
    .sort((x, y) => y.done.localeCompare(x.done))
    .slice(0, 20);
  const lim = (h: string, html: string) => {
    const n = (html.match(/class="br/g) || []).length;
    return `${h}<div class="lim${n > 3 ? '' : ' all'}">${html}</div>${n > 3 ? `<button class="lnk limb">${t('stat.alleN', {n})}</button>` : ''}`;
  };
  const nh = narHTML(B),
    ni = nh.indexOf('</h2>') + 5,
    np = nh.lastIndexOf('<p class="meta">');
  const narS = np > ni ? lim(nh.slice(0, ni), nh.slice(ni, np)) + nh.slice(np) : nh;
  let body = '';
  if (STAT_Z.sub === 'ov' && SM === 'beide')
    body =
      beideUeberblick(BA, heardOf, formatZahlen(BA.filter(x => x.status === 'done')), few) +
      (few ? '' : ausgabenHTML(a, b, SM)) +
      `<div class="acts">${exportKnopf('stat', a, b, SM)}</div>` +
      heatHTML(true);
  else if (STAT_Z.sub === 'ver' && SM === 'beide')
    body = beideVerlauf(
      a,
      b,
      BA.filter(x => x.status === 'done' && x.done).sort((p, q) => (q.done || '').localeCompare(p.done || ''))
    );
  else if (STAT_Z.sub === 'vt' && SM === 'beide')
    body = beideVerteilung(BA, Statistik.tageBeides(dayMap().o, S.leseLog, lesetempo().sph), a, b);
  else if (STAT_Z.sub === 'ov')
    body = `<div class="kp">
    <div><b>${Z(H)}</b><span>${t(L ? 'kp.gelesenVon' : 'kp.gehoertVon', {x: Z(P), p: P ? Math.round((H / P) * 100) : 0})}</span></div>
    <div><b>${done.length} / ${B.length}</b><span>${t('kp.fertig')}${done.filter(x => x.reOf).length ? ` ${t('hero.davonErneut', {n: done.filter(x => x.reOf).length})}` : ''}${dnf ? `, ${t('kp.abgebrochen', {n: dnf})}` : ''}</span></div>
    <div><b>${Z(R / spd)}</b><span>${L ? t('hero.nochLesen') : S.speed !== 1 ? t('hero.nochHoerenBei', {x: spT()}) : t('hero.nochHoeren')}</span></div>
    <div><b>${avg ? avg.toLocaleString(locale(), {maximumFractionDigits: 1}) + ' ★' : '–'}</b><span>${t('kp.bewertung')}${rated.length ? ` ${t('kp.aus', {n: rated.length})}` : ''}</span></div></div>
    ${ausgabenHTML(a, b, SM)}
    ${Bp ? cmpHTML(B, Bp, pa, pb) : ''}
    <div class="fc">${esc(fc)}${pg.art === 'laeuft' ? fensterWahl() : ''}</div>
    ${m === 'month' ? `<div class="acts"><button class="btn" data-recap="${a}">${t('stat.rueckblick')}</button>${exportKnopf('monat', a)}${!S.hat('statistik') ? '' : `<button class="btn" data-collage="${Math.floor(a / 12)}-${String((a % 12) + 1).padStart(2, '0')}">${t('cl.knopf')}</button>`}</div>` : ''}
    ${m === 'year' ? `<div class="acts">${exportKnopf('jahr', a)}</div>` : ''}
    ${m === 'month' || m === 'year' ? '' : `<div class="acts">${exportKnopf('stat', a, b, SM)}</div>`}
    ${heatHTML()}`;
  else if (STAT_Z.sub === 'ver')
    body = `<h2>${rt}</h2>${rows}
    ${tempoHTML()}
    ${achHTML()}
    <details class="bcd"><summary><span class="bcn">${t(L ? 'stat.fertigL' : 'stat.fertigH')}</span><span class="meta">${tn('allg.buch', done.length, {n: done.length})}</span></summary>${fin.length ? `<ul class="dl">${fin.map(x => `<li><span>${esc(x.title)}${x.rating ? ' <span class="tag">' + sterne(x.rating) + '</span>' : ''}</span><small>${fdate(x.done)}</small></li>`).join('')}</ul>` : `<p class="meta">${t('stat.nichts')}</p>`}</details>`;
  else
    body = `${wdHTML(a, b)}${lim(`<h2>${t('h.st_genres')}${Bp ? ` <small class="meta">${t('stat.vorher')}</small>` : ''}</h2>`, genreBars(B, Bp))}
    ${lim(
      `<h2>${t('stat.quellen')}${Bp ? ` <small class="meta">${t('stat.vorher')}</small>` : ''}</h2>`,
      keyBars(
        B,
        Bp,
        (x: any) => srcName(x.src) || t('stat.ohneQuelle'),
        (n: string) => {
          const s = SRC.find(x => x[1] === n);
          return s && (s[0] === 'aud' || s[0] === 'spo') ? `data-src="${s[0]}"` : '';
        }
      )
    )}
    ${lim(`<h2>${t(L ? 'stat.autorenL' : 'stat.autorenH')}</h2>`, top.map(([n, v]) => `<${n === t('stat.unbekannt') ? 'div' : 'button'} class="br wide"${n === t('stat.unbekannt') ? '' : ` data-q="${esc(n)}"`}><span>${esc(n)}</span><span class="t"><i style="width:${(v / mx) * 100}%"></i></span><em>${Math.round(v / 60)} ${t('e.std')}</em></${n === t('stat.unbekannt') ? 'div' : 'button'}>`).join(''))}
    ${narS}`;
  el.innerHTML = ctl + tabHTML + body;
}

/** .45: der Reiter Statistik als Ansicht – sein Zustand (Unterpunkt, Medium, Zeitraum, Säule) liegt in STAT_Z */
export class StatistikAnsicht extends Ansicht {
  z = STAT_Z;
  constructor() {
    super('stats', 'vstats');
  }
  /** Zeitraum und Medium wie in der Ansicht; Highlights und Tier-Listen gelten für alle Bücher */
  kopf(): HeroHeaderDaten {
    const ueberall = this.z.sub === 'hl' || this.z.sub === 'tier',
      [von, bis, name] = range(),
      m = statMedium(),
      L = S.books.filter(
        b =>
          !isWish(b) &&
          (ueberall || (kOf(b) >= von && kOf(b) <= bis)) &&
          (m === 'beide' || (b.medium === 'lese') === (m === 'lese'))
      ),
      a = L.filter(b => b.status === 'done').length,
      min = sum(
        L.filter(b => b.medium !== 'lese'),
        heardOf
      ),
      s = sum(
        L.filter(b => b.medium === 'lese'),
        heardOf
      );
    return {
      ort: t('h.tab_stats'),
      titel: ueberall ? t(this.z.sub === 'hl' ? 'stat.hl' : 'tr.tab') : name,
      wert: t('kopf.beendet', {a, n: L.length}),
      unter: [
        min ? t('kopf.gehoert', {x: hrs(min)}) : '',
        s ? t('hero.sGelesen', {n: Math.round(s).toLocaleString(locale())}) : ''
      ]
        .filter(Boolean)
        .join(' · '),
      teil: anteil(a, L.length)
    };
  }
  zeichnen() {
    renderStats();
  }
  /** Zeitraum auf das laufende Jahr setzen (beim Start) */
  zeitraumStart() {
    this.z.zeitraum = {mode: 'year', k: ymi(T.getFullYear(), T.getMonth() + 1), from: null, to: null};
  }
  /** Klicks im Bereich: Medium, alle Unterpunkte, Zeitraum, Unterpunkt, „mehr zeigen“ */
  klick(ev: MouseEvent) {
    const e = ev.target as HTMLElement,
      zr = this.z.zeitraum;
    const smd = e.closest('[data-smed]') as HTMLElement | null;
    if (smd) {
      this.z.medium = smd.dataset.smed as string;
      S.statMed = smd.dataset.smed as string;
      persist();
      renderStats();
      return;
    }
    if (e.closest('[data-sall]')) {
      this.z.alle = true;
      renderStats();
      return;
    }
    const c = e.closest('[data-sm]') as HTMLElement | null;
    if (c) {
      const [a, b] = range();
      const nm = c.dataset.sm as string;
      if (nm === 'custom') {
        zr.from = a;
        zr.to = b;
      } else if (zr.mode === 'custom' || zr.mode === 'all')
        zr.k =
          Math.min(b, ymi(T.getFullYear(), T.getMonth() + 1)) >= a
            ? Math.min(b, ymi(T.getFullYear(), T.getMonth() + 1))
            : a;
      zr.mode = nm;
      renderStats();
      return;
    }
    const s = e.closest('[data-step]') as HTMLElement | null;
    if (s) {
      zr.k +=
        +(s.dataset.step as string) * (({month: 1, quarter: 3, year: 12} as Record<string, number>)[zr.mode] || 1);
      renderStats();
      return;
    }
    const u = e.closest('[data-ssub]') as HTMLElement | null;
    if (u) {
      this.z.sub = u.dataset.ssub as string;
      renderStats();
      EREIGNISSE.melden(new AnsichtGezeigtEvent('stats', this.z.sub)); /* .42: Unterpunkt geöffnet → evtl. Mini-Tour */
      const n = document.querySelector('nav.tabs') as HTMLElement;
      if (($('#vstats') as HTMLElement).getBoundingClientRect().top < 0) window.scrollTo({top: n.offsetTop});
      return;
    }
    const l = e.closest('.limb');
    if (l) {
      const d = l.previousElementSibling;
      if (d && d.classList.contains('lim')) {
        d.classList.add('all');
        l.remove();
      }
    }
  }
  /** Eingaben: Vergleich, Von/Bis */
  aendern(ev: Event) {
    const e = ev.target as HTMLInputElement,
      zr = this.z.zeitraum;
    if (e.id === 'scmp') {
      zr.cmp = e.checked;
      renderStats();
      return;
    }
    if (e.id === 'sfrom' || e.id === 'sto') {
      const v = ymParse(e.value);
      if (v != null) {
        if (e.id === 'sfrom') zr.from = v;
        else zr.to = v;
        renderStats();
      }
    }
  }
  binden() {
    const neu = !this._gebunden;
    super.binden();
    if (neu && this.el) this.el.addEventListener('change', e => this.aendern(e));
  }
}
export const STATISTIK = new StatistikAnsicht();
export function init() {
  STATISTIK.zeitraumStart();
  $('#vstats').addEventListener('click', (e: Event) => {
    const b = (e.target as HTMLElement).closest('[data-tf]') as HTMLElement | null;
    if (!b) return;
    GERAET.textSetzen('buchzeit.tempofenster', b.dataset.tf as string);
    renderStats();
    ($(`[data-tf="${b.dataset.tf}"]`) as HTMLElement | null)?.focus();
  });
}
