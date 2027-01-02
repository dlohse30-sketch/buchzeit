"""Etappe 52: gemeinsame Filterleiste, „Alle Bücher“ mit „Fehlende Angaben“, Auswahl für Tier-Listen und eigene Listen,
Cover-Suche (Kataloge, nur online, KI-Auflagen, Platzhalter). 320/390 px in DE/EN/RU."""
import json
import re
import struct
import zlib

import pytest
from conftest import add_books

B = [
    {'id': 'g', 'title': 'Alpha gelesen', 'author': 'Ann Bo', 'umfang': 300, 'year': 2026, 'month': 2, 'status': 'done', 'done': '2026-02-03',
     'rating': 4, 'genre': 'Krimi', 'tags': ['Sommer'], 'medium': 'lese'},
    {'id': 'h', 'title': 'Beta gelesen', 'author': 'Cem Di', 'umfang': 600, 'year': 2025, 'month': 2, 'status': 'done', 'done': '2026-03-03', 'genre': 'Fantasy'},
    {'id': 'l', 'title': 'Gamma läuft', 'author': 'Ann Bo', 'umfang': 600, 'stand': 60, 'year': 2026, 'month': 11, 'status': 'run', 'tags': ['Sommer']},
    {'id': 'o', 'title': 'Delta offen', 'umfang': 0, 'year': 2027, 'month': 1, 'genre': 'Krimi'},
    {'id': 'm', 'title': 'Epsilon gemerkt', 'umfang': 500, 'year': 2199, 'month': 12, 'pinned': True, 'eindr': ['episch']},
    {'id': 'x', 'title': 'Zeta ab', 'umfang': 500, 'year': 2026, 'month': 4, 'status': 'dnf', 'done': '2026-04-04'},
]


def _auf(app, **kw):
    pg = app(ruhig=True, **kw); pg.set_default_timeout(5000); pg.ev("bz.setMode('all')"); add_books(pg, B)
    return pg


def _alle(pg):
    pg.ev("bz.showTab('wish')"); pg.click('#wmode [data-wm="all"]'); pg.wait_for_timeout(100)


def _ids(pg):
    return ' '.join(pg.ev("[...document.querySelectorAll('#ablist [data-abid]')].map(r => r.dataset.abid)"))


def _bild(n=7, w=120, h=180):
    """unruhiges PNG (über 800 Byte, sonst gilt es als leeres Bild); n ändert das Muster"""
    roh = b''.join(b'\x00' + bytes(((x * n + y * 13) ^ (x * y)) & 255 for x in range(w * 3)) for y in range(h))
    blk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + blk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + blk(b'IDAT', zlib.compress(roh)) + blk(b'IEND', b'')


def test_alle_buecher_filter_chips_und_oeffnen(app):
    pg = _auf(app); _alle(pg)
    assert _ids(pg) == 'g h o m l x'
    pg.click('#ab [data-flauf]')
    pg.click('#ab [data-flstatus="gelesen"]'); assert _ids(pg) == 'g h'
    pg.select_option('#ab_genre', 'Krimi'); assert _ids(pg) == 'g'
    assert pg.ev("[...document.querySelectorAll('#ab .fl-chip')].length") == 2
    pg.click('#ab [data-flweg="status"]'); assert _ids(pg) == 'g o'
    pg.click('#ab [data-flleer]'); assert _ids(pg) == 'g h o m l x'
    pg.select_option('#ab_jahr', '2026'); assert _ids(pg) == 'g h l x'                 # Fertig-Jahr bzw. Planjahr, Merkliste ohne Jahr
    pg.select_option('#ab_jahr', '')
    pg.click('#ab [data-flstatus="offen"]'); assert _ids(pg) == 'o l'
    pg.click('#ab [data-flstatus="offen"]'); pg.click('#ab [data-flstatus="abgebrochen"]'); assert _ids(pg) == 'x'
    pg.click('#ab [data-flleer]')
    pg.fill('#ab_q', 'ann'); pg.wait_for_timeout(50); assert _ids(pg) == 'g l'
    assert pg.ev("document.activeElement.id") == 'ab_q'
    pg.fill('#ab_q', '')
    # Antippen öffnet das Buch; der Filter bleibt danach stehen
    pg.select_option('#ab_liste', 'Sommer'); pg.click('#ablist [data-abid="l"] [data-abopen]'); pg.wait_for_timeout(150)
    assert pg.input_value('#f_t') == 'Gamma läuft'
    pg.ev("bz.closeSheet && bz.closeSheet()"); pg.ev('bz.render()'); pg.wait_for_timeout(100)
    assert _ids(pg) == 'g l'
    assert not pg.errors


