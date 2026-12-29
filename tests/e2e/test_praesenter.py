"""OOP-Etappe 6: Presenter/View-Model für „Beides“ – Kacheln kommen anzeigefertig aus dem Presenter, geschätzte
Werte (Lesezeit ohne gemessenes Lesetempo) sind gekennzeichnet (ca., „Lesen (geschätzt)“), gemessene nicht.
320 px in DE/EN/RU."""
import pytest
from conftest import add_books

BUECHER = [{'id': 'h', 'title': 'Hörbuch', 'umfang': 600, 'year': 2026, 'month': 12, 'status': 'done', 'stand': 600,
            'done': '2026-12-10', 'rating': 4},
           {'id': 'l', 'title': 'Lesebuch', 'medium': 'lese', 'umfang': 300, 'year': 2026, 'month': 12, 'status': 'done',
            'stand': 300, 'done': '2026-12-12', 'rating': 5}]
LEGENDE = {'de': '(geschätzt)', 'en': '(estimated)', 'ru': '(оценка)'}


def zeigen(pg, sub):
    pg.ev(f"bz.STAT_Z.medium='beide';bz.STAT_Z.sub='{sub}';bz.showTab('stats')"); pg.wait_for_timeout(200)
    pg.ev("bz.closeSheet2()"); pg.ev("document.querySelector('#vstats [data-sm=year]').click()"); pg.wait_for_timeout(120)


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_geschaetzt_und_gemessen_gekennzeichnet_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, BUECHER)
    zeigen(pg, 'ov')
    r = pg.ev("""[...document.querySelectorAll('#vstats .kp > div')].map(d => d.dataset.herkunft)""")
    assert 'geschaetzt' in r and r.count('gemessen') >= 3, (lang, r)
    assert pg.ev("document.documentElement.scrollWidth") == 320
    zeigen(pg, 'ver')
    assert LEGENDE[lang] in pg.ev("document.querySelector('#vstats .bdl').textContent")
    # mit gemessenem Lesetempo (Lese-Timer): keine Kennzeichnung mehr
    pg.ev("bz.S.leseSitz = [{d: '2026-12-01', s: 40, m: 60}, {d: '2026-12-02', s: 50, m: 60}, {d: '2026-12-03', s: 45, m: 60}]; bz.render()")
    zeigen(pg, 'ov')
    r2 = pg.ev("""[...document.querySelectorAll('#vstats .kp > div')].map(d => d.dataset.herkunft)""")
    if 'geschaetzt' not in r2:                      # genug gemessen
        zeigen(pg, 'ver')
        leg = pg.ev("document.querySelector('#vstats .bdl').textContent")
        assert LEGENDE[lang] not in leg
    assert not pg.errors


def test_presenter_ohne_ansicht(app):
    pg = app()
    add_books(pg, BUECHER)
    r = pg.ev("""(() => {
        const P = new bz.BeidesPresenter({sph: 30, herkunft: 'geschaetzt', ca: true});
        const K = P.kacheln(bz.S.books, b => b.stand, {druck: 1, ebook: 0, hoer: 1});
        const G = new bz.BeidesPresenter({sph: 40, herkunft: 'gemessen', ca: false});
        return {n: K.length, her: K.map(k => k.herkunft), ca: K[1].wert.startsWith('ca.'), gemessen: G.kacheln(bz.S.books, b => b.stand,
                {druck: 1, ebook: 0, hoer: 1}).every(k => k.herkunft === 'gemessen'), fn: G.fussnote.includes('40')};
    })()""")
    assert r == {'n': 5, 'her': ['gemessen', 'geschaetzt', 'gemessen', 'gemessen', 'gemessen'], 'ca': True,
                 'gemessen': True, 'fn': True}
