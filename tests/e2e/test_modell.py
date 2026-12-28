"""Datenmodell (Etappe 1 Objektorientierung): Bücher sind Book-Objekte, JSON bleibt gleich, alte Funktionen = Methoden."""
from conftest import add_books
from test_merkliste import ym


def test_buecher_sind_book_objekte(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'min': 600, 'heard': 100, 'status': 'run', **ym(pg, 0)},
                   {'id': 'b', 'title': 'Momo', 'min': 300, 'status': 'done', 'heard': 300, 'giftFrom': 'Oma', **ym(pg, 0)}])
    assert pg.ev("hp.S.books.length>0 && hp.S.books.every(b=>b instanceof hp.Book)")
    # einfaches Objekt hinzufügen: nach change() ist es ein Book
    pg.ev("hp.change(()=>hp.S.books.push({...hp.mk({title:'Neu',min:60}), id:'n'}),'x')")
    assert pg.ev("hp.find('n') instanceof hp.Book")
    a = pg.ev("hp.find('a')")
    assert pg.ev("JSON.stringify(hp.find('a'))") == pg.ev("JSON.stringify({...hp.find('a')})")   # keine zusätzlichen Felder
    assert pg.ev("Object.keys(hp.mk({}))")[:3] == ['id', 'title', 'author']
    assert pg.ev("[hp.find('a').heardMin(), hp.find('a').remaining(), hp.find('a').isOpen(), hp.find('a').isWish()]") == [100, 500, True, False]
    assert pg.ev("[hp.find('b').isGot(), hp.find('b').canTell(), hp.find('a').canTell()]") == [True, True, False]
    # alte Funktionen geben dasselbe – auch für einfache Kopien
    assert pg.ev("hp.S.books.every(b=>{const c={...b};return hp.heardOf(c)===b.heardMin()&&hp.rem(c)===b.remaining()&&hp.isOpen(c)===b.isOpen()&&hp.isWish(c)===b.isWish()})")
    assert a['title'] == 'Elantris'


def test_laden_aus_json_ergibt_book(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'min': 600, **ym(pg, 0)}])
    pg.reload(); pg.wait_for_function('window.hp && hp.S.books.length')
    assert pg.ev("hp.S.books.every(b=>b instanceof hp.Book)")


def test_wunschliste_klasse(app):
    pg = app()
    add_books(pg, [{'id': 'w1', 'title': 'Wunsch 1', 'min': 300, 'gift': True, **ym(pg, 1)},
                   {'id': 'w2', 'title': 'Wunsch 2', 'min': 300, 'gift': True, **ym(pg, 2)}])
    # einfaches Objekt wie aus einer alten Sicherung: wird beim Zugriff zur Klasse
    pg.ev("hp.S.gl={a:{n:'Oma',o:[],i:['w1'],x:[],sh:'',t:1}}")
    assert pg.ev("hp.glLists().every(([,l])=>l instanceof hp.Wunschliste)")
    l = "hp.glLists()[0][1]"
    assert pg.ev(f"[{l}.has('w1'),{l}.has('w2'),{l}.isSent()]") == [True, False, False]
    pg.ev(f"{l}.add('w2').markSent('2026-12-27')")
    assert pg.ev(f"[{l}.i,{l}.sh,{l}.t>1]") == [['w1', 'w2'], '2026-12-27', True]
    pg.ev(f"{l}.remove('w1').setOrder(['w2'])")
    assert pg.ev(f"[{l}.i,{l}.o]") == [['w2'], ['w2']]
    # JSON wie bisher: gleiche Felder, del nur bei gelöschten Listen
    assert pg.ev("Object.keys(hp.Wunschliste.neu('X'))") == ['n', 'o', 'x', 'i', 'sh', 't']
    assert pg.ev("hp.Wunschliste.geloescht('X').del") is True
    assert pg.ev("JSON.stringify(hp.glLists()[0][1])") == pg.ev("JSON.stringify({...hp.glLists()[0][1]})")


def test_bibliothek(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'min': 600, **ym(pg, 0)},
                   {'id': 'w', 'title': 'Merk', 'min': 60, 'year': 2199, 'month': 12, 'pinned': True}])
    assert pg.ev("hp.S instanceof hp.Bibliothek")
    assert pg.ev("hp.S.find('a').title") == 'Elantris' and pg.ev("hp.S.wishList().map(b=>b.id)") == ['w']
    # gespeicherte Felder wie bisher (Sicherung, Drive)
    assert pg.ev("Object.keys(hp.S.extras())") == ['log', 'recap', 'spoQ', 'defSrc', 'cred', 'srcMig', 'onb', 'ui', 'uiT', 'uiAt', 'onbAt', 'hint', 'ach', 'gam', 'qst', 'gpz', 'spoDay', 'serSt', 'gap', 'fill', 'cpz', 'spdH', 'gopt', 'thg', 'gl', 'glCur', 'pcov', 'tellAsk', 'logFix']
    assert pg.ev("Object.keys(hp.S.tempo())") == ['paceWin', 'pm', 'corr', 'perDay', 'goal', 'seas']
    # Zusammenführen: jüngere Änderung gewinnt, ungültige Werte werden verworfen
    pg.ev("hp.S.laden({serSt:{X:{st:'pause',t:5}}, spoQ:999, gl:{l1:{n:'Oma',i:['a'],t:3}}})")
    pg.ev("hp.S.laden({serSt:{X:{st:'end',t:2}}})")
    assert pg.ev("[hp.S.serState('X'), hp.S.spoQ, hp.S.gl.l1 instanceof hp.Wunschliste]") == ['pause', 12, True]
    pg.ev("hp.S.entfernen(b=>b.id==='w')")
    assert pg.ev("hp.S.books.map(b=>b.id)") == ['a']
    pg.ev("hp.S.speed=1.5; hp.S.zuruecksetzen()")
    assert pg.ev("[hp.S.books.length, hp.S.speed, hp.S instanceof hp.Bibliothek, Object.keys(hp.S.gl).length]") == [0, 1, True, 0]
