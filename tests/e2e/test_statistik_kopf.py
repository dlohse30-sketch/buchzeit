""".46: Statistik aufgeräumt – schmaler Kopf statt Plan-Kopfbereich, Zeitraum- und Unterpunkt-Chips ohne
abgeschnittene Buchstaben (Umbruch), kein ✓ an aktiven Chips, Legende direkt am Diagramm, 12-Monats-Achse
ohne Überlappung. 320 px in DE/EN/RU, mit Hören, Lesen und Beides."""
import pytest
from conftest import add_books

BUECHER = ([{'id': f'h{m}', 'title': f'Hörbuch {m}', 'umfang': 600 + 60 * m, 'year': 2026, 'month': m, 'status': 'done',
             'stand': 600 + 60 * m, 'done': f'2026-{m:02d}-15', 'rating': 4} for m in range(1, 13)]
           + [{'id': 'l1', 'title': 'Lesebuch', 'medium': 'lese', 'umfang': 300, 'year': 2026, 'month': 12,
               'status': 'run', 'stand': 120}])

KOPF = """(() => {
  const vw = innerWidth, sichtbar = e => e.offsetParent && e.getBoundingClientRect().width > 0;
  const chips = [...document.querySelectorAll('#vstats #smed .chip, #vstats #smode .chip, #vstats .asub button')].filter(sichtbar);
  const ab = chips.filter(c => { const r = c.getBoundingClientRect();
      return r.left < -0.5 || r.right > vw + 0.5 || c.scrollWidth > c.clientWidth + 1; }).map(c => c.textContent.trim());
  const haken = chips.filter(c => (c.getAttribute('aria-pressed') === 'true' || c.classList.contains('on'))
      && getComputedStyle(c, '::before').content.includes('✓')).length;
  const hero = [...document.querySelectorAll('#hero .wrap > :not(.bar1), #hero .bar1 > *')].filter(sichtbar)
      .map(e => e.id || e.tagName.toLowerCase());
  return {ab, haken, hero, breit: document.documentElement.scrollWidth, n: chips.length};
})()"""

ACHSE = """(() => {
  const cols = document.querySelector('#vstats .cols');
  if (!cols) return null;
  const L = [...cols.querySelectorAll('.col small')].filter(s => s.textContent.trim()).map(s => {
      const r = document.createRange(); r.selectNodeContents(s); const b = r.getBoundingClientRect(); return [b.left, b.right]; });
  let ueber = 0;
  for (let i = 1; i < L.length; i++) if (L[i][0] < L[i - 1][1] - 0.5) ueber++;
  const nach = cols.nextElementSibling;
  return {n: cols.querySelectorAll('.col').length, ueber, links: L.length ? L[0][0] >= -0.5 : true,
          rechts: L.length ? L[L.length - 1][1] <= innerWidth + 0.5 : true,
          legendeDirekt: !!nach && nach.classList.contains('clegende'),
          dannAuswahl: !!nach && !!nach.nextElementSibling && nach.nextElementSibling.classList.contains('colsel')};
})()"""


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_statistik_kopfzeile_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, BUECHER)
    for med in ['hoer', 'lese', 'beide']:
        pg.ev(f"bz.STAT_Z.medium='{med}';bz.STAT_Z.sub='ov';bz.showTab('stats')"); pg.wait_for_timeout(200)
        pg.ev("bz.closeSheet2()")
        for modus in ['month', 'quarter', 'year', 'all', 'custom']:
            pg.ev(f"document.querySelector('#vstats [data-sm={modus}]').click()"); pg.wait_for_timeout(80)
            r = pg.ev(KOPF)
            assert r['ab'] == [] and r['haken'] == 0 and r['breit'] == 320, (lang, med, modus, r)
            assert sorted(r['hero']) == ['h1', 'undo'], (lang, r)
    # zurück im Plan: der volle Kopfbereich ist wieder da
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    assert pg.ev("!!document.getElementById('rem').offsetParent && !!document.getElementById('standb').offsetParent")
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_zwoelf_monats_achse_und_legende(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, BUECHER)
    pg.ev("bz.STAT_Z.medium='hoer';bz.STAT_Z.sub='ver';bz.showTab('stats')"); pg.wait_for_timeout(200)
    pg.ev("bz.closeSheet2()")
    pg.ev("document.querySelector('#vstats [data-sm=year]').click()"); pg.wait_for_timeout(150)
    r = pg.ev(ACHSE)
    assert r == {'n': 12, 'ueber': 0, 'links': True, 'rechts': True, 'legendeDirekt': True, 'dannAuswahl': True}, (lang, r)
    # über zwei Jahre: Jahr in eigener Zeile, trotzdem keine Überlappung
    pg.ev("bz.STAT_Z.zeitraum={mode:'custom',k:0,from:2025*12+6,to:2026*12+11};bz.render()"); pg.wait_for_timeout(150)
    r = pg.ev(ACHSE)
    assert r['ueber'] == 0 and r['links'] and r['rechts'] and r['legendeDirekt'], (lang, r)
    # Säule antippen: „Im Plan zeigen“ steht unter der Legende
    pg.ev("document.querySelector('#vstats .col').click()"); pg.wait_for_timeout(150)
    assert pg.ev("!!document.querySelector('#vstats .clegende + .colsel [data-ym]')")
    assert not pg.errors
