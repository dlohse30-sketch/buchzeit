""".44: Fachklasse Hinweise (aus der Bibliothek gelöst), Ereignisse zwischen den Bereichen, CSS-Vorsätze
tier-/tour-. Es gibt keine neuen Funktionen: alte Sicherungen und Drive-Stände müssen unverändert passen."""
from conftest import add_books


def test_hinweise_ist_eigene_klasse_und_speichert_wie_bisher(app):
    pg = app()
    r = pg.ev("""(() => {
        const S = bz.S, h = S.hint;
        h.sicherungGemacht(); h.ersteSchritteAusblenden(); h.miniGesehen('stats'); h.miniGesehen('stats');
        const j = JSON.parse(JSON.stringify(S.extras()));
        return {klasse: h instanceof bz.Hinweise, bk: j.hint.bk, fs: j.hint.fs, tp: j.hint.tp,
                methodenWeg: typeof S.tourFaellig === 'undefined' && typeof S.minisAn === 'undefined',
                keineFunktionen: Object.values(j.hint).every(v => typeof v !== 'function')};
    })()""")
    assert r == {'klasse': True, 'bk': 1, 'fs': 1, 'tp': ['stats'], 'methodenWeg': True, 'keineFunktionen': True}


def test_alter_stand_wird_uebernommen_und_zusammengefuehrt(app):
    pg = app()
    r = pg.ev("""(() => {
        const h = new bz.Hinweise({more: 1, drv: 'later', bk: 0, vt: '2026-12-01|2026-12-03', tp: ['tier'], tour: 1,
                                   fh: {fab: 2}, mt: 0, mtT: 5});
        const a = {more: h.more, drv: h.drv, vt: h.vt, tp: h.tp, tour: h.tour, fh: h.fh, an: h.minisAn};
        h.zusammen({drv: 'done', bk: 1, tp: ['stats'], tour: 2, fh: {fab: 1, buch: 1}, mt: 1, mtT: 9});
        return {a, b: {drv: h.drv, bk: h.bk, tp: h.tp, tour: h.tour, fh: h.fh, an: h.minisAn}};
    })()""")
    assert r['a'] == {'more': 1, 'drv': 'later', 'vt': '2026-12-01|2026-12-03', 'tp': ['tier'], 'tour': 1,
                      'fh': {'fab': 2}, 'an': False}
    assert r['b'] == {'drv': 'done', 'bk': 1, 'tp': ['tier', 'stats'], 'tour': 2, 'fh': {'fab': 2, 'buch': 1}, 'an': True}


def test_bibliothek_laedt_hinweise_als_klasse(app):
    pg = app()
    r = pg.ev("""(() => {
        bz.S.laden({hint: {more: 1, ser: 1, drv: 'done', bk: 1, tour: 2, tp: ['ach']}});
        return {k: bz.S.hint instanceof bz.Hinweise, more: bz.S.hint.more, tour: bz.S.hint.tour,
                faellig: bz.S.hint.tourFaellig(2, true), gesehen: bz.S.hint.istGesehen('ach')};
    })()""")
    assert r == {'k': True, 'more': 1, 'tour': 2, 'faellig': False, 'gesehen': True}


def test_ereignisse_haben_zuhoerer_und_abhaken_meldet(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2027, 'month': 1}])
    n = pg.ev("['BuchAbgehaktEvent','BuchFertigEvent','ModusErweitertEvent','AnsichtGezeigtEvent','EinrichtungFertigEvent'].map(e => bz.EREIGNISSE.anzahl(bz.EV[e]))")
    assert all(x >= 1 for x in n)
    pg.ev("window.__ab=[]; bz.EREIGNISSE.an(bz.EV.BuchAbgehaktEvent, e => window.__ab.push([e.bookId, e.medium, e.datum.length])); 0")
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(200)
    pg.ev("document.querySelector('#list [data-id=a] [data-ck]').click()"); pg.wait_for_timeout(300)
    assert pg.ev("window.__ab") == [['a', 'hoer', 10]]
    # die Tier-Listen hören zu: Meldung mit „Einordnen“
    assert pg.ev("document.querySelector('#tact') && document.querySelector('#tact').textContent") == 'Einordnen'
    # wieder öffnen meldet nichts
    pg.ev("document.querySelector('#list [data-id=a] [data-ck]').click()"); pg.wait_for_timeout(300)
    assert len(pg.ev("window.__ab")) == 1


def test_fehler_eines_zuhoerers_haelt_andere_nicht_auf(app):
    pg = app()
    r = pg.ev("""(() => {
        const A = bz.EV.AnsichtGezeigtEvent, l = [];
        const weg1 = bz.EREIGNISSE.an(A, () => { throw new Error('x'); });
        const weg2 = bz.EREIGNISSE.an(A, e => l.push(e.tab));
        bz.EREIGNISSE.melden(new A('test')); weg1(); weg2();
        bz.EREIGNISSE.melden(new A('test'));
        return l;
    })()""")
    assert r == ['test']


def test_css_vorsaetze_tier_und_tour(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2026, 'month': 12, 'status': 'done',
                    'stand': 600, 'done': '2026-12-01', 'rating': 5}])
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(200)
    pg.ev("document.querySelector('[data-ssub=tier]').click()"); pg.wait_for_timeout(200)
    assert pg.ev("!!document.querySelector('#vstats .tier-vorlagen .tier-vorlage')")
    pg.ev("document.querySelector('[data-tvl=gesamt]').click()"); pg.wait_for_timeout(300)
    pg.click('#sh2 [data-tzeit=jahr]'); pg.wait_for_timeout(200)
    r = pg.ev("""(() => {
        const z = document.querySelector('.tier-raster .tier-zeile'), s = z && getComputedStyle(z);
        const alt = ['tzeile','tlab','tits','tit','tpick','tvl','tlists','fhint','tourbox','tourn']
            .filter(c => document.getElementsByClassName(c).length);
        return {flex: s && s.display, alt, box: !!document.querySelector('#vset .tour-box')};
    })()""")
    assert r == {'flex': 'flex', 'alt': [], 'box': True}
