"""Album search across every built-in theme, all list entries and dialog selection."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
import os

root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-album-search';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def serve(route):
        path=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if path.is_file():route.fulfill(path=str(path))
        else:route.abort()
    page.route('https://app.local/**',serve);page.goto('https://app.local/index.html')
    page.evaluate("""()=>{const base=model.photos[0];model=new Gallery.Model();window.testAlbums=Array.from({length:65},(_,i)=>({key:'external_primary|Pictures/Album'+String(i).padStart(2,'0')+'/',path:'Pictures/Album'+String(i).padStart(2,'0')+'/',volume:'external_primary',name:i===64?'旅行珍藏':'相册 '+i}));model.setLibrary(testAlbums.map((a,i)=>({...base,id:'search'+i,fingerprint:'search'+i,albumKey:a.key,albumName:a.name,path:a.path,volume:a.volume})),testAlbums);model.state.excluded=[testAlbums[63].key];mode='album';screen='home';render();}""")
    for design in ['classic','museum','viewer']:
        for palette in ['light','dark','black']:
            page.evaluate("([d,p])=>{Appearance.setDesign(d);Appearance.setMode(p);screen='home';mode='album';albumSearchQueries.home='';render();scrollTo(0,0)}",[design,palette])
            assert page.locator('[data-action=group]').count()==40
            field=page.locator('[data-album-search=home]');idle_width=field.bounding_box()['width'];field.fill('旅行')
            assert abs(idle_width-field.bounding_box()['width'])<1
            assert field.evaluate("e=>getComputedStyle(e).outlineStyle")=='none'
            assert page.locator('.album-search-caption').first.text_content()=='相册检索'
            field.scroll_into_view_if_needed()
            page.screenshot(path=str(out/f'{design}-{palette}-home.png'),full_page=True)
            expect(page.locator('[data-action=group]')).to_have_count(1)
            assert page.locator('[data-action=group]').get_attribute('data-key').endswith('Album64/')
            assert field.evaluate('e=>e===document.activeElement')
            field.fill('pictures/ALBUM64');expect(page.locator('[data-action=group]')).to_have_count(1)
            field.fill('Album63');expect(page.locator('[data-action=group]')).to_have_count(0)  # Excluded stays excluded.
            field.fill('不存在');expect(page.locator('#album-search-status-home')).to_contain_text('没有匹配')
            page.locator('[data-album-search-clear=home]').click();expect(field).to_have_value('')
            assert page.locator('[data-action=group]').count()==40
            page.evaluate("screen='settings';settingsTab='exclude';albumSearchQueries.settings='';render();scrollTo(0,0)")
            field=page.locator('[data-album-search=settings]');field.fill('Album64')
            expect(page.locator('[data-album-search-item=settings]:visible')).to_have_count(1)
            page.locator('[data-action=exclude]:visible').click()
            assert page.evaluate('model.state.excluded.includes(testAlbums[64].key)')
            expect(field).to_have_value('Album64')
            page.locator('[data-action=exclude]:visible').click()
            page.locator('[data-action=settingsTab][data-value=pins]').click()
            expect(field).to_have_value('Album64')
            page.locator('[data-action=pin]:visible').click()
            assert page.evaluate('model.state.pins.includes(testAlbums[64].key)')
            page.locator('[data-action=pin]:visible').click()
            field.fill('不存在');expect(page.locator('[data-album-search-item=settings]:visible')).to_have_count(0)
            assert page.locator('.new-album-row').is_visible()
            page.evaluate("albumSearchQueries.picker='';start('album',testAlbums[0].key)")
            page.locator('[data-action=chooseAlbum]').click()
            field=page.locator('[data-album-search=picker]');field.fill('Album64')
            expect(page.locator('[data-action=dialogMove]:visible')).to_have_count(1)
            for width in [320,390,500]:
                page.set_viewport_size({'width':width,'height':844})
                assert field.bounding_box()['width']>=104,(design,palette,width,field.bounding_box())
                assert page.locator('#dialog').evaluate('e=>e.scrollWidth<=e.clientWidth'),(design,palette,width)
                assert field.evaluate("e=>getComputedStyle(e).outlineStyle")=='none'
                if width==390:page.screenshot(path=str(out/f'{design}-{palette}-target-search.png'))
            page.set_viewport_size({'width':390,'height':844})
            page.locator('[data-action=dialogMove]:visible').click()
            assert page.evaluate("model.state.draft['search0'].target.key===testAlbums[64].key")
            page.evaluate('model.state.draft={};model.state.history=[]')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    browser.close()
print('PASS: search beyond the first 40 albums, names/paths/case, no matches, clear, excluded safeguards, persistent pin/exclusion choices and move selection in 9 theme/palette combinations.')
