"""Etappe 7: Fenster als Objekte (eigener Zustand, Aufräumen) und Karte als Grundlage aller Teilen-Bilder."""
from conftest import add_books
from test_merkliste import ym


def test_fenster_zustand_und_aufraeumen(app):
    pg = app()
    pg.ev("window.f1 = new bz.TeilenFenster('tsh'); f1.oeffnen('<p>eins</p>')")
    assert pg.ev("bz.V.tsh === f1 && f1.offen()")
    pg.ev("f1.setzeBilder([{blob:new Blob(['x'],{type:'image/png'}), file:'a.png'}])")
    assert pg.ev("f1.url.startsWith('blob:') && f1.file === 'a.png'")
    # ein anderes Fenster geht auf: das erste gibt Zustand und Bild frei
    pg.ev("window.f2 = new bz.TeilenFenster('tel'); f2.oeffnen('<p>zwei</p>')")
    assert pg.ev("bz.V.tsh === null && bz.V.tel === f2 && f1.bilder.length === 0")
    pg.ev('bz.closeSheet2()')
    assert pg.ev("bz.V.tel === null")


def test_teilen_leiste_kopieren_und_teilen(app):
    pg = app()
    pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg.ev("window.f = new bz.TeilenFenster('tsh'); f.oeffnen('<p>x</p>'); f.setzeBilder([{blob:new Blob(['x']), file:'b.png'}])")
    assert pg.ev("f.aktion('kopieren','Hallo')") is True
    assert pg.ev("navigator.clipboard.readText()") == 'Hallo' and 'Text kopiert' in pg.ev("document.querySelector('#tmsg').textContent")
    pg.ev("window.__t=null; void (navigator.canShare=()=>true); void (navigator.share=o=>{window.__t=o; return Promise.resolve()})")
    assert pg.ev("f.aktion('teilen','Text')") is True
    assert pg.ev("[__t.text, __t.files.length, __t.files[0].name]") == ['Text', 1, 'b.png']
    with pg.expect_download():
        assert pg.ev("f.aktion('speichern','')") is True


def test_karte_grundlage(app):
    pg = app()
    r = pg.ev("""(async()=>{await bz.Karte.schrift(); const k=new bz.Karte(400,500).hintergrund().kopf('Ein sehr langer Titel, der nicht in die Zeile passt','Unterzeile').fuss('28.12.2026');
      const b=await k.blob(); return [k.c.width, k.c.height, b.type, b.size>1000, k.fit('x'.repeat(300), 100).endsWith('…')]})()""")
    assert r == [400, 500, 'image/png', True, True]


def test_bilder_aus_der_app_nutzen_karte(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'umfang': 600, 'status': 'done', 'done': pg.ev('bz.today()'), 'giftFrom': 'Christina', 'giftAt': '2026-12-01', 'rating': 4, **ym(pg, 0)}])
    pg.ev("bz.tellShare('Christina','a')"); pg.wait_for_timeout(800)
    assert pg.ev("bz.V.tel instanceof bz.TeilenFenster && bz.V.tel.blob instanceof Blob && bz.V.tel.file.startsWith('buchzeit-erzaehlt-')")
    assert pg.ev("!!document.querySelector('#eimg img.cardimg')")
