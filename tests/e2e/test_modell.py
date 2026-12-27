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
