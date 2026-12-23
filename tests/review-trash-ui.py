"""Isolated browser demo checks; never accesses Android media or personal browser data."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
out = root / 'app/build/qa-0.7.0'
out.mkdir(parents=True, exist_ok=True)
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root/'app/src/main/assets')))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    print('Launching isolated browser', flush=True)
    executable=os.environ.get('SHIGUANG_TEST_BROWSER')
    browser = p.chromium.launch(headless=True, timeout=20000, **({'executable_path':executable} if executable else {}))
    page = browser.new_page(viewport={'width':390, 'height':844}, reduced_motion='reduce',has_touch=True)
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    # Seed a mixed decision fixture in an isolated demo, then exercise actual UI actions.
    page.evaluate('''() => {
      model.state.excluded=[];
      model.start('random',null,20,()=>.5);
      for(let i=0;i<12;i++){
        const photo=model.current();
        if(i<6)model.decide('delete');
        else {
          const name=i<9?'归档 A':'归档 B',path='Pictures/'+name+'/';
          model.decide('move',{name,path,volume:photo.volume,key:Gallery.albumKey(photo.volume,path)});
        }
      }
      save();screen='review';render();
    }''')
    expect(page.locator('.contact-group')).to_have_count(3)
    expect(page.locator('.contact-cell')).to_have_count(12)
    expect(page.locator('.review-row')).to_have_count(0)
    for width in (320,390,500):
        page.set_viewport_size({'width':width,'height':844})
        overflow=page.evaluate('document.documentElement.scrollWidth > innerWidth')
        if overflow:
            page.screenshot(path=str(out/f'overflow-{width}.png'))
            print(page.evaluate('''()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>[e.tagName,e.className,e.getBoundingClientRect().width,e.getBoundingClientRect().right]).slice(0,20)'''),flush=True)
        assert not overflow, width
        cols=page.locator('.contact-grid').first.evaluate('(e)=>getComputedStyle(e).gridTemplateColumns.split(" ").length')
        assert cols == (5 if width>=460 else 4), (width,cols)
    page.set_viewport_size({'width':390,'height':844})
    page.screenshot(path=str(out/'review-grid.png'))
    page.locator('[data-action="reviewPreview"]').first.click()
    expect(page.locator('#dialog')).to_be_visible()
    page.locator('#closePreview').click()
    page.locator('[data-action="remove"]').first.click()
    expect(page.locator('.contact-cell')).to_have_count(11)
    expect(page.locator('[data-action="confirm"]')).to_contain_text('11')
    page.locator('[data-action="confirm"]').click()
    page.locator('#cancelDialog').click()
    expect(page.locator('.contact-cell')).to_have_count(11)
    page.locator('[data-action="confirm"]').click()
    page.locator('#confirmDialog').click()
    expect(page.locator('.contact-cell')).to_have_count(0)
    page.locator('[data-action="trash"]').first.click()
    expect(page.locator('.contact-cell')).to_have_count(5)
    expect(page.locator('[data-action="purge"]')).to_be_disabled()
    page.locator('[data-action="trashPreview"]').first.click()
    expect(page.locator('#dialog')).to_be_visible()
    page.locator('#closePreview').click()
    page.locator('[data-action="trashToggle"]').first.click()
    expect(page.locator('.contact-cell.selected')).to_have_count(1)
    page.locator('[data-action="purge"]').click()
    page.locator('#cancelDialog').click()
    expect(page.locator('.contact-cell')).to_have_count(5)
    page.locator('[data-action="purge"]').click()
    page.locator('#confirmDialog').click()
    expect(page.locator('.contact-cell')).to_have_count(4)
    page.screenshot(path=str(out/'trash.png'))
    page.locator('[data-action="trashBack"]').click()
    expect(page.locator('.clean-title')).to_have_text('确认整理')
    page.locator('[data-action="trash"]').first.click()
    expect(page.locator('.contact-cell')).to_have_count(4)
    # Exclusions still apply inside the recycle bin.
    count=page.evaluate('''()=>{model.state.excluded=[trashPhotos[0].albumKey];render();return visibleTrash().length;}''')
    expect(page.locator('.contact-cell')).to_have_count(count)
    # Large lists append on scroll; selection includes items beyond the rendered viewport.
    page.evaluate('''()=>{model.state.excluded=[];const p=trashPhotos[0];trashPhotos=Array.from({length:105},(_,i)=>({...p,id:'limit:'+i}));trashLimit=100;trashSelection.clear();render();}''')
    page.locator('[data-action="trashSelect"]').click()
    expect(page.locator('.contact-cell.selected')).to_have_count(100)
    page.locator('.trash-page .review-scroll').evaluate('(e)=>e.scrollTop=e.scrollHeight')
    expect(page.locator('.contact-cell')).to_have_count(105)
    assert page.evaluate('selectedTrash().length')==105
    page.locator('[data-action="trashToggle"]').last.click()
    assert page.evaluate('selectedTrash().length')==104
    # Performance settings persist independently from the cleanup draft.
    page.evaluate("screen='settings';settingsTab='performance';render();")
    slider=page.locator('#performanceBudget')
    slider.focus()
    slider.press('End')
    expect(page.locator('#performanceName')).to_have_text('极高')
    expect(page.locator('#performanceDetail')).to_contain_text('128 MB')
    assert page.evaluate("localStorage.getItem('shiguang-performance')")=='4'
    page.locator('.performance-panel').screenshot(path=str(out/'performance-settings.png'))
    page.reload()
    assert page.evaluate('performanceBudget.level')==4
    page.evaluate("screen='settings';settingsTab='performance';render();")
    page.locator('[data-action="resetPerformance"]').click()
    expect(page.locator('#performanceName')).to_have_text('流畅')
    # Real transport animations reuse the stage, rail, stock, and overlapping images.
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate('''()=>{
      model.state.excluded=[];model.state.hideReviewed=false;model.state.draft={};
      model.start('random',null,20,()=>.5);screen='clean';render();
      window.savedStage=document.querySelector('.photo-stage');
      window.savedRail=document.querySelector('.slide-rail');
      window.savedStock=document.querySelector('.slide-stock');
      window.savedNext=document.querySelectorAll('.slide-frame')[3].querySelector('img');
    }''')
    page.locator('.photo-stage [data-action="next"]').click()
    page.wait_for_function('()=>!advancing && !navigationDraining')
    assert page.evaluate("savedStage===document.querySelector('.photo-stage') && savedRail===document.querySelector('.slide-rail') && savedStock===document.querySelector('.slide-stock')")
    assert page.evaluate("savedNext===document.querySelectorAll('.slide-frame')[2].querySelector('img')")
    page.evaluate('for(let i=0;i<6;i++)navigateFrame(1);')
    page.wait_for_function('()=>!advancing && !navigationDraining && model.state.cursor===7')
    expect(page.locator('.slide-frame')).to_have_count(5)
    assert page.evaluate("document.querySelector('.slide-rail').getBoundingClientRect().left===savedRail.getBoundingClientRect().left")
    page.evaluate('for(let i=0;i<7;i++)navigateFrame(-1);')
    page.wait_for_function('()=>!advancing && !navigationDraining && model.state.cursor===0')
    expect(page.locator('.slide-frame')).to_have_count(5)
    page.wait_for_function('()=>activeWarm===null && warmImages.size>0')
    assert page.evaluate('warmImages.size<=performanceBudget.preload*2+1')
    # Enlarged details: desktop double click, touch pinch/double tap, pan vs navigation.
    page.locator('.photo-stage').click()
    expect(page.locator('.preview-details')).to_contain_text('文件大小')
    expect(page.locator('.preview-details')).to_contain_text('保存时间')
    expect(page.locator('.preview-details')).to_contain_text('文件目录')
    assert page.evaluate("document.querySelector('.preview-details').textContent.includes(Gallery.savedTime(model.current()))")
    viewer=page.locator('.preview-viewer')
    viewer.dblclick()
    page.wait_for_function('()=>previewController.zoom.scale===2.5')
    box=viewer.bounding_box();cx=box['x']+box['width']/2;cy=box['y']+box['height']/2
    page.mouse.move(cx,cy);page.mouse.down();page.mouse.move(cx+85,cy+25,steps=5);page.mouse.up()
    assert page.evaluate('model.state.cursor')==0
    assert page.evaluate('Math.abs(previewController.zoom.x)>0')
    page.locator('#resetZoom').click()
    session=page.context.new_cdp_session(page)
    def touch(kind,points):
        session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i,'radiusX':3,'radiusY':3} for i,x,y in points]})
    touch('touchStart',[(1,cx-35,cy),(2,cx+35,cy)])
    touch('touchMove',[(1,cx-70,cy),(2,cx+70,cy)])
    touch('touchMove',[(1,cx-90,cy),(2,cx+90,cy)])
    touch('touchEnd',[])
    page.wait_for_function('()=>previewController.zoom.scale>2')
    assert page.evaluate('model.state.cursor')==0
    page.screenshot(path=str(out/'preview-zoom.png'))
    page.locator('#resetZoom').click()
    for _ in range(2):touch('touchStart',[(1,cx,cy)]);touch('touchEnd',[])
    page.wait_for_function('()=>previewController.zoom.scale===2.5')
    # A cancelled pinch must not leave a stale pointer or trigger a swipe.
    touch('touchStart',[(1,cx-35,cy),(2,cx+35,cy)])
    touch('touchCancel',[])
    assert page.evaluate('model.state.cursor')==0
    page.locator('#resetZoom').click()
    touch('touchStart',[(1,cx+80,cy)])
    touch('touchMove',[(1,cx-80,cy)])
    touch('touchEnd',[])
    page.wait_for_function('()=>!advancing && !navigationDraining && model.state.cursor===1')
    assert page.evaluate('previewController.zoom.scale')==1
    for width,height in ((320,640),(844,390),(390,844)):
        page.set_viewport_size({'width':width,'height':height})
        page.wait_for_function('()=>document.querySelector(".preview-viewer").clientHeight>0')
        close=page.locator('#closePreview').bounding_box()
        assert close['y']+close['height']<=height, (width,height,close)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.screenshot(path=str(out/'preview-details.png'))
    page.locator('#closePreview').click()
    expect(page.locator('.proceed')).to_have_text('处理')
    for name in ('delete','keep'):
        bounds=page.locator(f'.action.{name} .action-circle').bounding_box()
        assert bounds['width']>bounds['height']*1.5
    page.locator('[data-action="settings"]').click()
    assert page.evaluate('warmImages.size===0')
    assert not errors, errors
    print('PASS: review/trash, performance settings, rapid film transport, pinch/double-click/double-tap/pan/reset/cancel, fit-mode swipe, metadata, rectangle actions and Chinese action label.', flush=True)
    browser.close()
server.shutdown()
