"""Datenmodell (Etappe 1 Objektorientierung): Bücher sind Book-Objekte, JSON bleibt gleich, alte Funktionen = Methoden."""
from conftest import add_books
from test_merkliste import ym


def test_buecher_sind_book_objekte(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, 'stand': 100, 'status': 'run', **ym(pg, 0)},
                   {'id': 'b', 'title': 'Momo', 'umfang': 300, 'status': 'done', 'stand': 300, 'giftFrom': 'Oma', **ym(pg, 0)}])
    assert pg.ev("bz.S.books.length>0 && bz.S.books.every(b=>b instanceof bz.Book)")
    # einfaches Objekt hinzufügen: nach change() ist es ein Book
    pg.ev("bz.change(()=>bz.S.books.push({...bz.mk({title:'Neu',umfang:60}), id:'n'}),'x')")
    assert pg.ev("bz.find('n') instanceof bz.Book")
    a = pg.ev("bz.find('a')")
    assert pg.ev("JSON.stringify(bz.find('a'))") == pg.ev("JSON.stringify({...bz.find('a')})")   # keine zusätzlichen Felder
    assert pg.ev("Object.keys(bz.mk({}))")[:3] == ['id', 'title', 'author']
    assert pg.ev("[bz.find('a').fortschritt(), bz.find('a').rest(), bz.find('a').isOpen(), bz.find('a').isWish()]") == [100, 500, True, False]
    assert pg.ev("[bz.find('b').isGot(), bz.find('b').canTell(), bz.find('a').canTell()]") == [True, True, False]
    # alte Funktionen geben dasselbe – auch für einfache Kopien
    assert pg.ev("bz.S.books.every(b=>{const c={...b};return bz.heardOf(c)===b.fortschritt()&&bz.rem(c)===b.rest()&&bz.isOpen(c)===b.isOpen()&&bz.isWish(c)===b.isWish()})")
    assert a['title'] == 'Elantris'


def test_laden_aus_json_ergibt_book(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)}])
    pg.reload(); pg.wait_for_function('window.bz && bz.S.books.length')
    assert pg.ev("bz.S.books.every(b=>b instanceof bz.Book)")


def test_wunschliste_klasse(app):
    pg = app()
    add_books(pg, [{'id': 'w1', 'title': 'Wunsch 1', 'umfang': 300, 'gift': True, **ym(pg, 1)},
                   {'id': 'w2', 'title': 'Wunsch 2', 'umfang': 300, 'gift': True, **ym(pg, 2)}])
    # einfaches Objekt wie aus einer alten Sicherung: wird beim Zugriff zur Klasse
    pg.ev("bz.S.gl={a:{n:'Oma',o:[],i:['w1'],x:[],sh:'',t:1}}")
    assert pg.ev("bz.glLists().every(([,l])=>l instanceof bz.Wunschliste)")
    l = "bz.glLists()[0][1]"
    assert pg.ev(f"[{l}.has('w1'),{l}.has('w2'),{l}.isSent()]") == [True, False, False]
    pg.ev(f"{l}.add('w2').markSent('2026-12-27')")
    assert pg.ev(f"[{l}.i,{l}.sh,{l}.t>1]") == [['w1', 'w2'], '2026-12-27', True]
    pg.ev(f"{l}.remove('w1').setOrder(['w2'])")
    assert pg.ev(f"[{l}.i,{l}.o]") == [['w2'], ['w2']]
    # JSON wie bisher: gleiche Felder, del nur bei gelöschten Listen
    assert pg.ev("Object.keys(bz.Wunschliste.neu('X'))") == ['n', 'o', 'x', 'i', 'sh', 't']
    assert pg.ev("bz.Wunschliste.geloescht('X').del") is True
    assert pg.ev("JSON.stringify(bz.glLists()[0][1])") == pg.ev("JSON.stringify({...bz.glLists()[0][1]})")


def test_bibliothek(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)},
                   {'id': 'w', 'title': 'Merk', 'umfang': 60, 'year': 2199, 'month': 12, 'pinned': True}])
    assert pg.ev("bz.S instanceof bz.Bibliothek")
    assert pg.ev("bz.S.find('a').title") == 'Elantris' and pg.ev("bz.S.wishList().map(b=>b.id)") == ['w']
    # gespeicherte Felder wie bisher (Sicherung, Drive)
    assert pg.ev("Object.keys(bz.S.extras())") == ['log', 'recap', 'spoQ', 'defSrc', 'cred', 'srcMig', 'onb', 'ui', 'uiT', 'uiAt', 'onbAt', 'hint', 'ach', 'gam', 'qst', 'gpz', 'spoDay', 'serSt', 'gap', 'fill', 'cpz', 'spdH', 'gopt', 'thg', 'gl', 'glCur', 'pcov', 'tellAsk', 'logFix', 'leseTempo']
    assert pg.ev("Object.keys(bz.S.tempo())") == ['paceWin', 'pm', 'corr', 'perDay', 'goal', 'seas']
    # Zusammenführen: jüngere Änderung gewinnt, ungültige Werte werden verworfen
    pg.ev("bz.S.laden({serSt:{X:{st:'pause',t:5}}, spoQ:999, gl:{l1:{n:'Oma',i:['a'],t:3}}})")
    pg.ev("bz.S.laden({serSt:{X:{st:'end',t:2}}})")
    assert pg.ev("[bz.S.serState('X'), bz.S.spoQ, bz.S.gl.l1 instanceof bz.Wunschliste]") == ['pause', 12, True]
    pg.ev("bz.S.entfernen(b=>b.id==='w')")
    assert pg.ev("bz.S.books.map(b=>b.id)") == ['a']
    pg.ev("bz.S.speed=1.5; bz.S.zuruecksetzen()")
    assert pg.ev("[bz.S.books.length, bz.S.speed, bz.S instanceof bz.Bibliothek, Object.keys(bz.S.gl).length]") == [0, 1, True, 0]


