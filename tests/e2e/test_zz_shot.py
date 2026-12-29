from conftest import add_books
def test_shot(app):
    for lang,w in (('de',320),('ru',320)):
        pg = app(width=w, height=800)
        pg.ev(f"bz.setzeSprache('{lang}');bz.setMode('all');bz.S.gam=false")
        books = [{'id':'b%d'%i,'title':t,'author':a,'narrator':n,'umfang':600,'year':2026,'month':12,'status':'done','stand':600,'done':'2026-12-%02d'%(i+1),'rating':r}
          for i,(t,a,n,r) in enumerate([('Der Name des Windes','Patrick Rothfuss','Stefan Kaminski',5),('Der Astronaut','Andy Weir','Richard Barenberg',5),('Momo','Michael Ende','Gert Heidenreich',4.5),('Der Hobbit','J.R.R. Tolkien','Gert Heidenreich',4.5),('Die Verwandlung','Franz Kafka','',4),('Tintenherz','Cornelia Funke','Rainer Strecker',3.5),('Tintenblut','Cornelia Funke','Rainer Strecker',2),('Stolz und Vorurteil','Jane Austen','Eva Mattes',0),('Die Säulen der Erde','Ken Follett','Tobias Kluckert',5),('Die Gefährten','Tolkien','Gert Heidenreich',5)])]
        add_books(pg, books)
        pg.wait_for_timeout(1200); pg.ev("bz.closeSheet2()")
        pg.ev("bz.neueListe('gesamt');bz.neueListe('sprecher');bz.V.tierId=bz.S.tiers[0].id;bz.showTab('stats')"); pg.wait_for_timeout(200)
        pg.ev("document.querySelector('[data-ssub=tier]').click()"); pg.wait_for_timeout(300)
        print(lang, pg.ev("document.documentElement.scrollWidth"))
        pg.screenshot(path=f'/tmp/ts_{lang}1.png', full_page=True)
        pg.ev("document.querySelector('[data-tlist='+JSON.stringify(bz.S.tiers[1].id)+']').click()"); pg.wait_for_timeout(300)
        pg.screenshot(path=f'/tmp/ts_{lang}2.png', full_page=True)
        pg.ev("document.querySelector('[data-tedit]').click()"); pg.wait_for_timeout(300)
        pg.screenshot(path=f'/tmp/ts_{lang}3.png')
        print(pg.errors)
