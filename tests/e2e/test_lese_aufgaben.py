"""Etappe 14b: Monatsaufgaben für Hören, Lesen oder beides."""
from conftest import add_books
from test_merkliste import ym


def _mix(pg):
    add_books(pg, [{'id': 'h1', 'title': 'Hörbuch', 'umfang': 600, **ym(pg, 0)},
                   {'id': 'l1', 'title': 'Roman', 'medium': 'lese', 'umfang': 400, 'stand': 50, 'status': 'run', **ym(pg, 0)}])


def test_ohne_lesen_immer_hoeren(app):
    pg = app()
    add_books(pg, [{'id': 'h1', 'title': 'Hörbuch', 'umfang': 600, **ym(pg, 0)}])
    pg.ev("void (bz.S.qMed = 'lese')")
    assert pg.ev("bz.qMedWahl()") == 'hoer'
    q = pg.ev("bz.qCreate(bz.curK())")
    assert all(pg.ev(f"bz.qMedOf('{x['t']}')") in ('', 'hoer') for x in q['a'] + q['off'])


def test_nur_lesen(app):
    pg = app()
    _mix(pg)
    pg.ev("void (bz.S.qMed = 'lese')")
    q = pg.ev("bz.qCreate(bz.curK())")
    ts = [x['t'] for x in q['a'] + q['off']]
    assert all(pg.ev(f"bz.qMedOf('{t}')") in ('', 'lese') for t in ts)
    assert q['ids'] == ['l1']                 # Monatsplan nur mit der Lese-Spur
    assert q['med'] == 'lese' and 'avgL' in q


def test_beides_gemischt_hoechstens_eine_menge_je_medium(app):
    pg = app()
    _mix(pg)
    pg.ev("void (bz.S.qMed = 'beide')")
    for k in range(12):                        # verschiedene Monate = verschiedene Ziehungen
        q = pg.ev(f"bz.qCreate(bz.curK() + {k})")
        sec = q['a'][1]['t']
        if pg.ev(f"!!bz.QT['{sec}'].m"):
            m = pg.ev(f"bz.qMedOf('{sec}')")
            assert not any(pg.ev(f"!!bz.QT['{o['t']}'].m && bz.qMedOf('{o['t']}') === '{m}'") for o in q['off'])
    q = pg.ev("bz.qCreate(bz.curK())")
    assert set(q['ids']) == {'h1', 'l1'}


def test_lese_aufgabe_bewerten(app):
    pg = app()
    _mix(pg)
    td = pg.ev('bz.today()')
    pg.ev(f"void (bz.S.leseLog = {{'{td}': 45}})")
    q = pg.ev("(() => { const q = bz.qCreate(bz.curK()); q.avgL = 10; return q })()")
    pg.ev(f"window.__q = {__import__('json').dumps(q)}")
    T = pg.ev("bz.qTarget(window.__q, 'lpg', 1)")
    e = pg.ev("bz.qEval(window.__q, bz.curK(), {t: 'lpg', l: 1})")
    assert e['txt'] == f'45 / {T} Seiten'
    assert pg.ev("bz.qLab(window.__q, {t: 'ldays', l: 1})").startswith('An ')
    assert pg.ev("bz.qEval(window.__q, bz.curK(), {t: 'llong', l: 1}).txt") == 'bester Tag 45 Seiten'
