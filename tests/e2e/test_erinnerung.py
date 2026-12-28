"""Etappe 15: Erinnerungen ohne Server – Leihfrist, Spotify vor der Erneuerung, Audible; beim Öffnen und im Cache für den Service Worker."""
from conftest import add_books
from test_merkliste import ym


def _an(pg, **k):
    pg.ev("o => { bz.S.erin = Object.assign({an: true, rueck: true, spo: true, aud: true}, o) }", k)


def test_leihfrist(app):
    pg = app()
    add_books(pg, [{'id': 'l1', 'title': 'Leih', 'medium': 'lese', 'src': 'bib', 'rueck': '2027-01-10', 'umfang': 200, **ym(pg, 0)},
                   {'id': 'l2', 'title': 'Zurück', 'medium': 'lese', 'src': 'bib', 'rueck': '2027-01-10', 'umfang': 200,
                    'status': 'done', 'done': '2027-01-02', **ym(pg, 0)}])
    _an(pg, spo=False, aud=False)
    L = pg.ev("bz.erinnerungen('2027-01-05')")
    assert [(e['tag'], e['titel']) for e in L] == [('2027-01-08', '📚 Rückgabe in 2 Tagen'), ('2027-01-10', '📚 Heute zurückgeben')]
    assert '„Leih“ muss bis 10.1.2027 zurück.' == L[0]['text']
    assert pg.ev("bz.faellig([], '2027-01-07')") == []
    assert len(pg.ev("bz.faellig([], '2027-01-08')")) == 1
    assert pg.ev("bz.faellig(['rueck:l1:2027-01-10:v'], '2027-01-09')") == []          # schon gezeigt
    pg.ev("bz.S.erin.rueck = false")
    assert pg.ev("bz.erinnerungen('2027-01-05')") == []


def test_spotify_und_audible(app):
    pg = app()
    add_books(pg, [{'id': 's1', 'title': 'Spo', 'src': 'spo', 'umfang': 600, 'stand': 0, **ym(pg, 0)}])
    pg.ev("bz.S.spoQ = 15; bz.S.spoDay = 0; bz.S.cred = {n: 2, per: 1, k: bz.curK()}")
    _an(pg, rueck=False)
    h = pg.ev("bz.today()")
    L = pg.ev(f"bz.erinnerungen('{h}')")
    arten = sorted({e['art'] for e in L})
    assert arten == ['aud', 'spo']
    spo = [e for e in L if e['art'] == 'spo'][0]
    assert 'Noch 10 Std. im Plan' in spo['text'] and 'endet' in spo['text']
    rest = [e for e in L if e['key'].startswith('aud:rest')]
    assert rest and 'noch 2 Guthaben' in rest[0]['text']
    pg.ev("bz.S.spoDay = 15")
    assert 'erneuert sich' in [e for e in pg.ev(f"bz.erinnerungen('{h}')") if e['art'] == 'spo'][0]['text']


def test_aus_heisst_aus_und_einstellungen(app):
    pg = app()
    add_books(pg, [{'id': 'l1', 'title': 'Leih', 'medium': 'lese', 'src': 'bib', 'rueck': '2027-01-10', 'umfang': 200, **ym(pg, 0)}])
    assert pg.ev("bz.S.erin.an") is False
    assert pg.ev("bz.pruefen('2027-01-08').then(L => L.length)") == 0          # aus: nichts
    pg.ev("bz.showTab('set'); document.getElementById('erinw').open = true")
    assert pg.ev("document.getElementById('erin_rueck').disabled")
    pg.ev("bz.S.erin.an = true; bz.render()")
    assert not pg.ev("document.getElementById('erin_rueck').disabled")
    assert pg.ev("document.getElementById('sv_erin').textContent") == 'an'
    # beim Öffnen: Hinweis in der App, danach nicht noch einmal
    assert pg.ev("bz.pruefen('2027-01-08').then(L => L.length)") == 1
    assert pg.ev("bz.pruefen('2027-01-08').then(L => L.length)") == 0
    # Spiegel für den Service Worker
    pg.wait_for_timeout(700)
    d = pg.ev("caches.open('bz-erinnern').then(c => c.match('erinnerungen.json')).then(r => r.json())")
    assert d['an'] and any(e['key'].startswith('rueck:l1') for e in d['liste'])


def test_sicherung_behaelt_einstellung(app):
    pg = app()
    pg.ev("bz.S.erin = {an: true, rueck: false, spo: true, aud: true}")
    j = pg.ev("JSON.parse(bz.exportText())")
    assert j['set']['erin'] == {'an': True, 'rueck': False, 'spo': True, 'aud': True}
