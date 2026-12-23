"""Viewer visual/interaction regression using isolated generated media, no phone IO."""
from pathlib import Path
from urllib.parse import urlparse
import json, os
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
out=root/'app/build/qa-0.13.2';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    def serve(route):
        path=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if path.is_file():route.fulfill(path=str(path))
        else:route.abort()
    ctx.route('https://app.local/**',serve)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://app.local/index.html')
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    page.locator('[data-action=design][data-value=viewer]').click()
    page.wait_for_function("()=>Appearance.design==='viewer'")
    page.reload();assert page.evaluate("Appearance.design==='viewer'")
    page.evaluate("screen='home';render()")
    for width,height in [(320,640),(390,844)]:
        page.set_viewport_size({'width':width,'height':height})
        home_check=page.evaluate('''()=>{
          const box=document.querySelector('.viewer-miniature'),span=box.querySelector(':scope > span');
          const bRect=box.getBoundingClientRect(),sRect=span.getBoundingClientRect(),sCss=getComputedStyle(span);
          const note=document.querySelector('.viewer-home .bottom-note'),noteSpan=note.querySelector('span');
          const nRect=note.getBoundingClientRect(),nsRect=noteSpan.getBoundingClientRect(),nCss=getComputedStyle(note);
          const frameIdx=document.querySelector('.sleeve-frame small');
          return {
            mini:{ws:sCss.whiteSpace,font:parseFloat(sCss.fontSize),h:span.offsetHeight,lh:parseFloat(sCss.lineHeight),
                  inside:sRect.left>=bRect.left&&sRect.right<=bRect.right&&sRect.top>=bRect.top&&sRect.bottom<=bRect.bottom},
            note:{display:nCss.display,gap:nsRect.left-nRect.left},
            frameFont:parseFloat(getComputedStyle(frameIdx).fontSize)
          };
        }''')
        assert home_check['mini']['ws']=='nowrap' and home_check['mini']['font']>=10,home_check
        assert home_check['mini']['h']<=home_check['mini']['lh']+2 and home_check['mini']['inside'],home_check
        assert home_check['note']['display']=='flex' and home_check['note']['gap']>80,home_check
        assert home_check['frameFont']>=10,home_check
    page.set_viewport_size({'width':390,'height':844})
    page.locator('[data-action=group]').first.click()
    page.wait_for_function("()=>document.querySelector('.mounted-viewer')&&[...document.querySelectorAll('.slide-frame img')].every(i=>i.complete)")
    assert page.locator('.clean>.film-deck,.clean>.progress').count()==0
    assert page.locator('.mounted-viewer .filmstrip').count()==1
    assert page.locator('.viewer-feed-window').bounding_box()['height']<=52
    assert page.locator('.feed-decision').count()==0
    assert page.locator('.album-chip:not(.more) svg').count()==0
    assert page.locator('.album-chip .box-label').count()>0
    assert page.locator('.lens-corner').count()==4
    geometry=[]
    for width,height in [(320,640),(390,844),(500,900)]:
        page.set_viewport_size({'width':width,'height':height})
        for theme in ['light','dark','black']:
            page.evaluate("theme=>{Appearance.setMode(theme);screen='clean';render()}",theme)
            result=page.evaluate('''()=>{
              const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
              const aperture=box(document.querySelector('.light-surface'));
              const img=document.querySelector('.slide-frame:not([aria-hidden]) img'),b=box(img),css=getComputedStyle(img);
              const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y));
              const edges=[...document.querySelectorAll('.lens-edge')].map(box);
              return {aperture,image:b,edgeOverlap:edges.map(e=>overlap(e,b)),paperOverlap:edges.map(e=>overlap(e,box(img.closest('.adaptive-mount')))),fit:css.objectFit,filter:css.filter,transform:css.transform,opacity:css.opacity,
               hiddenOverlay:getComputedStyle(document.querySelector('.light-surface'),'::after').display,
               overflow:document.documentElement.scrollWidth>innerWidth,footer:box(document.querySelector('.proceed-bar')),viewport:innerHeight};
            }''')
            assert not result['overflow'],result
            assert max(result['edgeOverlap'])<.01,result
            assert max(result['paperOverlap'])>0,result
            assert result['image']['x']>=result['aperture']['x'] and result['image']['right']<=result['aperture']['right'],result
            assert result['fit']=='contain' and result['filter']=='none' and result['transform']=='none' and result['opacity']=='1',result
            assert result['hiddenOverlay']=='none',result
            assert result['footer']['bottom']<=height+1,result
            geometry.append([width,height,theme,result])
            if width==390:page.screenshot(path=str(out/f'viewer-clean-{theme}.png'))
            tops=[]
            for tab in ['exclude','pins','performance','appearance','recycle']:
                page.evaluate("tab=>{screen='settings';settingsTab=tab;render();window.scrollTo(0,0)}",tab)
                tops.append(page.locator('.setting-segment').bounding_box()['y'])
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,theme,tab)
            assert max(tops)-min(tops)<1,(width,theme,tops)
    page.set_viewport_size({'width':390,'height':844})
    page.evaluate("Appearance.setMode('light');start('random');window.firstPhoto=model.current().id")
    # Whole images of very different proportions fit without effects or hidden corners.
    for name,w,h in [('landscape',1800,1200),('portrait',1200,1800),('panorama',3000,700),('square',1000,1000)]:
        page.evaluate('''([w,h])=>{const p=model.current();p.preview='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#9db6af"/><rect x="15" y="15" width="${w-30}" height="${h-30}" fill="none" stroke="#fff1bd" stroke-width="28"/><path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#496b62" stroke-width="5"/><circle cx="${w/2}" cy="${h/2}" r="${Math.min(w,h)/4}" fill="#e1c69a"/><text x="${w/2}" y="${h/2}" text-anchor="middle" font-family="sans-serif" font-size="${Math.min(w,h)/14}" fill="#3b554e">FULL FRAME</text></svg>`);render()}''',[w,h])
        page.wait_for_function("()=>document.querySelector('.slide-frame:not([aria-hidden]) img').complete")
        page.wait_for_function('''()=>{const i=document.querySelector('.slide-frame:not([aria-hidden]) img');return Math.abs(i.getBoundingClientRect().width/i.getBoundingClientRect().height-i.naturalWidth/i.naturalHeight)<.02}''')
        adaptive=page.evaluate('''()=>{const m=document.querySelector('.slide-frame:not([aria-hidden]) .adaptive-mount'),i=m.querySelector('img'),r=m.getBoundingClientRect(),v=document.querySelector('.light-surface').getBoundingClientRect();return {w:r.width,h:r.height,vw:v.width,vh:v.height,font:getComputedStyle(m.querySelector('.film-edge-label')).fontSize,transform:getComputedStyle(m).transform,iw:i.clientWidth,ih:i.clientHeight}}''')
        assert adaptive['w']<=adaptive['vw'] and adaptive['h']<=adaptive['vh'],adaptive
        assert adaptive['font']=='9px' and adaptive['transform']=='none',adaptive
        assert min(adaptive['vw']-adaptive['w'],adaptive['vh']-adaptive['h'])<=3,adaptive
        page.screenshot(path=str(out/f'viewer-{name}.png'))
    # Operation replacement, reverse navigation, zoom and video control remain available.
    page.locator('[data-action=delete]').click()
    page.locator('.viewer-nav.previous').click()
    target=page.evaluate('model.state.pins.find(k=>k!==model.current().albumKey)')
    page.locator(f'.album-chip[data-action=move][data-key="{target}"]').click()
    assert page.evaluate("model.state.draft[firstPhoto].kind==='move'")
    moved=page.locator(f'.viewer-thumb[data-id="{page.evaluate("firstPhoto")}"]')
    assert '移入' in moved.get_attribute('aria-label')
    assert moved.locator('.feed-stamp:not([hidden]) svg').count()==1
    assert page.locator('.viewer-feed-progress').get_attribute('aria-valuenow')==str(page.evaluate('model.state.cursor+1'))
    # Scroll-driven virtualization remains available at its new position inside the viewer.
    page.locator('.filmstrip').evaluate('(e)=>{e.scrollLeft=e.scrollWidth}')
    page.wait_for_timeout(100)
    assert int(page.locator('.viewer-thumb').last.get_attribute('data-index'))==page.evaluate('model.queue().length-1')
    page.locator('.filmstrip').evaluate('(e)=>{e.scrollLeft=0}')
    page.wait_for_timeout(100)
    assert page.locator('.viewer-thumb[data-index="0"]').count()==1
    page.locator('.viewer-nav.previous').click()
    page.locator('.slide-frame:not([aria-hidden]) img').click()
    expect(page.locator('#dialog')).to_have_attribute('open','')
    page.evaluate("document.getElementById('dialog').close()")
    page.evaluate("model.current().mime='video/mp4';render()")
    assert page.locator('.slide-frame:not([aria-hidden]) .video-play:not([disabled])').count()==1
    page.evaluate("model.current().mime='image/jpeg';render()")
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate("window.oldCursor=model.state.cursor;navigateFrame(1)")
    page.wait_for_function('()=>advancing')
    # Freeze all transport parts at the same instant to inspect the actual in-between view.
    motion=page.evaluate('''()=>{const animations=[...filmAnimations];animations.forEach(a=>{a.pause();a.currentTime=260});return animations.map(a=>({className:a.effect.target.className,duration:a.effect.getTiming().duration,transform:getComputedStyle(a.effect.target).transform}))}''')
    assert any(x['className']=='viewer-plunger' for x in motion),motion
    assert all(x['duration']==520 for x in motion),motion
    page.screenshot(path=str(out/'viewer-transport-midpoint.png'))
    page.evaluate('filmAnimations.forEach(a=>a.finish())')
    page.wait_for_function('()=>!advancing');assert page.evaluate('model.state.cursor===oldCursor+1')
    # Rapid reversal drains to the intended frame without accumulating animations.
    page.evaluate('navigateFrame(1);navigateFrame(1);navigateFrame(-1)')
    page.wait_for_function('()=>!advancing&&!navigationDraining')
    assert page.evaluate('model.state.cursor===oldCursor+2')
    page.emulate_media(reduced_motion='reduce')
    page.evaluate('navigateFrame(-1)');assert page.evaluate('!advancing')
    # Native status inset must not push the bottom controls beyond the phone viewport.
    page.set_viewport_size({'width':320,'height':640})
    page.evaluate("document.documentElement.classList.add('native-edge');onNativeInsets(28);render()")
    assert page.locator('.proceed-bar').bounding_box()['y']+page.locator('.proceed-bar').bounding_box()['height']<=641
    page.evaluate("document.documentElement.classList.remove('native-edge');onNativeInsets(0)")
    page.set_viewport_size({'width':390,'height':844})
    # Each staged choice is visible in the sole preview strip before transport begins.
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate("window.marked=model.current().id;decide('delete')")
    assert '待删除' in page.locator(f'.viewer-thumb[data-id="{page.evaluate("marked")}"]').get_attribute('aria-label')
    page.wait_for_function('()=>!advancing')
    page.emulate_media(reduced_motion='reduce')
    page.evaluate('model.state.cursor=model.queue().length-1;render()')
    page.locator('[data-action=keep]').click()
    expect(page.locator('.finished strong')).to_have_text('片盒已看完。')
    page.locator('[data-action=previous]').first.click()
    assert page.locator('.mounted-viewer .filmstrip').count()==1
    for design in ['classic','museum','viewer']:
        page.evaluate("design=>{Appearance.setDesign(design);screen='settings';render();screen='clean';render()}",design)
        assert page.locator('.mounted-viewer').count()==(1 if design=='viewer' else 0)
    for screen in ['home','cover','settings','review','trash']:
        page.evaluate("value=>{if(value==='trash')openTrash();else{screen=value;settingsTab='appearance';render()}window.scrollTo(0,0)}",screen)
        page.screenshot(path=str(out/f'viewer-{screen}-light.png'),full_page=True)
    # A real touch pan on the lower strip scrolls thumbnails without navigating the photo.
    touch=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce')
    touch.route('https://app.local/**',serve)
    tp=touch.new_page();tp.on('pageerror',lambda e:errors.append(str(e)))
    tp.goto('https://app.local/index.html')
    tp.evaluate("Appearance.setDesign('viewer');start('random');window.initial=model.state.cursor")
    rect=tp.locator('.filmstrip').bounding_box();y=rect['y']+30
    cdp=touch.new_cdp_session(tp)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':rect['x']+rect['width']-10,'y':y}]})
    for step in range(1,9):
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':rect['x']+rect['width']-10-step*23,'y':y}]})
        tp.wait_for_timeout(20)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    tp.wait_for_timeout(200)
    assert tp.evaluate("document.querySelector('.filmstrip').scrollLeft>80&&model.state.cursor===initial&&!document.querySelector('#dialog').open")
    touch.close()
    assert not errors,errors
    (out/'viewer-results.json').write_text(json.dumps({'geometry':geometry,'motion':motion,'errors':errors},ensure_ascii=False,indent=2),encoding='utf-8')
    browser.close()
print('Viewer: geometry, full-frame media, themes, persistence, operation replacement and transport passed.')
