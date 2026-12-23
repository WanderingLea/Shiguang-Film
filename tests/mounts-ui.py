"""Adaptive mounts: appearance, identity, cache, gestures and stale loads on synthetic media."""
from pathlib import Path
from urllib.parse import urlparse
import json,os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'app/build/qa-0.19.0';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    def serve(route):
        path=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if path.is_file():route.fulfill(path=str(path))
        else:route.abort()
    context.route('https://app.local/**',serve)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://app.local/index.html')
    page.evaluate("Appearance.setDesign('viewer');SlideMounts.setMode('harmony');start('random')")
    page.wait_for_function("()=>document.querySelector('.slide-frame:not([aria-hidden]) [data-mount-ready=true]')")
    def current():
        return page.evaluate('''()=>{const m=document.querySelector('.slide-frame:not([aria-hidden]) .adaptive-mount'),s=document.querySelector('.viewer-thumb.active .feed-mount'),i=m.querySelector('img'),css=getComputedStyle(m);return {key:m.dataset.mountKey,style:m.dataset.mountStyle,colour:css.getPropertyValue('--mount-accent'),thumbKey:s?.dataset.mountKey,thumbStyle:s?.dataset.mountStyle,thumbColour:s?getComputedStyle(s).getPropertyValue('--mount-accent'):null,background:css.backgroundImage,filter:getComputedStyle(i).filter,fit:getComputedStyle(i).objectFit,transform:getComputedStyle(i).transform}}''')
    first=current();assert first['key']==first['thumbKey'] and first['style']==first['thumbStyle'] and first['colour']==first['thumbColour'],first
    assert first['filter']=='none' and first['fit']=='contain' and first['transform']=='none'
    page.wait_for_timeout(900)
    # Persisted colours are immediately available after a process/page restart.
    page.reload();page.evaluate("screen='clean';render()")
    page.wait_for_function("()=>document.querySelector('.slide-frame:not([aria-hidden]) [data-mount-ready=true]')")
    restored=current();assert restored['key']==first['key'] and restored['colour']==first['colour'] and restored['style']==first['style']
    # Each style, in both colour modes, at different image proportions.
    report=[]
    for idx,style in enumerate(['band','rule','stripe','corners','label']):
        page.evaluate('''([idx,style])=>{
          model.state.cursor=model.queue().findIndex(p=>SlideMounts.styles[SlideMounts.hash(p.id)%5]===style);
          const p=model.current();
          p.fingerprint='qa-'+idx;p.dateTaken='2025-10-18';
          const colours=[['#3c7a89','#a1c2b6','#d7ccab'],['#b46854','#d1ac7b','#6c655d'],['#556b44','#9eab77','#decfa6'],['#85719a','#c3aabc','#5d6981'],['#aa8447','#e1c693','#628592']][idx];
          const w=idx===2?700:1200,h=idx===2?1100:800;
          p.preview='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${colours[1]}"/><circle cx="${w*.72}" cy="${h*.25}" r="${h*.12}" fill="${colours[2]}"/><path d="M0 ${h*.6}L${w*.35} ${h*.25}L${w*.85} ${h}H0Z" fill="${colours[0]}"/><path d="M${w*.3} ${h}L${w*.82} ${h*.4}L${w} ${h*.6}V${h}Z" fill="${colours[2]}"/></svg>`);
          render();
        }''',[idx,style])
        page.wait_for_function("()=>document.querySelector('.slide-frame:not([aria-hidden]) [data-mount-ready=true]')")
        for mode in ['harmony','contrast']:
            page.evaluate("m=>{SlideMounts.setMode(m);render()}",mode)
            page.wait_for_timeout(80)
            result=current();assert result['style']==style and result['colour']==result['thumbColour'],result
            assert 'none'!=result['background']
            report.append({'mode':mode,**result})
            page.screenshot(path=str(out/f'mount-{idx+1}-{mode}.png'))
    # Original option and theme isolation; real buttons save/reload correctly.
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    page.locator('.mount-cards [data-action=mountMode][data-value=original]').click()
    page.reload();assert page.evaluate("SlideMounts.mode==='original'")
    page.evaluate("screen='clean';render()")
    original=page.locator('.slide-frame:not([aria-hidden]) .adaptive-mount').evaluate('(e)=>getComputedStyle(e).backgroundImage')
    assert '231, 173, 72' in original,original
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    page.locator('.mount-cards [data-action=mountMode][data-value=harmony]').click()
    page.locator('.mount-options [data-action=mountMode][data-value=contrast]').click()
    assert page.evaluate("SlideMounts.mode==='contrast'")
    for theme in ['light','dark','black']:
        for width,height in [(320,640),(390,844),(500,900)]:
            page.set_viewport_size({'width':width,'height':height})
            page.evaluate("theme=>{Appearance.setMode(theme);screen='settings';render()}",theme)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if width==390:page.locator('.mount-settings').screenshot(path=str(out/f'mount-settings-{theme}.png'))
    page.evaluate("Appearance.setDesign('museum');screen='clean';render()")
    assert page.locator('.adaptive-mount[data-mount-key]').count()==0
    page.evaluate("Appearance.setDesign('viewer');Appearance.setMode('light');SlideMounts.setMode('harmony');start('random')")
    # Fast navigation and virtualized feed repaint never assign a late load to the wrong ID.
    page.evaluate("for(let i=0;i<12;i++){model.state.cursor=i%model.queue().length;render()}")
    page.wait_for_function("()=>document.querySelector('.slide-frame:not([aria-hidden]) [data-mount-ready=true]')")
    final=current();assert final['key']==final['thumbKey'] and final['colour']==final['thumbColour'],final
    page.locator('.filmstrip').evaluate('(e)=>{e.scrollLeft=e.scrollWidth}')
    page.wait_for_function("()=>{const t=[...document.querySelectorAll('.viewer-thumb')].at(-1);return !!t?.querySelector('[data-mount-ready=true]');}",timeout=5000)
    assert page.locator('.viewer-thumb').last.locator('[data-mount-ready=true]').count()==1
    assert not errors,errors
    (out/'mount-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    browser.close()
print('Adaptive mounts: matching frames, persisted palettes, 5 layouts, colour modes, theme isolation and fast navigation passed.')
