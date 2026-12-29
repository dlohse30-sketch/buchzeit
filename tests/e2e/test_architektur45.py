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