def test_medium_hoeren_und_lesen(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, 'stand': 90, **ym(pg, 0)},
                   {'id': 'l', 'title': 'Der Name des Windes', 'medium': 'lese', 'umfang': 860, 'stand': 120, **ym(pg, 0)}])
    # alte Daten ohne Feld: Hören
    assert pg.ev("bz.mk({title:'x'}).medium") == 'hoer' and pg.ev("bz.mk({medium:'quatsch'}).medium") == 'hoer'
    a, l = "bz.find('a')", "bz.find('l')"
    assert pg.ev(f"[{a}.med().id, {a}.einheit(), {a}.umfang, {a}.fortschritt(), {a}.rest(), {a}.menge(600), {a}.menge(45)]") == ['hoer', 'Min.', 600, 90, 510, '10 Std.', '45 Min.']
    assert pg.ev(f"[{l}.med().id, {l}.med().icon, {l}.einheit(), {l}.fortschritt(), {l}.rest(), {l}.menge(1240)]") == ['lese', '📖', 'S.', 120, 740, '1.240 S.']
    # bleibt beim Speichern und Neuladen erhalten
    pg.reload(); pg.wait_for_function('window.bz && bz.S.books.length')
    assert pg.ev("bz.find('l').medium") == 'lese'
    # Tempo je Medium: Hören = bisherige Felder, Lesen eigene Grenzen
    assert pg.ev("bz.S.tempoVon('hoer') === bz.S") and pg.ev("bz.S.tempoVon('lese').perDay") == 30
    pg.ev("bz.S.ladeTempo({perDay: 42}, 'lese'); bz.S.ladeTempo({perDay: 5}, 'hoer')")
    assert pg.ev("[bz.S.leseTempo.perDay, bz.S.perDay]") == [40, 90]   # Lesen: 5er-Schritte; Hören: unter 15 Min. ungültig
    pg.ev("bz.S.laden({leseTempo:{perDay:60, pm:'own'}})")
    assert pg.ev("[bz.S.leseTempo.perDay, bz.S.leseTempo.pm]") == [60, 'own']


def test_altes_format_min_heard_wird_uebernommen(app):
    pg = app()
    # Sicherung/Gerätespeicher aus Format 3: min und heard
    assert pg.ev("[bz.mk({min: 600, heard: 90}).umfang, bz.mk({min: 600, heard: 90}).stand]") == [600, 90]
    assert pg.ev("'min' in bz.mk({min: 5}) || 'heard' in bz.mk({heard: 5})") is False   # nur noch die neuen Namen
    pg.ev("""localStorage.setItem(bz.LS, JSON.stringify({books:[{id:'a',title:'Alt',min:300,heard:60,status:'run',year:2027,month:1}],
        speed:1, pend:[['a','upd',['heard','min']]]}))""")
    pg.reload(); pg.wait_for_function('window.bz && bz.S.books.length')
    assert pg.ev("[bz.find('a').umfang, bz.find('a').stand, bz.find('a').fortschritt()]") == [300, 60, 60]
    f = pg.ev("[...bz.pf.get('a')]")
    assert 'stand' in f and 'umfang' in f and 'heard' not in f and 'min' not in f
    pg.ev("bz.change(()=>{},'')")
    assert '"umfang":300' in pg.ev("localStorage.getItem(bz.LS)") and '"min"' not in pg.ev("localStorage.getItem(bz.LS)")


def test_aufraeumen_alter_name_hoerplan(app, drive):
    """Reste vom alten Namen (Hörplan) werden entfernt – aber nur, wenn der neue Stand da ist."""
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, **ym(pg, 0)}])
    pg.ev("localStorage.setItem('hoerplan.v1','{}'); localStorage.setItem('hpDrive','1'); localStorage.setItem('hoerplan.seen','x')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S.books.length')
    assert pg.ev("['hoerplan.v1','hpDrive','hoerplan.seen'].map(k=>localStorage.getItem(k))") == [None, None, None]
    assert pg.ev("bz.find('a').title") == 'Elantris'                    # neuer Stand unverändert
    # ohne neuen Stand bleibt der alte liegen (nichts löschen, was noch gebraucht wird)
    assert pg.ev("localStorage.removeItem('buchzeit.v1'); localStorage.setItem('hoerplan.v1','{}'); bz.aufraeumen()") == 0
    assert pg.ev("localStorage.getItem('hoerplan.v1')") == '{}'
    # alte Drive-Dateien: nach erfolgreichem Abgleich endgültig gelöscht, die neue bleibt
    drive.files['F3'] = '{"app":"hoerplan","books":[]}'; drive.files['F4'] = '{"c":{}}'
    pg.ev("localStorage.removeItem('hoerplan.v1'); bz.change(()=>{},'')")
    pg.ev('bz.driveOn()'); pg.wait_for_timeout(1500)
    assert pg.ev('bz.DRV.st') == 'ok' and drive.data('F1')['app'] == 'buchzeit'
    assert 'F3' not in drive.files and 'F4' not in drive.files
    assert pg.ev("localStorage.getItem('bzAltWeg')") == '1'
