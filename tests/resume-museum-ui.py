"""Real UI reload/restore, stamps, fitted slide previews, tabs and archival contact sheets."""
from pathlib import Path
from urllib.parse import urlparse
import json,os
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-0.14.0';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    def serve(route):
        file=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if file.is_file():route.fulfill(path=str(file))
        else:route.fulfill(status=404,body='Not found')
    context.route('https://app.local/**',serve)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://app.local/index.html');page.evaluate('ThemeKit.ready')
    for design in ['classic','museum','viewer']:
        page.evaluate('''design=>{Appearance.setDesign(design);model.state.draft={};model.state.reviewed={};model.state.marks={};model.state.history=[];model.state.excluded=[];start('year',model.groups('year')[0][0]);for(const kind of ['keep','skip','delete','move']){const target=allAlbums().find(a=>a.key!==model.current().albumKey);model.decide(kind,target);}window.resumeIds=model.queue().slice(0,4).map(p=>p.id);save();screen='clean';render();}''',design)
        ids=page.evaluate('resumeIds')
        page.locator('[data-action=review]').last.click()
        assert page.evaluate('model.executionPlan().length')==2
        page.reload();page.evaluate('ThemeKit.ready');page.evaluate("screen='home';render()")
        page.locator('[data-action=resume]').click()
        assert page.evaluate('model.state.cursor')==4
        for index,kind in enumerate(['keep','skip','delete','move']):
            expect(page.locator(f'.thumb[data-id="{ids[index]}"]')).to_have_class(__import__('re').compile('state-'+kind))
        page.screenshot(path=str(out/f'resume-{design}.png'))
        # Revisit an old deletion and replace it directly with a move; restart again.
        page.locator(f'.thumb[data-id="{ids[2]}"]').click()
        page.evaluate("model.decide('move',allAlbums().find(a=>a.key!==model.current().albumKey));save();render()")
        page.reload();page.evaluate("screen='home';render()")
        page.locator('[data-action=resume]').click()
        expect(page.locator(f'.thumb[data-id="{ids[2]}"]')).to_have_class(__import__('re').compile('state-move'))
        assert page.evaluate('model.executionPlan().map(d=>d.kind)')==['move','move']
    # Older saved versions with only reviewed fingerprints still get a check stamp.
    page.evaluate("Appearance.setDesign('classic');model.state.marks={};model.state.draft={};model.state.reviewed[model.queue()[0].id]=model.queue()[0].fingerprint;model.state.cursor=1;save();render()")
    expect(page.locator('.thumb.state-reviewed')).to_have_count(1)
    # Portrait, landscape, square and panorama mounts change shape, not transport pitch.
    page.evaluate('''()=>{Appearance.setDesign('viewer');const base=model.photos[0];model.photos=[[400,600],[600,400],[400,400],[1200,300]].map(([w,h],i)=>({...base,id:'shape'+i,fingerprint:'shape'+i,preview:'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#9ba8b5"/></svg>`)}));model.prune();start('album',base.albumKey);render();}''')
    page.wait_for_function("()=>[...document.querySelectorAll('.viewer-thumb img')].every(i=>i.naturalWidth>0)")
    page.evaluate('fitViewerThumbs()')
    dims=page.locator('.feed-mount').evaluate_all('(els)=>els.map(e=>[e.offsetWidth,e.offsetHeight])')
    assert dims[0][0]<dims[0][1] and dims[1][0]>dims[1][1] and dims[3][0]>dims[3][1],dims
    assert len(set(page.locator('.viewer-thumb').evaluate_all('(els)=>els.map(e=>e.offsetWidth)')))==1
    # Museum remains usable at narrow/short sizes and in all three palettes.
    geometry=[]
    for width,height in [(320,640),(390,844),(500,900)]:
        page.set_viewport_size({'width':width,'height':height})
        for palette in ['light','dark','black']:
            page.evaluate("palette=>{Appearance.setDesign('museum');Appearance.setMode(palette)}",palette)
            for screen in ['cover','home','clean','review','trash','settings']:
                page.evaluate("value=>{screen=value;settingsTab='appearance';render();scrollTo(0,0)}",screen)
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,palette,screen)
                if screen=='clean':
                    footer=page.locator('.proceed-bar').bounding_box();assert footer['y']+footer['height']<=height+1,(width,footer)
                if width==390:page.screenshot(path=str(out/f'museum-{screen}-{palette}.png'),full_page=True)
                geometry.append([width,palette,screen])
    # Contact sheet uses scroll loading and preserves decisions on jump.
    page.set_viewport_size({'width':390,'height':844})
    page.evaluate("(()=>{const base=model.photos[0];model.photos=Array.from({length:220},(_,i)=>({...base,id:'index'+i,fingerprint:'index'+i}));model.prune();start('album',base.albumKey);model.decide('delete');screen='clean';render()})()")
    page.locator('[data-action=museumIndex]').first.click()
    expect(page.locator('.museum-contact-cell.state-delete')).to_have_count(1)
    page.locator('.museum-index-scroll').evaluate('(e)=>e.scrollTop=e.scrollHeight')
    page.wait_for_function("()=>document.querySelectorAll('.museum-contact-cell').length>100")
    page.locator('.museum-contact-cell').nth(120).click();assert page.evaluate('model.state.cursor')==120
    page.evaluate("model.state.cursor=0;model.decide('keep');model.decide('delete');model.decide('move',allAlbums().find(a=>a.key!==model.current().albumKey));render()")
    colors=page.locator('.thumb:is(.state-keep,.state-delete,.state-move) .frame-state').evaluate_all('(els)=>els.map(e=>getComputedStyle(e).backgroundColor)')
    assert len(set(colors))==3,colors
    page.locator('[data-action=museumIndex]').first.click()
    colors=page.locator('.museum-contact-cell:is(.state-keep,.state-delete,.state-move)>i').evaluate_all('(els)=>els.map(e=>getComputedStyle(e).backgroundColor)')
    assert len(set(colors))==3,colors
    page.evaluate("document.querySelector('#dialog').close()")
    # Tab gestures cancel any page transition; no slide/flip even with motion enabled.
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate("screen='settings';settingsTab='exclude';render()")
    intro=page.locator('.setting-intro')
    intro.dispatch_event('pointerdown',{'pointerId':11,'clientX':290,'clientY':400,'isPrimary':True,'pointerType':'touch'})
    intro.dispatch_event('pointerup',{'pointerId':11,'clientX':100,'clientY':400,'isPrimary':True,'pointerType':'touch'})
    assert page.evaluate("settingsTab==='pins'&&pageAnimation===null")
    assert page.locator('#app').evaluate('(e)=>!e.firstElementChild.getAnimations().length')
    (out/'results.json').write_text(json.dumps({'layouts':geometry,'thumbDimensions':dims,'errors':errors},indent=2),encoding='utf-8')
    assert not errors,errors
    browser.close()
    print('PASS: persisted resume stamps, replacement decisions, legacy review stamps, adaptive thumbnails, 54 museum layouts, contact sheet scroll/jump, tab gestures without page motion.')
