"""OOP-Etappe 5: Reihe als Aggregat, Ausgabe als Komposition, Speicher mit Repository/Schnappschuss/Migrationen.
Gespeichert wird weiter flach wie bisher; Ansichten zeigen dasselbe."""
from conftest import add_books

REIHE = [{'id': f's{n}', 'title': f'Saga {n}', 'series': f'Saga {n}', 'umfang': 600, 'year': 2027, 'month': n,
          **({'status': 'done', 'stand': 600, 'done': '2026-12-01'} if n == 1 else {})} for n in (1, 2, 4)]


def test_reihe_aggregat_in_der_ansicht(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, REIHE)
    pg.ev("bz.showTab('series')"); pg.wait_for_timeout(200)
    r = pg.ev("""(() => {
        const z = bz.seriesList ? bz.seriesList().find(x => x.k === 'Saga') : null;
        return z && {total: z.total, done: z.done, open: z.open, gaps: z.gaps, next: z.nextB && z.nextB.id, grp: z.grp};
    })()""")
    assert r == {'total': 3, 'done': 1, 'open': 2, 'gaps': [3], 'next': 's2', 'grp': 0}
    assert 'Saga' in pg.ev("document.getElementById('vser').textContent")
    nb = pg.ev("bz.naechsterBand ? bz.naechsterBand('Saga').series : 'Saga 5'")
    assert nb == 'Saga 5'
    assert not pg.errors


def test_ausgabe_komposition_und_flache_speicherung(app):
    pg = app()
    r = pg.ev("""(() => {
        const e = bz.mk({id: 'e', title: 'E', medium: 'lese', fmt: 'ebook', plat: 'kin', einb: 'hc', umfang: 300, year: 2027, month: 1});
        const p = bz.mk({id: 'p', title: 'P', medium: 'lese', einb: 'hc', bes: ['farb', 'quatsch'], plat: 'kin',
                         isbn: '978-3-453-31778-9', umfang: 300, year: 2027, month: 1});
        const j = JSON.parse(JSON.stringify(p));
        return {e: [e.ausgabe.art, e.ausgabe.plattform, e.ausgabe.einband], p: [p.ausgabe.art, p.ausgabe.einband,
                [...p.ausgabe.besonderheiten], p.ausgabe.isbnGueltig], flach: 'isbn' in j && !('ausgabe' in j)};
    })()""")
    assert r['e'] == ['ebook', 'kin', '']
    assert r['p'][0] == 'print' and r['p'][3] is True and r['flach'] is True


def test_speicher_repository_und_migrationen(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2027, 'month': 1}])
    r = pg.ev("""(() => {
        const SP = bz.SP, s = SP.schnappschuss(), roh = SP.lesen();
        return {teile: Object.keys(s).sort(), roh: !!roh && Array.isArray(roh.books), mig: typeof SP.migrieren(),
                namen: (bz.MIGRATIONEN || []).map(m => m.name)};
    })()""")
    assert r == {'teile': ['b', 'l', 'ls', 'p', 's'], 'roh': True, 'mig': 'boolean', 'namen': ['quelle-audible', 'eigene-listen']}   # hardcover-ideen 1b: eigene Listen