def test_fehlende_angaben_je_art(app):
    pg = _auf(app)
    pg.ev("bz.covSet('g', 'data:image/png;base64,iVBORw0KGgo=')"); _alle(pg)
    pg.click('[data-abfehlt]'); pg.wait_for_timeout(80)
    assert _ids(pg) == 'h o m l x'                                                       # g ist vollständig
    zeile = lambda i: pg.ev(f"document.querySelector('[data-abid=\"{i}\"] .w2').textContent")
    tr = lambda k: pg.ev(f"bz.tr('fl.f.{k}')")
    assert tr('bewertung') in zeile('h') and tr('bewertung') not in zeile('x') and tr('dauer') in zeile('o') and tr('genre') not in zeile('o')
    pg.click('#ab [data-flauf]'); pg.select_option('#ab_fehlt', 'dauer'); assert _ids(pg) == 'o'
    assert not pg.errors


def test_einfach_und_ohne_details_keine_ansicht(app):
    pg = app(ruhig=True); pg.ev("bz.setMode('simple')"); add_books(pg, B)
    pg.ev("bz.V.wmode = 'all'; bz.showTab('wish')"); pg.wait_for_timeout(100)
    assert not pg.ev("!!document.getElementById('ab')") and not pg.ev("!!document.querySelector('[data-wm=\"all\"]')")
    assert not pg.errors


def test_tier_auswahl_begrenzt_nur_offen(app):
    pg = _auf(app)
    pg.ev("""bz.change(() => { for (const i of [1, 2, 3, 4]) bz.S.books.push(bz.mk({id: 't' + i, title: 'Tier ' + i, umfang: 300, year: 2026, month: 5,
        status: 'done', done: '2026-05-0' + i, rating: 0})) }, '')""")
    pg.ev("(() => { const L = bz.neueListe('spannung'); L.setzen('t1', 0) })()")
    pg.ev("bz.showTab('stats'); bz.STAT_Z.sub = 'tier'; bz.render()"); pg.wait_for_timeout(150)
    offen = lambda: ' '.join(sorted(pg.ev("[...document.querySelectorAll('.tier-offen [data-tk]')].map(x => x.dataset.tk)")))
    assert offen() == 'g h t2 t3 t4'
    pg.click('[data-tauswahl]'); pg.wait_for_timeout(100)
    assert not pg.ev("!!document.querySelector('#aw [data-flstatus]')")                  # nur beendete Bücher, kein Status
    pg.click('#aw_alle'); pg.fill('#aw_q', 'Tier'); pg.wait_for_timeout(50)
    for i in ('t2', 't3'): pg.click(f'[data-awid="{i}"]')
    pg.fill('#aw_q', ''); pg.click('#aw_ok'); pg.wait_for_timeout(150)
    assert offen() == 't2 t3'
    assert pg.ev("[...document.querySelectorAll('.tier-zeile[data-tr=\"0\"] [data-tk]')].map(x => x.dataset.tk)") == ['t1']   # abgewählt, behält Platz
    assert not pg.ev("!!document.getElementById('trneu')")
    # neu beendetes Buch: nur Hinweis, nicht von selbst dabei
    pg.ev("bz.change(() => { const b = bz.find('o'); b.status = 'done'; b.done = '2026-11-10' }, '')"); pg.wait_for_timeout(150)
    assert offen() == 't2 t3' and pg.ev("document.getElementById('trneu').textContent") == pg.ev("bz.trn ? bz.trn('tr.nurNeu', 1, {n: 1}) : document.getElementById('trneu').textContent")
    # bleibt nach dem Neuladen und lässt sich aufheben
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    assert pg.ev("bz.S.tiers[0].nur.an.sort().join(' ')") == 't2 t3'
    assert not pg.errors


def test_tier_filter_entfaellt_mit_geloeschter_liste(app):
    pg = _auf(app)
    pg.ev("""(() => { const L = bz.neueListe('spannung'); L.filter = {tag: 'Sommer'}; L.setzen('g', 1) })()""")
    u = pg.ev("Object.entries(bz.S.ls).find(([, l]) => l.n === 'Sommer')[0]")
    pg.ev(f"bz.change(() => bz.S.listen().loeschen('{u}'), '')"); pg.wait_for_timeout(100)
    assert pg.ev("[bz.S.tiers[0].filter.tag || '', bz.S.tiers[0].fw, bz.S.tiers[0].platz.g]") == ['', 'Sommer', 1]
    pg.ev("bz.undo()"); pg.wait_for_timeout(100)
    assert pg.ev("[bz.S.tiers[0].filter.tag, bz.S.tiers[0].fw || '']") == ['Sommer', '']
    assert not pg.errors


