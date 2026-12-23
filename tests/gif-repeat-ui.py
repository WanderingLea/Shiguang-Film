"""GIF motion and repeat-round browser checks, using generated test frames only."""
from pathlib import Path
from urllib.parse import urlparse
from io import BytesIO
import os
from PIL import Image
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1]
frames=[Image.new('RGB',(90,90),c) for c in ('#cf4422','#225acb')]
gif=BytesIO();frames[0].save(gif,format='GIF',save_all=True,append_images=frames[1:],duration=300,loop=0)
still=BytesIO();frames[0].save(still,format='PNG')
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def serve(route):
        path=urlparse(route.request.url).path
        if path.startswith(('/animation/','/trash-animation/')):route.fulfill(content_type='image/gif',body=gif.getvalue())
        elif path.startswith(('/preview/','/thumb/')):route.fulfill(content_type='image/png',body=still.getvalue())
        else:
            file=root/'app/src/main/assets'/path.lstrip('/')
            if file.exists():route.fulfill(path=str(file))
            else:route.fulfill(status=404,body='missing')
    page.route('https://app.local/**',serve)
    page.goto('https://app.local/index.html')
    page.evaluate('''()=>{
      model.state.excluded=[];model.start('random',null,6);
      for(const p of model.queue()){delete p.preview;p.name='motion.GIF';p.mime='image/gif';}
      screen='clean';render();
    }''')
    current=page.locator('.slide-frame').nth(2).locator('img')
    expect(current).to_have_attribute('src',__import__('re').compile('/animation/'))
    assert '/preview/' in page.locator('.slide-frame').nth(3).locator('img').get_attribute('src')
    def animated(locator):
        page.wait_for_function('()=>[...document.images].some(i=>i.src.includes("/animation/")&&i.complete&&i.naturalWidth>0)')
        box=locator.bounding_box();clip={'x':box['x']+box['width']/2-5,'y':box['y']+box['height']/2-5,'width':10,'height':10}
        colors=set()
        for _ in range(5):
            colors.add(Image.open(BytesIO(page.screenshot(clip=clip))).convert('RGB').getpixel((5,5)))
            if len(colors)>1:return
            page.wait_for_timeout(170)
        raise AssertionError('GIF did not advance frames')
    animated(current)
    page.locator('.photo-stage').click()
    animated(page.locator('.preview-current img'))
    page.locator('#closePreview').click()
    # Finish a round with retained images, then start another without the home-screen detour.
    page.evaluate('''()=>{
      for(const p of model.photos)p.preview=demoImage(Number(p.id.split(':')[1]));
      while(model.current())model.decide('keep');
      model.settlePassive();resultText='本轮整理完成';screen='review';render();
    }''')
    expect(page.locator('[data-action=repeatCleanup]')).to_be_visible()
    page.locator('[data-action=repeatCleanup]').click()
    expect(page.locator('.photo-stage')).to_be_visible()
    assert page.evaluate('model.queue().length')==6
    assert page.evaluate('model.queue().every(p=>model.state.reviewed[p.id]!==p.fingerprint)')
    # Exhausted scope returns to the mode chooser, with no fake new round.
    page.evaluate("for(const p of model.visible())model.state.reviewed[p.id]=p.fingerprint;screen='review';resultText='完成';render();")
    page.locator('[data-action=repeatCleanup]').click()
    expect(page.locator('.home-page')).to_be_visible()
    assert not errors,errors
    print('PASS: changing GIF frames on light table and detail; static neighbors; repeat count, reviewed filtering and exhausted-scope fallback.')
    browser.close()
