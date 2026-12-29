""".45: Plan, Statistik und Mehr als Ansicht-Klassen mit getipptem Zustand (PLAN_Z, STAT_Z) statt loser
Variablen und V-Einträge. Keine neuen Funktionen: Klicks, Zeitraum und Filter verhalten sich wie vorher;
schmale Displays (320 px) in DE/EN/RU."""
import pytest
from conftest import add_books

BUECHER = [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2026, 'month': 11, 'status': 'done', 'stand': 600,
            'done': '2026-11-20', 'rating': 4},
           {'id': 'b', 'title': 'Beta', 'umfang': 600, 'year': 2026, 'month': 12, 'status': 'done', 'stand': 600,
            'done': '2026-12-10', 'rating': 5},
           {'id': 'c', 'title': 'Gamma', 'umfang': 480, 'year': 2027, 'month': 1}]


def vorbereiten(pg):
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, BUECHER)


def test_ansichten_sind_klassen_mit_eigenem_zustand(app):
    pg = app(); vorbereiten(pg)
    r = pg.ev("""(() => ({
        plan: bz.PLAN.z === bz.PLAN_Z && bz.PLAN.tab, stat: bz.STATISTIK.z === bz.STAT_Z && bz.STATISTIK.tab,
        mehr: bz.MEHR.tab, keinV: ['filter','medF','query','showPast','statMed','statAll'].filter(k => k in bz.V),
        zr: bz.STAT_Z.zeitraum.mode
    }))()""")
    assert r == {'plan': 'plan', 'stat': 'stats', 'mehr': 'set', 'keinV': [], 'zr': 'year'}


def test_filter_und_suche_im_planzustand(app):
    pg = app(); vorbereiten(pg)
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(150)
    pg.ev("document.querySelector('#fltb').click()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.PLAN_Z.filterOffen") is True
    pg.ev("document.querySelector('#chips [data-f=done]').click()"); pg.wait_for_timeout(150)
    assert pg.ev("bz.PLAN_Z.filter") == 'done'
    ids = pg.ev("[...document.querySelectorAll('#list .row[data-id]')].map(x => x.dataset.id)")
    assert 'c' not in ids


def test_statistik_klicks_ueber_die_klasse(app):
    pg = app(); vorbereiten(pg)
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(150)
    j = pg.ev("bz.STAT_Z.zeitraum.k")
    pg.ev("document.querySelector('#vstats [data-step=\"-1\"]').click()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.STAT_Z.zeitraum.k") == j - 12
    pg.ev("document.querySelector('#vstats [data-sm=month]').click()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.STAT_Z.zeitraum.mode") == 'month'
    pg.ev("document.querySelector('#vstats [data-sm=custom]').click()"); pg.wait_for_timeout(100)
    pg.ev("const e = document.getElementById('sfrom'); e.value = '2026-11'; e.dispatchEvent(new Event('change', {bubbles: true}))")
    pg.wait_for_timeout(100)
    assert pg.ev("bz.STAT_Z.zeitraum.mode") == 'custom' and pg.ev("bz.STAT_Z.zeitraum.from") == 2026 * 12 + 10
    pg.ev("document.querySelector('#vstats [data-ssub=hl]').click()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.STAT_Z.sub") == 'hl'
    assert pg.ev("document.querySelector('#vstats [data-ssub=hl]').getAttribute('aria-selected')") == 'true'


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_320px_plan_statistik_mehr(app, lang):
    pg = app(width=320, height=640); pg.ev(f"bz.setzeSprache('{lang}')")
    vorbereiten(pg)
    for tab in ['plan', 'stats', 'set']:
        pg.ev(f"bz.showTab('{tab}')"); pg.wait_for_timeout(200)
        r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
            ueber: [...document.querySelectorAll('#vplan .chip, #vstats [role=tab], #vstats .chip, #vset summary')]
              .filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.seg, .tier-listen, #smode, .asub'))
              .map(e => e.textContent.trim()).slice(0, 5)}))()""")
        assert r == {'breit': 320, 'ueber': []}, (lang, tab, r)
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_hinzufuegen_aufgeraeumt_ohne_kamera_an_der_suche(app, lang):
    """.46: Suche/ISBN zuerst (Hauptknopf), Eintippen, Audible ehrlich benannt; darunter „Fortschritt“ mit
    Hörstand; einheitliche Liniensymbole; kein 📷 mehr neben der Suche; 320 px in DE/EN/RU"""
    pg = app(width=320, height=640); pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    assert pg.ev("!document.getElementById('impb') && !document.getElementById('impf')")
    assert pg.ev("document.querySelectorAll('.trow > *').length") == 2          # Suche + Filter
    pg.click('#fab'); pg.wait_for_timeout(200)
    r = pg.ev("""(() => {
        const k = [...document.querySelectorAll('#sh2 .fabm > .btn')];
        return {ids: k.map(b => b.id || b.querySelector('input').id), pri: k[0].classList.contains('pri'),
            sym: k.every(b => b.querySelector('svg.sym')), emoji: k.some(b => /[📷⏱✎🔍]/u.test(b.textContent)),
            trenn: !!document.querySelector('#sh2 .fab-trenn'),
            ueber: k.filter(b => b.getBoundingClientRect().right > innerWidth + .5 || b.scrollWidth > b.clientWidth + 1).length,
            breit: document.documentElement.scrollWidth}; })()""")
    assert r == {'ids': ['fabsuch', 'fabnew', 'fabimp', 'fabst'], 'pri': True, 'sym': True, 'emoji': False,
                 'trenn': True, 'ueber': 0, 'breit': 320}, (lang, r)
    assert 'Audible' in pg.ev("document.querySelector('#sh2 .fab-audible').textContent")
    assert not pg.errors
