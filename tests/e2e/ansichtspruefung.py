"""Hilfen für Etappe 65: alle Reiter und wichtigen Fenster öffnen, Kontrast und Überlauf messen."""

# Kontrast jedes sichtbaren Textes gegen den Hintergrund dahinter (WCAG: 4,5; große Schrift 3). Ausgenommen: Emoji,
# gesperrte Knöpfe, Text auf Bildern/Verläufen.
KONTRAST = r"""(() => {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const x = c.getContext('2d', {willReadFrequently: true}), M = new Map();
  const rgba = f => { if (!M.has(f)) { x.clearRect(0,0,1,1); x.fillStyle = '#000'; x.fillStyle = f; x.fillRect(0,0,1,1);
    const d = x.getImageData(0,0,1,1).data; M.set(f, [d[0], d[1], d[2], d[3] / 255]); } return M.get(f); };
  const lum = ([r,g,b]) => { const q = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return .2126*q(r)+.7152*q(g)+.0722*q(b) };
  const ueber = (o, u) => { const a = o[3] + u[3] * (1 - o[3]); return a ? [0,1,2].map(i => (o[i]*o[3] + u[i]*u[3]*(1-o[3])) / a).concat(a) : [0,0,0,0] };
  const weiss = rgba(getComputedStyle(document.body).backgroundColor), aus = new Map();
  const oben = [...document.querySelectorAll('.ov:not(.hide)')].pop() || document.body;
  const W = document.createTreeWalker(oben, NodeFilter.SHOW_TEXT);
  for (let n; (n = W.nextNode());) {
    const s = n.nodeValue.trim(); if (!/[\p{L}\p{N}]/u.test(s)) continue;
    const e = n.parentElement; if (!e || !e.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}) || e.closest('.sr,[disabled],video,script,style,select')) continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const L = []; let fertig = false, bild = false, op = 1;
    for (let p = e; p; p = p.parentElement) { const g = getComputedStyle(p); op *= +g.opacity;
      if (g.backgroundImage !== 'none') { bild = true; break; }
      const b = rgba(g.backgroundColor); if (b[3]) L.push(b); if (b[3] === 1) { fertig = true; break; } }
    if (bild) continue;
    let bg = fertig ? L.pop() : weiss; while (L.length) bg = ueber(L.pop(), bg);
    const g = getComputedStyle(e), f0 = rgba(g.color), fg = ueber([f0[0], f0[1], f0[2], f0[3] * op], bg);
    const a = lum(fg), b = lum(bg), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), px = parseFloat(g.fontSize);
    const soll = px >= 24 || (px >= 18.6 && +g.fontWeight >= 700) ? 3 : 4.5;
    if (k < soll) { const w = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].map(z => '.' + z).join('') + ' < ' + e.parentElement.tagName.toLowerCase() + [...e.parentElement.classList].map(z => '.' + z).join('');
      if (!aus.has(w)) aus.set(w, [+k.toFixed(2), s.slice(0, 30)]); }
  }
  return [...aus].map(([w, v]) => [w, ...v]);
})()"""

# Seite breiter als der Bildschirm, Elemente rechts außerhalb (ohne seitlich wischbare Bereiche) und Knöpfe, deren Text
# nicht hineinpasst (ohne Absicht mit „…“).
UEBERLAUF = r"""(() => {
  const B = innerWidth, A = [], oben = [...document.querySelectorAll('.ov:not(.hide)')].pop() || document.body;
  if (document.documentElement.scrollWidth > B) A.push(['seite', document.documentElement.scrollWidth]);
  const name = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].map(z => '.' + z).join('');
  const wisch = e => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return p.scrollWidth > p.clientWidth && !p.classList.contains('sh'); if (o === 'hidden') return true; } return false };
  for (const e of oben.querySelectorAll('*')) {
    if (!e.checkVisibility() || e.closest('.sr,svg,video')) continue;
    const r = e.getBoundingClientRect(); if (!r.width) continue;
    if (r.right > B + 1 && !wisch(e)) A.push(['rechts', name(e), Math.round(r.right)]);
    if (e.matches('button,a.btn,.btn,.tag,.pill,h1,h2,h3')) { const g = getComputedStyle(e);
      if (g.textOverflow !== 'ellipsis' && g.display !== 'inline' && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 6)) A.push(['zu eng', name(e), (e.textContent || '').trim().slice(0, 30), e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]); }
  }
  return A.slice(0, 12);
})()"""

REITER = ('plan', 'wish', 'stats', 'series', 'ach', 'set')


def vorbereiten(pg, lang='de', thema=None, schrift=None):
    """Beispieldaten in allen Funktionen, Thema und Schriftgröße gesetzt"""
    pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev('bz.demoStart()'); pg.wait_for_function('window.bz && bz.S.books.length > 20')
    pg.ev("bz.setMode('all'); bz.S.hint.minisAn = false; bz.closeSheet2()")
    pg.ev("document.documentElement.classList.add('pruefung')")
    pg.add_style_tag(content='#tourb,#tourhl,#toast{display:none!important}*{transition:none!important;animation:none!important}')
    if thema or schrift:
        pg.ev(f"bz.ANSICHT.setzen({{thema: '{thema or 'system'}', schrift: {schrift or 100}}}); bz.ANSICHT.anwenden(document.documentElement)")


def zu(pg):
    pg.ev("bz.closeSheet2(); bz.closeSheet()"); pg.wait_for_timeout(40)


def ansichten(pg):
    """liefert nacheinander (Name) für jede geöffnete Ansicht"""
    k = lambda s: pg.ev(f"(() => {{const e = document.querySelector({s!r}); if (!e) throw Error('fehlt: ' + {s!r}); e.click()}})()")
    w = lambda ms=90: pg.wait_for_timeout(ms)
    for tab in REITER:
        pg.ev(f"bz.showTab('{tab}')"); w()
        if tab == 'set':
            pg.ev("document.querySelectorAll('#vset details').forEach(d => d.open = true)"); w()
        yield 'reiter ' + tab
    pg.ev("document.querySelectorAll('#vset details').forEach(d => d.open = false)")
    pg.ev("bz.showTab('wish')"); w()
    for m in pg.ev("[...document.querySelectorAll('#wmode [data-wm]')].map(b => b.dataset.wm)"):
        k(f'#wmode [data-wm="{m}"]'); w(); yield 'listen ' + m
    pg.ev("bz.showTab('stats')"); w()
    for m in pg.ev("[...document.querySelectorAll('#vstats [data-ssub]')].map(b => b.dataset.ssub)"):
        k(f'#vstats [data-ssub="{m}"]'); w(); yield 'statistik ' + m
    pg.ev("bz.showTab('plan')"); w()
    for art in ('hoer', 'lese'):
        pg.ev(f"bz.openSheet(bz.S.books.find(b => b.status === 'done' && (b.medium === 'lese') === {str(art == 'lese').lower()}).id)"); w()
        pg.ev("document.querySelectorAll('#shc details').forEach(d => d.open = true)"); w()
        yield 'buch ' + art; zu(pg)
    k('#menuk'); w(); yield 'menue'
    ids = [x for x in pg.ev("[...document.querySelectorAll('[data-sd]')].map(b => b.dataset.sd)")]
    k('#menuk'); w()
    for i in ids:
        k('#menuk'); w(); k(f'#sd-{i}'); w(250); yield 'menue ' + i; zu(pg); w()