def test_tier_auswahl_ueberlebt_altes_geraet(app, drive):
    A = _auf(app)
    A.ev("(() => { const L = bz.neueListe('spannung'); L.nur = {an: ['g'], aus: ['h']}; bz.ABGLEICH.offen = true })()")
    A.ev('bz.driveOn()'); A.wait_for_timeout(1000)
    fid = drive._id('buchzeit.json'); d = json.loads(drive.files[fid])
    assert d['settings']['tiers'][0]['nur'] == {'an': ['g'], 'aus': ['h']}
    d['k'] = 1; T = d['settings']['tiers'][0]; T.pop('nur'); T['t'] += 5; T['platz'] = {'h': 2}
    drive.files[fid] = json.dumps(d); drive.vers[fid] += 1
    A.ev('bz.driveSync(false)'); A.wait_for_timeout(800)
    assert A.ev("[bz.S.tiers[0].nur.an[0], bz.S.tiers[0].platz.h]") == ['g', 2]
    assert json.loads(drive.files[fid])['settings']['tiers'][0]['nur']['an'] == ['g']
    assert not A.errors


def test_meine_listen_buecher_hinzufuegen(app):
    pg = _auf(app); pg.ev("bz.showTab('wish')"); pg.ev("document.getElementById('lsov').open = true")
    pg.ev("document.querySelector('.lsb').open = true"); pg.click('[data-lsbuch]'); pg.wait_for_timeout(100)
    assert sorted(pg.ev("[...document.querySelectorAll('#aw_l input:checked')].map(x => x.dataset.awid)")) == ['g', 'l']
    pg.click('[data-awid="l"]'); pg.click('[data-awid="m"]'); pg.click('#aw_ok'); pg.wait_for_timeout(150)
    assert pg.ev("['g', 'l', 'm'].map(i => (bz.find(i).tags || []).join())") == ['Sommer', '', 'Sommer']
    pg.ev('bz.undo()'); pg.wait_for_timeout(100)
    assert pg.ev("['g', 'l', 'm'].map(i => (bz.find(i).tags || []).join())") == ['Sommer', 'Sommer', '']
    assert not pg.errors


def _kataloge(pg, treffer=True, cors=True):
    """Open Library und Google Books nachstellen; cors=False: Bild nur anzeigbar, nicht kopierbar."""
    rufe = []
    kopf = {'Access-Control-Allow-Origin': '*'} if cors else {}

    def h(route, req):
        u = req.url; rufe.append(u)
        if 'covers.openlibrary.org/b/isbn' in u: return route.fulfill(status=404, body='')
        if 'covers.openlibrary.org' in u or 'books.google.com' in u:
            if not cors and req.resource_type == 'fetch': return route.abort('failed')
            return route.fulfill(status=200, content_type='image/png', body=_bild(), headers=kopf)
        if 'openlibrary.org/search.json' in u:
            docs = [{'title': 'Gamma läuft', 'author_name': ['Ann Bo'], 'cover_i': 7, 'first_publish_year': 2001},
                    {'title': 'Etwas ganz anderes', 'cover_i': 8}] if treffer else []
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({'docs': docs}), headers={'Access-Control-Allow-Origin': '*'})
        return route.fulfill(status=200, content_type='application/json', body='{}', headers={'Access-Control-Allow-Origin': '*'})
    pg.route(re.compile(r'https://(.*openlibrary\.org|www\.googleapis\.com/books|books\.google\.com)/'), h)
    return rufe


def test_cover_suche_ein_tipp_speichert_lokal(app):
    pg = _auf(app); rufe = _kataloge(pg)
    pg.ev("bz.coverFenster(bz.find('l'))"); pg.wait_for_selector('[data-csk]')
    assert pg.ev("document.querySelectorAll('[data-csk]').length") == 1                   # unpassender Titel fällt weg
    assert pg.ev("document.querySelector('[data-csk] i').textContent") == pg.ev("bz.tr('cs.buchausgabe')")
    assert not any('generativelanguage' in u for u in rufe)
    pg.click('[data-csk]'); pg.wait_for_timeout(200)
    r = pg.ev("(() => { const c = bz.COV.get('l'); return [c.d.slice(0, 15), c.ba, bz.covStand('l')] })()")
    assert r == ['data:image/jpeg', True, 'echt']
    assert not pg.errors


