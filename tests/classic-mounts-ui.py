"""Opt-in switches, real-print palettes, reference layouts and photo aperture isolation."""
from pathlib import Path
from urllib.parse import urlparse
import os,json
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-0.20.0';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    def serve(route):
        path=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if path.is_file():route.fulfill(path=str(path))
        else:route.abort()
    ctx.route('https://app.local/**',serve)
    # Upgrade from v1's implicit harmony default must also start with yellow stock.
    ctx.add_init_script("localStorage.setItem('shiguang-slide-mounts-v1','harmony')")
    ctx.add_init_script("window.sampleCalls=0;{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...args){sampleCalls++;return original.apply(this,args)};}")
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://app.local/index.html')
    assert page.evaluate("SlideMounts.mode==='original'")
    page.evaluate("Appearance.setDesign('viewer');screen='settings';settingsTab='appearance';render()")
    original=page.get_by_role('radio',name='经典黄框',exact=True)
    dynamic=page.get_by_role('radio',name='照片取色',exact=True)
    classic=page.get_by_role('radio',name='经典复刻',exact=True)
    expect(original).to_have_attribute('aria-checked','true');expect(dynamic).to_have_attribute('aria-checked','false');expect(classic).to_have_attribute('aria-checked','false')
    page.evaluate("start('random')")
    baseline=page.locator('.slide-frame:not([aria-hidden]) .adaptive-mount').evaluate('(e)=>getComputedStyle(e).backgroundImage')
    assert '231, 173, 72' in baseline
    assert page.locator('.mount-imprint:visible').count()==0
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    classic.click();expect(classic).to_have_attribute('aria-checked','true');expect(dynamic).to_have_attribute('aria-checked','false');expect(original).to_have_attribute('aria-checked','false')
    page.reload();assert page.evaluate("SlideMounts.mode==='realistic'")
    page.evaluate("screen='clean';render()")
    results=[]
    for index,style in enumerate(['kodak-red','ansco','kodak-gold','kodak-corner','ektachrome']):
        page.evaluate('''style=>{model.state.cursor=model.queue().findIndex(p=>SlideMounts.classicFor(p.id).id===style);const p=model.current();
          p.fingerprint='reference-'+style;p.camera='';p.shooting={};
          p.preview='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#8ea5a4"/><circle cx="880" cy="185" r="83" fill="#e3ca90"/><path d="M0 800V500L400 170L900 800Z" fill="#406e73"/><path d="M380 800L900 360L1200 500V800Z" fill="#a5b5a3"/></svg>');render();}''',style)
        page.wait_for_function("()=>document.querySelector('.slide-frame:not([aria-hidden]) img').complete")
        page.wait_for_timeout(80)
        info=page.evaluate('''()=>{const m=document.querySelector('.slide-frame:not([aria-hidden]) .adaptive-mount'),s=document.querySelector('.viewer-thumb.active .feed-mount'),i=m.querySelector('img');const box=e=>e.getBoundingClientRect(),r=box(i);const overlap=e=>{const q=box(e);return Math.max(0,Math.min(q.right,r.right)-Math.max(q.x,r.x))*Math.max(0,Math.min(q.bottom,r.bottom)-Math.max(q.y,r.y))};return {style:m.dataset.classicStyle,thumb:s.dataset.classicStyle,paper:getComputedStyle(m).getPropertyValue('--classic-paper'),thumbPaper:getComputedStyle(s).getPropertyValue('--classic-paper'),letterOverlap:[...m.querySelectorAll('.mount-imprint b,.film-edge-label')].filter(e=>box(e).height).map(overlap),filter:getComputedStyle(i).filter,transform:getComputedStyle(i).transform,fit:getComputedStyle(i).objectFit,feedHeight:box(document.querySelector('.viewer-feed-window')).height}}''')
        assert info['style']==info['thumb']==style and info['paper']==info['thumbPaper'],info
        assert max(info['letterOverlap'])<.1 and info['filter']=='none' and info['transform']=='none' and info['fit']=='contain',info
        assert info['feedHeight']<=52,info
        assert page.locator('.viewer-thumb.active .mount-imprint').evaluate('(e)=>getComputedStyle(e).overflow')=='hidden'
        assert page.locator('.viewer-thumb.active .mount-brand').evaluate('(e)=>getComputedStyle(e).fontSize')=='10px'
        results.append(info);page.screenshot(path=str(out/f'classic-{index+1}.png'))
        # Classical paper/ink remain fixed even when the underlying photo changes colour.
        page.evaluate("const p=model.current();p.preview=p.preview.replace('%238ea5a4','%23db3954');p.fingerprint+='-edit';render()")
        assert page.locator('.slide-frame:not([aria-hidden]) .adaptive-mount').evaluate('(e)=>getComputedStyle(e).getPropertyValue("--classic-paper")')==info['paper']
    assert page.evaluate('sampleCalls')==0
    # Mode changes stay mutually exclusive, nor let v1 overwrite an explicit v2 choice.
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    dynamic.click();expect(dynamic).to_have_attribute('aria-checked','true');expect(classic).to_have_attribute('aria-checked','false');expect(original).to_have_attribute('aria-checked','false')
    page.locator('.mount-options [data-action=mountMode][data-value=contrast]').click()
    page.reload();assert page.evaluate("SlideMounts.mode==='contrast'")
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    classic.click();assert page.evaluate("SlideMounts.mode==='realistic'")
    original.click();assert page.evaluate("SlideMounts.mode==='original'")
    page.reload();assert page.evaluate("SlideMounts.mode==='original'")
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    for palette in ['light','dark','black']:
        for width in [320,390,500]:
            page.set_viewport_size({'width':width,'height':844})
            page.evaluate("p=>{Appearance.setMode(p);screen='settings';render()}",palette)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            for mode in ['original','harmony','realistic']:
                page.evaluate("m=>{SlideMounts.setMode(m);render()}",mode)
                for button in page.locator('.mount-cards button').all():assert button.bounding_box()['width']>=40
            if width==390:page.locator('.mount-settings').screenshot(path=str(out/f'switches-{palette}.png'))
    # Very long photos keep the ink outside the image; frame labels never scale with geometry.
    page.evaluate("screen='clean';const p=model.current();p.preview=p.preview.replace('width%3D%221200%22%20height%3D%22800%22','width%3D%22200%22%20height%3D%224000%22');p.fingerprint+='tall';render()")
    page.wait_for_timeout(150)
    assert page.locator('.slide-frame:not([aria-hidden]) .film-edge-label').last.evaluate('(e)=>getComputedStyle(e).fontSize')=='9px'
    assert not errors,errors
    (out/'classic-results.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
    browser.close()
print('PASS: yellow defaults/upgrade, exclusive persistent switches, five fixed reference palettes, matching thumbnails, typography/aperture isolation and theme layouts.')
