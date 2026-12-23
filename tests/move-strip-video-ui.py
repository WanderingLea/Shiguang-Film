"""Synthetic fixtures only: move collision resolution, scroll-driven film, inline video."""
from pathlib import Path
from urllib.parse import urlparse
import os,re,subprocess
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-0.9.0'
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    if not (out/'fixture.webm').exists() or (out/'fixture.webm').stat().st_size<100:
        payload=page.evaluate("""async()=>{const canvas=document.createElement('canvas');canvas.width=160;canvas.height=120;const ctx=canvas.getContext('2d'),stream=canvas.captureStream(12),recorder=new MediaRecorder(stream,{mimeType:'video/webm'}),chunks=[];recorder.ondataavailable=e=>chunks.push(e.data);let n=0;const timer=setInterval(()=>{ctx.fillStyle=n++%2?'#ac6748':'#426e83';ctx.fillRect(0,0,160,120);ctx.fillStyle='#efead5';ctx.fillRect(n%140,30,20,60);},80);recorder.start();await new Promise(resolve=>setTimeout(resolve,4000));await new Promise(resolve=>{recorder.onstop=resolve;recorder.stop();});clearInterval(timer);stream.getTracks().forEach(t=>t.stop());return Array.from(new Uint8Array(await new Blob(chunks,{type:'video/webm'}).arrayBuffer()));}""")
        (out/'fixture.webm').write_bytes(bytes(payload))
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(out/'fixture.webm'),'-c','copy',str(out/'fixture-seekable.webm')],check=True)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def serve(route):
        path=urlparse(route.request.url).path
        if path=='/fixture.webm':
            data=(out/'fixture-seekable.webm').read_bytes();total=len(data);headers={'Accept-Ranges':'bytes'};span=route.request.headers.get('range')
            if span:
                match=re.fullmatch(r'bytes=(\d+)-(\d*)',span);start=int(match[1]);end=min(total-1,int(match[2]) if match[2] else total-1)
                headers['Content-Range']=f'bytes {start}-{end}/{total}';data=data[start:end+1]
            headers['Content-Length']=str(len(data));route.fulfill(status=206 if span else 200,body=data,content_type='video/webm',headers=headers);return
        file=root/'app/src/main/assets'/path.lstrip('/')
        if file.is_file():route.fulfill(path=str(file))
        else:route.fulfill(status=404,body='missing')
    page.route('https://app.local/**',serve);page.goto('https://app.local/index.html')
    page.evaluate('''()=>{
      model.state.excluded=[];const a=model.albums[0],b=model.albums[1];
      model.setLibrary([0,1,2].map((i)=>({...model.photos[i],id:'f'+i,name:i===2?'duplicate_1.png':'duplicate.png',mime:'image/png',path:i===0?a.path:b.path,albumKey:i===0?a.key:b.key,albumName:i===0?a.name:b.name})),[a,b]);
      model.start('album',a.key);model.decide('move',b);screen='review';render();
    }''')
    # Both preflight-visible conflicts and failed execution expose the option.
    expect(page.locator('[data-action=moveRename]')).to_have_count(1)
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    assert page.evaluate("model.state.draft.f0.failure.code==='name_conflict'&&model.photos.find(p=>p.id==='f0').name==='duplicate.png'")
    page.locator('[data-action=moveRename]').click()
    expect(page.locator('#moveNameInput')).to_have_attribute('placeholder','duplicate.png')
    page.locator('input[value=manual]').check();page.locator('#moveNameInput').fill('新的名字')
    expect(page.locator('#moveNamePreview')).to_contain_text('新的名字.png')
    page.locator('#cancelMoveRename').click()
    assert page.evaluate('!model.state.draft.f0.rename')
    page.locator('[data-action=moveRename]').click();page.locator('input[value=manual]').check()
    page.locator('#moveNameInput').fill('../bad');page.locator('#saveMoveRename').click()
    expect(page.locator('#moveNameError')).not_to_be_empty()
    page.locator('#moveNameInput').fill('duplicate.png');page.locator('#saveMoveRename').click()
    assert page.evaluate("model.photos.find(p=>p.id==='f0').name==='duplicate.png'")
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    assert page.evaluate("model.state.draft.f0.failure.code==='name_conflict'")
    page.locator('[data-action=moveRename]').click();page.locator('input[value=auto]').check();page.locator('#saveMoveRename').click()
    page.screenshot(path=str(out/'move-conflict-options.png'))
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    assert page.evaluate("model.photos.find(p=>p.id==='f0').name==='duplicate_2.png'&&model.executionPlan().length===0")
    assert page.evaluate("model.photos.find(p=>p.id==='f1').name==='duplicate.png'")
    # A 2000-frame queue has the complete scroll extent with only a bounded DOM window.
    page.evaluate('''()=>{
      const template=model.photos[0];model=new Gallery.Model();const a={key:template.albumKey,path:template.path,volume:template.volume,name:template.albumName};
      model.setLibrary(Array.from({length:2000},(_,i)=>({...template,id:'long'+i,name:'Frame'+i+'.jpg',mime:'image/jpeg',fingerprint:'long'+i})),[a]);model.start('album',a.key);screen='clean';render();
    }''')
    assert page.locator('.thumb').count()<40
    assert page.evaluate("document.querySelector('.filmstrip').scrollWidth>80000")
    for index in [250,1000,1999,1700,500,0]:
        page.locator('.filmstrip').evaluate('(el,index)=>el.scrollLeft=index*43',index)
        expect(page.locator(f'.thumb[data-index="{index}"]')).to_be_visible()
        assert page.evaluate('model.state.cursor')==0
        assert page.locator('.thumb').count()<40
    page.locator('.filmstrip').evaluate('(el)=>el.scrollLeft=1500*43')
    page.locator('.thumb[data-index="1500"]').click()
    assert page.evaluate('model.state.cursor')==1500
    # Inline video advances in time and seeks; only the current pane owns a player.
    page.evaluate('''()=>{
      model.photos[1500].mime='video/webm';model.photos[1500].name='video.webm';model.photos[1500].videoUrl='https://app.local/fixture.webm';render();
    }''')
    expect(page.locator('.photo-stage>.video-play')).to_have_count(0)
    expect(page.locator('.slide-frame:not([aria-hidden]) .video-play')).to_have_count(1)
    page.locator('.slide-frame:not([aria-hidden]) .video-play').click()
    video=page.locator('.preview-current video');expect(video).to_have_count(1)
    page.wait_for_function("()=>document.querySelector('video').currentTime>.2")
    page.evaluate("document.querySelector('video').pause();document.querySelector('video').currentTime=2.5")
    page.wait_for_timeout(600)
    page.wait_for_function("()=>document.querySelector('video').currentTime>=2.4&&!document.querySelector('video').seeking",timeout=5000)
    assert page.locator('#dialog video').count()==1
    page.evaluate("window.oldVideo=document.querySelector('video')")
    page.locator('.preview-nav.next').click()
    expect(page.locator('#dialog video')).to_have_count(0)
    assert page.evaluate("oldVideo.paused&&!oldVideo.getAttribute('src')")
    page.locator('#closePreview').click()
    # Real animation: play button and its frame must travel by the same distance.
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate("model.state.cursor=1500;render();window.frame=document.querySelector('.slide-frame:not([aria-hidden])');window.playButton=frame.querySelector('.video-play');window.offsetBefore=playButton.getBoundingClientRect().x-frame.getBoundingClientRect().x;navigateFrame(1)")
    page.wait_for_timeout(110)
    assert page.evaluate("Math.abs((playButton.getBoundingClientRect().x-frame.getBoundingClientRect().x)-offsetBefore)<1")
    page.wait_for_function('()=>!advancing')
    expect(page.locator('.slide-frame:not([aria-hidden]) .video-play')).to_have_count(0)
    assert not errors,errors
    print('PASS: manual/auto conflict handling, unchanged destination file, 2000-frame bidirectional scroll, bounded nodes, inline video playback/seek/cleanup and attached play-button animation.')
    browser.close()