def test_cover_nur_online_gekennzeichnet(app):
    pg = _auf(app); _kataloge(pg, cors=False)
    pg.ev("bz.coverFenster(bz.find('l'))"); pg.wait_for_selector('[data-csk]')
    assert pg.ev("bz.tr('cs.nurOnline')") in pg.ev("document.querySelector('[data-csk]').textContent")
    pg.click('[data-csk]'); pg.wait_for_timeout(200)
    assert pg.ev("bz.COV.get('l').d").startswith('https://covers.openlibrary.org/')
    assert pg.ev("bz.covDaten('l')") == ''
    assert not pg.errors


def test_platzhalter_zaehlt_weiter_als_fehlend_und_wird_ersetzt(app):
    pg = _auf(app); _kataloge(pg, treffer=False)
    pg.ev("bz.coverFenster(bz.find('l'))"); pg.wait_for_selector('#cs_leer')
    assert pg.ev("document.getElementById('cs_kiw').classList.contains('hide')")          # ohne KI-Schlüssel kein KI-Knopf
    pg.click('#cs_ph'); pg.wait_for_timeout(200)
    assert pg.ev("bz.covStand('l')") == 'platzhalter'
    _alle(pg); pg.click('#ab [data-flauf]'); pg.select_option('#ab_fehlt', 'cover'); pg.wait_for_timeout(80)
    assert pg.ev("bz.tr('cs.platzhalter')") in pg.ev("document.querySelector('[data-abid=\"l\"]').textContent")
    pg.ev("bz.covSet('l', 'data:image/png;base64,iVBORw0KGgo=')"); pg.wait_for_timeout(50)
    assert pg.ev("bz.covStand('l')") == 'echt'
    assert not pg.errors


def test_ki_nennt_auflagen_bild_kommt_aus_dem_katalog(app):
    pg = _auf(app); _kataloge(pg, treffer=False); ki = []
    pg.ev("localStorage.setItem('buchzeit.ki18','1'); localStorage.setItem('buchzeit.ki','1'); localStorage.setItem('buchzeit.kikey','PLATZHALTER-SCHLUESSEL-NUR-TEST')")

    def g(route, req):
        ki.append(req.post_data)
        return route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(
            {'candidates': [{'content': {'parts': [{'text': json.dumps({'isbns': ['123', '9783453317178'], 'titel': ['Gamma Original']})}]}}]}))
    pg.route(re.compile(r'https://generativelanguage\.googleapis\.com/'), g)
    pg.route(re.compile(r'https://covers\.openlibrary\.org/b/isbn/9783453317178'), lambda r: r.fulfill(
        status=200, content_type='image/png', body=_bild(11), headers={'Access-Control-Allow-Origin': '*'}))
    pg.ev("bz.coverFenster(bz.find('l'))"); pg.wait_for_selector('#cs_leer')
    assert ki == []                                                                       # erst auf Tipp
    pg.click('#cs_ki'); pg.wait_for_selector('[data-csk]')
    assert len(ki) == 1 and 'Gamma' in ki[0]
    assert pg.ev("bz.covOf('l')") == ''                                                   # nichts ohne Bestätigung
    pg.click('[data-csk]'); pg.wait_for_timeout(200)
    assert pg.ev("bz.covStand('l')") == 'echt'
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
@pytest.mark.parametrize('breite', [320, 390])
def test_breiten(app, lang, breite):
    pg = _auf(app, width=breite, height=740); pg.ev(f"bz.setzeSprache('{lang}')"); _kataloge(pg)
    _alle(pg); pg.click('#ab [data-flauf]'); pg.click('#ab [data-flstatus="gelesen"]'); pg.click('#ab [data-flstatus="offen"]')
    pg.select_option('#ab_fehlt', value='alle'); pg.wait_for_timeout(100)
    ueber = """(s) => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + .5 || r.left < -.5) }).length"""
    assert pg.evaluate(ueber, '#vwish button, #vwish select, #vwish .abrow, #vwish label') == 0
    assert pg.ev('document.documentElement.scrollWidth') == breite
    pg.ev("bz.coverFenster(bz.find('l'))"); pg.wait_for_selector('[data-csk]')
    assert pg.evaluate(ueber, '#sh2 button, #sh2 img') == 0
    pg.ev("bz.closeSheet2(); bz.V.wmode = 'list'; bz.render(); document.getElementById('lsov').open = true; document.querySelector('.lsb').open = true")
    pg.click('[data-lsbuch]'); pg.wait_for_timeout(100); pg.click('#aw [data-flauf]')
    assert pg.evaluate(ueber, '#sh2 button, #sh2 select, #sh2 label') == 0
    assert pg.ev('document.documentElement.scrollWidth') == breite
    assert not pg.errors
