"""Datenmodell (Etappe 1 Objektorientierung): Bücher sind Book-Objekte, JSON bleibt gleich, alte Funktionen = Methoden."""
from conftest import add_books
from test_merkliste import ym


def test_buecher_sind_book_objekte(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, 'stand': 100, 'status': 'run', **ym(pg, 0)},
                   {'id': 'b', 'title': 'Momo', 'umfang': 300, 'status': 'done', 'stand': 300, 'giftFrom': 'Oma', **ym(pg, 0)}])
    assert pg.ev("hp.S.books.length>0 && hp.S.books.every(b=>b instanceof hp.Book)")
    # einfaches Objekt hinzufügen: nach change() ist es ein Book
    pg.ev("hp.change(()=>hp.S.books.push({...hp.mk({title:'Neu',umfang:60}), id:'n'}),'x')")
    assert pg.ev("hp.find('n') instanceof hp.Book")
    a = pg.ev("hp.find('a')")
    assert pg.ev("JSON.stringify(hp.find('a'))") == pg.ev("JSON.stringify({...hp.find('a')})")   # keine zusätzlichen Felder
    assert pg.ev("Object.keys(hp.mk({}))")[:3] == ['id', 'title', 'author']
    assert pg.ev("[hp.find('a').fortschritt(), hp.find('a').rest(), hp.find('a').isOpen(), hp.find('a').isWish()]") == [100, 500, True, False]
    assert pg.ev("[hp.find('b').isGot(), hp.find('b').canTell(), hp.find('a').canTell()]") == [True, True, False]
    # alte Funktionen geben dasselbe – auch für einfache Kopien
    assert pg.ev("hp.S.books.every(b=>{const c={...b};return hp.heardOf(c)===b.fortschritt()&&hp.rem(c)===b.rest()&&hp.isOpen(c)===b.isOpen()&&hp.isWish(c)===b.isWish()})")
    assert a['title'] == 'Elantris'


def test_laden_aus_json_ergibt_book(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)}])
    pg.reload(); pg.wait_for_function('window.hp && hp.S.books.length')
    assert pg.ev("hp.S.books.every(b=>b instanceof hp.Book)")


def test_wunschliste_klasse(app):
    pg = app()
    add_books(pg, [{'id': 'w1', 'title': 'Wunsch 1', 'umfang': 300, 'gift': True, **ym(pg, 1)},
                   {'id': 'w2', 'title': 'Wunsch 2', 'umfang': 300, 'gift': True, **ym(pg, 2)}])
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
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)},
                   {'id': 'w', 'title': 'Merk', 'umfang': 60, 'year': 2199, 'month': 12, 'pinned': True}])
    assert pg.ev("hp.S instanceof hp.Bibliothek")
    assert pg.ev("hp.S.find('a').title") == 'Elantris' and pg.ev("hp.S.wishList().map(b=>b.id)") == ['w']
    # gespeicherte Felder wie bisher (Sicherung, Drive)
    assert pg.ev("Object.keys(hp.S.extras())") == ['log', 'recap', 'spoQ', 'defSrc', 'cred', 'srcMig', 'onb', 'ui', 'uiT', 'uiAt', 'onbAt', 'hint', 'ach', 'gam', 'qst', 'gpz', 'spoDay', 'serSt', 'gap', 'fill', 'cpz', 'spdH', 'gopt', 'thg', 'gl', 'glCur', 'pcov', 'tellAsk', 'logFix', 'leseTempo']
    assert pg.ev("Object.keys(hp.S.tempo())") == ['paceWin', 'pm', 'corr', 'perDay', 'goal', 'seas']
    # Zusammenführen: jüngere Änderung gewinnt, ungültige Werte werden verworfen
    pg.ev("hp.S.laden({serSt:{X:{st:'pause',t:5}}, spoQ:999, gl:{l1:{n:'Oma',i:['a'],t:3}}})")
    pg.ev("hp.S.laden({serSt:{X:{st:'end',t:2}}})")
    assert pg.ev("[hp.S.serState('X'), hp.S.spoQ, hp.S.gl.l1 instanceof hp.Wunschliste]") == ['pause', 12, True]
    pg.ev("hp.S.entfernen(b=>b.id==='w')")
    assert pg.ev("hp.S.books.map(b=>b.id)") == ['a']
    pg.ev("hp.S.speed=1.5; hp.S.zuruecksetzen()")
    assert pg.ev("[hp.S.books.length, hp.S.speed, hp.S instanceof hp.Bibliothek, Object.keys(hp.S.gl).length]") == [0, 1, True, 0]


