"""Etappe 51: Eindruck-Feld beim Speichern, Darstellung (Erscheinungskalender, Meine Listen), Umbenennen/Löschen über
Drive, Tier-Filter, Drive-Schutz gegen alte App-Versionen."""
import json

import pytest
from conftest import add_books

MEHR = "document.querySelectorAll('#shc details.fmore').forEach(d => d.open = true)"
BUECHER = [{'id': 'a', 'title': 'Buch A', 'umfang': 600, 'year': 2027, 'month': 1, 'tags': ['Urlaub'], 'eindr': ['spannend', 'episch']},
           {'id': 'b', 'title': 'Buch B', 'umfang': 600, 'year': 2027, 'month': 2}]


def _sync(*pgs):
    for p in pgs:
        p.ev('bz.driveSync(false)'); p.wait_for_timeout(700)


def _zwei(app, buecher=BUECHER):
    A = app(ruhig=True); A.ev("bz.setMode('all')"); add_books(A, buecher)
    A.ev('bz.driveOn()'); A.wait_for_timeout(1000)
    B = app(ruhig=True); B.ev("bz.setMode('all')"); B.ev('bz.driveOn()'); B.wait_for_timeout(1000)
    return A, B


def _tags(p, i):
    return p.ev(f"bz.find('{i}').tags || []")


def _liste(p, n):
    return p.ev(f"(Object.entries(bz.S.ls).find(([, l]) => l.n === '{n}') || [])[0]")


def test_eingetipptes_eindruck_wort_bleibt_beim_speichern(app):
    pg = app(ruhig=True); pg.ev("bz.setMode('all')"); add_books(pg, BUECHER)
    pg.ev("bz.openSheet('a')"); pg.ev(MEHR)
    pg.fill('#f_eii', 'warmherzig, schnell')
    pg.click('#f_save'); pg.wait_for_timeout(200)
    assert pg.ev("bz.find('a').eindr") == ['spannend', 'episch', 'warmherzig', 'schnell']
    assert not pg.errors


@pytest.mark.parametrize('breite', [320, 380])
def test_darstellung_kalender_und_listen(app, breite):
    pg = app(width=breite, height=800, ruhig=True); pg.ev("bz.setMode('all')")
    add_books(pg, [{'id': 'k', 'title': 'Ein ziemlich langer Titel fuer die Darstellung', 'umfang': 600, 'year': 2027, 'month': 3,
                    'rel': '2027-03-12', 'series': 'Reihe', 'tags': ['Sommerlektuere']}])
    pg.ev("bz.showTab('series')"); pg.click('#baldalle'); pg.wait_for_timeout(200)
    r = pg.ev("""(() => { const d = document.querySelector('#sh2 .ek .bd');
        return {zeilen: d.getClientRects().length, h: d.getBoundingClientRect().height,
                fs: parseFloat(getComputedStyle(d).fontSize)} })()""")
    assert r['zeilen'] == 1 and r['h'] < r['fs'] * 2.2, r
    pg.ev("bz.closeSheet2()"); pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(150)
    pg.ev("document.getElementById('lsov').open = true; document.querySelector('.lsb').open = true"); pg.wait_for_timeout(100)
    r = pg.ev("""(() => { const l = document.querySelector('.lsbl li').getBoundingClientRect(),
        z = document.querySelector('.lsl > li').getBoundingClientRect();
        return {anteil: l.width / z.width, breit: document.documentElement.scrollWidth} })()""")
    assert r['anteil'] > .9 and r['breit'] == breite, r
    assert not pg.errors


def test_umbenennen_gewinnt_ueber_drive_und_tier_filter_wandert(app, drive):
    A, B = _zwei(app)
    B.ev("bz.change(() => { bz.find('b').tags = ['Urlaub'] }, '')")          # B: neues Buch mit dem alten Namen
    A.ev("(() => { const L = bz.neueListe('gesamt'); L.filter = {tag: 'Urlaub'}; bz.S.tiers.push(L) })()")
    A.ev("bz.showTab('wish')")
    u = _liste(A, 'Urlaub')
    A.ev(f"bz.change(() => {{ bz.S.listen().umbenennen('{u}', 'Reise'); bz.ABGLEICH.offen = true }}, '')")
    _sync(A, B, A, B)
    for p in (A, B):
        assert _tags(p, 'a') == ['Reise'] and _tags(p, 'b') == ['Reise'], (_tags(p, 'a'), _tags(p, 'b'))
        assert p.ev("Object.values(bz.S.ls).filter(l => !l.del).map(l => l.n)") == ['Reise']
        assert p.ev("bz.S.tiers.map(t => t.filter.tag)") == ['Reise']
        assert p.ev('bz.listenAbgleichen()') is False
    assert not A.errors and not B.errors


def test_loeschen_gewinnt_auch_gegen_spaeteres_umbenennen_und_undo_holt_zurueck(app, drive):
    A, B = _zwei(app)
    u = _liste(A, 'Urlaub')
    A.ev(f"bz.change(() => {{ bz.S.listen().loeschen('{u}').forEach(b => bz.markUpd && bz.markUpd(b.id, ['tags'])); bz.ABGLEICH.offen = true }}, '')")
    B.wait_for_timeout(50)
    B.ev(f"bz.change(() => {{ bz.S.listen().umbenennen('{u}', 'Reise'); bz.ABGLEICH.offen = true }}, '')")   # später als A
    _sync(B, A, B, A)
    for p in (A, B):
        assert p.ev(f"bz.S.ls['{u}'].del") is True
        assert _tags(p, 'a') == [], _tags(p, 'a')
    # bewusst zurückholen: ↶ auf A (vorher sind beide Geräte ganz fertig mit dem Abgleich)
    A.wait_for_timeout(2500); _sync(A, B)
    A.ev("bz.undo()"); A.wait_for_timeout(200)
    _sync(A, B, A)
    for p in (A, B):
        assert not p.ev(f"bz.S.ls['{u}'].del"), p.ev(f"bz.S.ls['{u}']")
        assert len(_tags(p, 'a')) == 1
    assert not A.errors and not B.errors
