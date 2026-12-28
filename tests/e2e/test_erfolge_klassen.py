"""Etappe 9: Stufen, Abzeichen und Aufgaben als Klassen; Einheiten und Lesezeit über das Medium."""
from conftest import add_books
from test_merkliste import ym


def test_stufen(app):
    pg = app()
    assert pg.ev("hp.STUFEN instanceof hp.Stufen && hp.STUFEN.anzahl") == 15
    s = pg.ev("hp.STUFEN.von(120)")
    assert s['n'] == 4 and s['name'] == 'Kopfhörer-Stammgast' and s['nextName'] == 'Geschichtenfreund'
    assert abs(s['p'] - 0.2) < 1e-9
    assert pg.ev("hp.STUFEN.von(9999)")['to'] is None
    # eigene Leiter, z. B. später fürs Lesen
    assert pg.ev("new hp.Stufen([[0,'A'],[10,'B']]).von(10).name") == 'B'


def test_abzeichen_sind_objekte(app):
    pg = app()
    add_books(pg, [{'id': f'b{i}', 'title': f'Buch {i}', 'umfang': 600, 'status': 'done', 'stand': 600,
                    'done': pg.ev('hp.today()'), **ym(pg, 0)} for i in range(3)])
    assert pg.ev("hp.achAll().every(a => a instanceof hp.Abzeichen)")
    a = pg.ev("(() => { const a = hp.achAll().find(x => x.id === 'h25'); return [a.name, a.kategorie, a.erreicht, a.nah] })()")
    assert a == ['25 Stunden', 'Ausdauer', True, False]
    b = pg.ev("(() => { const a = hp.achAll().find(x => x.id === 'b10'); return [a.erreicht, a.nah, Math.round(a.p*10)] })()")
    assert b == [False, True, 3]
    # gespeicherte Form bleibt gleich
    assert set(pg.ev("Object.keys(JSON.parse(JSON.stringify(hp.achAll()[0])))")) == {'id', 'cat', 't', 'x', 'ok', 'p', 'pt'}


def test_aufgaben_als_objekte(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)}])
    pg.ev("hp.questEnsure()")
    r = pg.ev("""(() => { const q = hp.questEnsure(), T = hp.aufgabenVon(q);
        return T.map(x => [x instanceof hp.Aufgabe, x.text() === hp.qLab(q, x), JSON.stringify(x.bewerten(hp.curK())) === JSON.stringify(hp.qEval(q, hp.curK(), x)), x.ziel() === hp.qTarget(q, x.t, x.l)]) })()""")
    assert len(r) >= 2 and all(all(x) for x in r)
    assert pg.ev("new hp.Aufgabe({v:2, avg:60, per:30, sh:0.5}, {t:'hrs', l:1}).text()").endswith('Std. hören')


def test_einheiten_und_lesezeit(app):
    pg = app()
    assert pg.ev("[hp.MEDIEN.hoer.verb, hp.MEDIEN.lese.verb]") == ['hören', 'lesen']
    # Hören: Minuten ÷ Geschwindigkeit; Lesen: Seiten ÷ Seiten pro Stunde
    assert pg.ev("hp.Book.prototype.dauer.call({umfang: 600, stand: 0, medium: 'hoer'}, {speed: 1.5})") == 400
    assert pg.ev("hp.Book.prototype.dauer.call({umfang: 400, stand: 0, medium: 'lese'}, {sph: 50})") == 480
    assert pg.ev("hp.Book.prototype.dauer.call({umfang: 400, stand: 100, status: 'run', medium: 'lese'}, {sph: 50}, true)") == 360
    assert pg.ev("hp.Book.prototype.dauer.call({umfang: 40, medium: 'lese'})") == 60   # übliches Tempo 40 S./Std.
    # die Bibliothek nimmt ihr eigenes Tempo
    pg.ev("void (hp.S.speed = 2, hp.S.leseTempo.sph = 30)")
    assert pg.ev("[hp.S.dauerVon({umfang: 120, medium: 'hoer'}), hp.S.dauerVon({umfang: 60, medium: 'lese'})]") == [60, 120]
    # Lesetempo wird geladen und begrenzt
    pg.ev("hp.S.ladeTempo({sph: 55}, 'lese')")
    assert pg.ev("hp.S.leseTempo.sph") == 55
    pg.ev("hp.S.ladeTempo({sph: 9999}, 'lese')")
    assert pg.ev("hp.S.leseTempo.sph") == 55
