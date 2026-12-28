"""Ausgeben: Plan, Merkliste, Wünsche, Alles – Liste und Tabelle; Tabelle laden mit Bereich und Wunschlisten."""
from conftest import add_books
from test_merkliste import ym


def setup(pg):
    pg.ev('bz.S.gam=false')
    add_books(pg, [{'id': 'p1', 'title': 'Planbuch', 'author': 'A', 'umfang': 600, **ym(pg, 1)},
                   {'id': 'm1', 'title': 'Merk Eins', 'series': 'Saga 1', 'umfang': 300, 'gift': True, **ym(pg, 2)},
                   {'id': 'm2', 'title': 'Merk Zwei', 'series': 'Saga 2', 'umfang': 300, 'gift': True, **ym(pg, 2)},
                   {'id': 'm3', 'title': 'Solo', 'umfang': 200, **ym(pg, 2)}])
    pg.ev("bz.change(()=>{['m1','m2','m3'].forEach(i=>bz.toWish(bz.find(i)))},'')")


def test_ausgabe_liste_und_tabelle(app):
    pg = app(); setup(pg)
    plan = pg.ev("bz.outList({w:'plan'})")
    assert 'Planbuch' in plan and 'Merk Eins' not in plan
    wl = pg.ev("bz.outList({w:'wish'})")
    assert '<h3>Saga</h3>' in wl and 'Einzelbücher' in wl and 'Planbuch' not in wl
    gl = pg.ev("bz.outList({w:'gift',cov:true})")
    assert 'Wunschliste' in gl and 'Merk Zwei' in gl and 'class="cv"' in gl
    csv = pg.ev("bz.outCsv({w:'all'})")
    lines = csv.split('\r\n')
    assert lines[0].lstrip('\ufeff').startswith('Bereich;Liste;Jahr')
    assert sum(l.startswith('Plan;') for l in lines) == 1
    assert sum(l.startswith('Merkliste;') for l in lines) == 3
    assert sum(l.startswith('Wunsch;;') for l in lines) == 2                     # noch auf keiner Liste
    # Auswahl im Einstellungsbereich
    pg.ev("bz.showTab('set')"); pg.ev("document.querySelector('#outd').open=true"); pg.wait_for_timeout(100)
    pg.click('#outw [data-ow=gift]')
    assert pg.ev("document.querySelector('#outw [data-ow=gift]').getAttribute('aria-pressed')") == 'true'


def test_tabelle_laden_bereich_und_wunschliste(app):
    pg = app(); setup(pg)
    csv = ('Bereich;Liste;Jahr;Monat;Titel;Autor\r\n'
           'Merkliste;;;;Planbuch;A\r\n'
           'Wunsch;Standard;;;Merk Zwei;\r\n'
           'Wunsch;Oma;;;Ganz Neu;B\r\n')
    pg.ev("t=>{bz.importCsv(t)}", csv); pg.wait_for_timeout(150)
    msg = pg.ev("document.querySelector('#cfm').textContent")
    assert 'Wunschliste (Oma)' in msg
    pg.click('#cfok'); pg.wait_for_timeout(300)
    assert pg.ev("bz.isWish(bz.find('p1'))")
    assert [l[1]['n'] for l in pg.ev('bz.glLists()')] == ['Oma']        # „Standard“ aus alten Tabellen wird keine Liste
    assert pg.ev("bz.find('m2').gift")
    oma = pg.ev("Object.keys(bz.S.gl).find(k=>bz.S.gl[k].n==='Oma')")
    assert oma
    assert pg.ev(f"bz.giftList('{oma}').map(b=>b.title)") == ['Ganz Neu']
    nb = pg.ev("bz.S.books.find(b=>b.title==='Ganz Neu')")
    assert nb['gift'] and nb['year'] == 2199