def test_medium_hoeren_und_lesen(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, 'stand': 90, **ym(pg, 0)},
                   {'id': 'l', 'title': 'Der Name des Windes', 'medium': 'lese', 'umfang': 860, 'stand': 120, **ym(pg, 0)}])
    # alte Daten ohne Feld: Hören
    assert pg.ev("hp.mk({title:'x'}).medium") == 'hoer' and pg.ev("hp.mk({medium:'quatsch'}).medium") == 'hoer'
    a, l = "hp.find('a')", "hp.find('l')"
    assert pg.ev(f"[{a}.med().id, {a}.einheit(), {a}.umfang, {a}.fortschritt(), {a}.rest(), {a}.menge(600), {a}.menge(45)]") == ['hoer', 'Min.', 600, 90, 510, '10 Std.', '45 Min.']
    assert pg.ev(f"[{l}.med().id, {l}.med().icon, {l}.einheit(), {l}.fortschritt(), {l}.rest(), {l}.menge(1240)]") == ['lese', '📖', 'S.', 120, 740, '1.240 S.']
    # bleibt beim Speichern und Neuladen erhalten
    pg.reload(); pg.wait_for_function('window.hp && hp.S.books.length')
    assert pg.ev("hp.find('l').medium") == 'lese'
    # Tempo je Medium: Hören = bisherige Felder, Lesen eigene Grenzen
    assert pg.ev("hp.S.tempoVon('hoer') === hp.S") and pg.ev("hp.S.tempoVon('lese').perDay") == 30
    pg.ev("hp.S.ladeTempo({perDay: 42}, 'lese'); hp.S.ladeTempo({perDay: 5}, 'hoer')")
    assert pg.ev("[hp.S.leseTempo.perDay, hp.S.perDay]") == [40, 90]   # Lesen: 5er-Schritte; Hören: unter 15 Min. ungültig
    pg.ev("hp.S.laden({leseTempo:{perDay:60, pm:'own'}})")
    assert pg.ev("[hp.S.leseTempo.perDay, hp.S.leseTempo.pm]") == [60, 'own']


def test_altes_format_min_heard_wird_uebernommen(app):
    pg = app()
    # Sicherung/Gerätespeicher aus Format 3: min und heard
    assert pg.ev("[hp.mk({min: 600, heard: 90}).umfang, hp.mk({min: 600, heard: 90}).stand]") == [600, 90]
    assert pg.ev("'min' in hp.mk({min: 5}) || 'heard' in hp.mk({heard: 5})") is False   # nur noch die neuen Namen
    pg.ev("""localStorage.setItem(hp.LS, JSON.stringify({books:[{id:'a',title:'Alt',min:300,heard:60,status:'run',year:2027,month:1}],
        speed:1, pend:[['a','upd',['heard','min']]]}))""")
    pg.reload(); pg.wait_for_function('window.hp && hp.S.books.length')
    assert pg.ev("[hp.find('a').umfang, hp.find('a').stand, hp.find('a').fortschritt()]") == [300, 60, 60]
    f = pg.ev("[...hp.pf.get('a')]")
    assert 'stand' in f and 'umfang' in f and 'heard' not in f and 'min' not in f
    pg.ev("hp.change(()=>{},'')")
    assert '"umfang":300' in pg.ev("localStorage.getItem(hp.LS)") and '"min"' not in pg.ev("localStorage.getItem(hp.LS)")


def test_aufraeumen_alter_name_hoerplan(app, drive):
    """Reste vom alten Namen (Hörplan) werden entfernt – aber nur, wenn der neue Stand da ist."""
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)}])
    pg.ev("localStorage.setItem('hoerplan.v1','{}'); localStorage.setItem('hpDrive','1'); localStorage.setItem('hoerplan.seen','x')")
    pg.reload(); pg.wait_for_function('window.hp && hp.S.books.length')
    assert pg.ev("['hoerplan.v1','hpDrive','hoerplan.seen'].map(k=>localStorage.getItem(k))") == [None, None, None]
    assert pg.ev("hp.find('a').title") == 'Elantris'                    # neuer Stand unverändert
    # ohne neuen Stand bleibt der alte liegen (nichts löschen, was noch gebraucht wird)
    assert pg.ev("localStorage.removeItem('buchzeit.v1'); localStorage.setItem('hoerplan.v1','{}'); hp.aufraeumen()") == 0
    assert pg.ev("localStorage.getItem('hoerplan.v1')") == '{}'
    # alte Drive-Dateien: nach erfolgreichem Abgleich endgültig gelöscht, die neue bleibt
    drive.files['F3'] = '{"app":"hoerplan","books":[]}'; drive.files['F4'] = '{"c":{}}'
    pg.ev("localStorage.removeItem('hoerplan.v1'); hp.change(()=>{},'')")
    pg.ev('hp.driveOn()'); pg.wait_for_timeout(1500)
    assert pg.ev('hp.DRV.st') == 'ok' and drive.data('F1')['app'] == 'buchzeit'
    assert 'F3' not in drive.files and 'F4' not in drive.files
    assert pg.ev("localStorage.getItem('bzAltWeg')") == '1'
