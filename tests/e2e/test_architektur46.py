""".46: Fenster als Klassen, DatenAustausch (Importe/Exporte gebündelt), Speicher (Gerätespeicher,
Bildspeicher, Rückgängig-Verlauf, „noch nicht abgeglichen“) getrennt von der Fachlogik. Keine neuen Funktionen:
gespeicherte Daten und Schlüssel bleiben gleich, ↶ verhält sich wie vorher."""
from conftest import add_books


def test_speicher_buendelt_die_datenhaltung(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2027, 'month': 1}])
    r = pg.ev("""(() => {
        const sp = bz.SP, roh = JSON.parse(localStorage.getItem('buchzeit.v1'));
        return {teile: !!(sp.geraet && sp.verlauf && sp.abgleich), buch: roh.books.some(b => b.id === 'a'),
                dirtyFeld: 'dirty' in roh, verlauf: sp.verlauf.anzahl >= 1, keinV: !('setDirty' in bz.V)};
    })()""")
    assert r == {'teile': True, 'buch': True, 'dirtyFeld': True, 'verlauf': True, 'keinV': True}


def test_rueckgaengig_ueber_den_verlauf(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2027, 'month': 1}])
    n0 = pg.ev("bz.SP.verlauf.anzahl")
    pg.ev("bz.change(() => { bz.find('a').title = 'Beta'; }, 'x')")
    assert pg.ev("bz.find('a').title") == 'Beta' and pg.ev("bz.SP.verlauf.anzahl") == n0 + 1
    pg.ev("bz.undo()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.find('a').title") == 'Alpha' and pg.ev("bz.SP.verlauf.anzahl") == n0
    assert pg.ev("JSON.parse(localStorage.getItem('buchzeit.v1')).books.find(b => b.id === 'a').title") == 'Alpha'
    # der ↶-Knopf ist gesperrt, wenn nichts mehr zurückgeht
    pg.ev("while (bz.SP.verlauf.anzahl) bz.undo()"); pg.wait_for_timeout(100)
    assert pg.ev("document.getElementById('undo').disabled") is True


def test_voller_speicher_wird_gemeldet(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    pg.ev("""window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v) {
        if (k === 'buchzeit.v1') throw new DOMException('voll', 'QuotaExceededError'); return window.__set.call(this, k, v); }; 0""")
    assert pg.ev("bz.SP.saveLocal()") is False
    pg.wait_for_timeout(100)
    assert pg.ev("!document.getElementById('cf').classList.contains('hide')")
    pg.ev("Storage.prototype.setItem = window.__set; document.getElementById('cfok').click()")
    assert pg.ev("bz.SP.saveLocal()") is True


def test_datenaustausch_wege(app):
    pg = app()
    r = pg.ev("""(() => {
        const D = bz.DATEN, f = (n, t) => new File(['x'], n, {type: t});
        return {imp: D.importe.map(w => w.art), exp: D.exporte.map(w => w.art),
            bild: (D.wegFuer(f('a.png', 'image/png')) || {}).art, csv: (D.wegFuer(f('gr.csv', 'text/csv')) || {}).art,
            zip: (D.wegFuer(f('my_spotify_data.zip', 'application/zip')) || {}).art, nix: D.wegFuer(f('a.pdf', 'application/pdf')),
            name: D.exporte[1].name('wish')};
    })()""")
    assert r['imp'] == ['screenshot', 'tabelle', 'spotify-zip'] and r['exp'] == ['druckliste', 'tabelle']
    assert (r['bild'], r['csv'], r['zip'], r['nix']) == ('screenshot', 'tabelle', 'spotify-zip', None)
    assert r['name'].startswith('buchzeit-merkliste-tabelle-') and r['name'].endswith('.csv')


def test_fenster_sind_objekte(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2027, 'month': 1, 'status': 'run', 'stand': 60}])
    pg.ev("bz.openStand('a')"); pg.wait_for_timeout(150)
    assert pg.ev("bz.V.stand && bz.V.stand.constructor.name") == 'StandFenster' and pg.ev("bz.V.stand.id") == 'a'
    pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.V.stand") is None
    pg.click('#fab'); pg.wait_for_timeout(150)
    assert pg.ev("bz.V.fab && bz.V.fab.constructor.name") == 'HinzufuegenFenster'
    pg.ev("bz.closeSheet2()")
    pg.ev("document.getElementById('replanb').click()"); pg.wait_for_timeout(200)
    r = pg.ev("({k: bz.V.rp && bz.V.rp.constructor.name, ge: bz.V.rp.geaendert(), x: bz.V.rp.x instanceof Set})")
    assert r == {'k': 'UmplanenFenster', 'ge': False, 'x': True}
    pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.V.rp") is None
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(150)
    assert pg.ev("bz.draft && bz.draft.title") == 'Alpha'
    pg.ev("bz.closeSheet()")
    assert pg.ev("bz.draft") is None
    assert not pg.errors
