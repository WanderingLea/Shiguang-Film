"""Visible-region UI using synthetic tall images. Native decoding is checked separately."""
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from io import BytesIO
from PIL import Image,ImageDraw,ImageStat,ImageFilter
from playwright.sync_api import sync_playwright,expect
import os,json

root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-detail';out.mkdir(parents=True,exist_ok=True)
original=Image.new('RGB',(900,24000),'white');draw=ImageDraw.Draw(original)
for y in range(0,24000,60):
    draw.text((30,y+7),f'Original detail row {y//60:04d} / 0123456789',fill='black',font_size=22)
    for x in range(20,880,12):draw.rectangle((x,y+36,x+4,y+54),fill='#141414')
def png(im):
    b=BytesIO();im.save(b,format='PNG');return b.getvalue()
preview=png(original.resize((96,2560),Image.Resampling.LANCZOS));requests=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def serve(route):
        u=urlparse(route.request.url);file=root/'app/src/main/assets'/u.path.lstrip('/')
        if file.is_file():return route.fulfill(path=str(file))
        if u.path.startswith(('/detail/','/trash-detail/')):
            q={k:v[0] for k,v in parse_qs(u.query).items()}
            if q.get('part')=='info':return route.fulfill(json={'width':900,'height':24000})
            q={k:int(q[k]) for k in ['x','y','w','h','tw','th']};requests.append(q)
            region=original.crop((q['x'],q['y'],q['x']+q['w'],q['y']+q['h']))
            # Mimic bounded native sampling, rather than handing the browser the original.
            sample=1
            while region.width//(sample*2)>=q['tw'] and region.height//(sample*2)>=q['th']:sample*=2
            if sample>1:region=region.resize((region.width//sample,region.height//sample),Image.Resampling.LANCZOS)
            return route.fulfill(content_type='image/png',body=png(region))
        route.fulfill(content_type='image/png',body=preview)
    page.route('https://app.local/**',serve)
    page.add_init_script("window.Android={readState:()=> '{}',saveState:()=>true,statusInset:()=>0,statusBarIcons:()=>{},surface:()=>{},readPerformance:()=> '{}',refresh:()=>{}}")
    page.goto('https://app.local/index.html')
    page.evaluate("""()=>{const a={key:'external_primary|Pictures/Test/',path:'Pictures/Test/',volume:'external_primary',name:'Test'};const p={id:'test:1',fingerprint:'testfp1',name:'long.png',mime:'image/png',size:900000,albumKey:a.key,albumName:a.name,path:a.path,volume:a.volume,date:1780000000000};model.setLibrary([p,{...p,id:'test:2',fingerprint:'testfp2'}],[a]);loaded=true;access='full';start('album',a.key);showPhoto(model.current());} """)
    page.wait_for_function("()=>document.querySelector('.preview-current img').naturalWidth>0")
    page.locator('.preview-viewer').dblclick()
    page.wait_for_function("()=>document.querySelector('.preview-viewer').dataset.detail==='ready'")
    z=page.evaluate('({scale:previewController.zoom.scale,iw:previewController.zoom.imageWidth,width:previewController.zoom.width})')
    assert z['scale']>5 and abs(z['iw']*z['scale']-z['width'])<2,z
    viewer=page.locator('.preview-viewer');sharp=viewer.screenshot(path=str(out/'long-sharp.png'))
    page.locator('.preview-detail-tile').evaluate("e=>e.style.visibility='hidden'")
    soft=viewer.screenshot(path=str(out/'long-base-only.png'))
    def contrast(data):
        im=Image.open(BytesIO(data)).convert('L');im=im.crop((20,20,im.width-20,im.height-20))
        return ImageStat.Stat(im.filter(ImageFilter.FIND_EDGES)).mean[0]
    assert contrast(sharp)>contrast(soft)*2,(contrast(sharp),contrast(soft))
    page.locator('.preview-detail-tile').evaluate("e=>e.style.visibility=''")
    previous=requests[-1]['y'];box=viewer.bounding_box()
    page.mouse.move(box['x']+box['width']/2,box['y']+box['height']*.7);page.mouse.down();page.mouse.move(box['x']+box['width']/2,box['y']+box['height']*.2,steps=12);page.mouse.up()
    page.wait_for_function("()=>document.querySelector('.preview-viewer').dataset.detail==='ready'")
    page.wait_for_timeout(350)
    assert requests[-1]['y']>previous,requests[-2:]
    assert all(q['h']<2000 for q in requests),requests
    page.locator('#resetZoom').click();expect(page.locator('.preview-detail-tile')).to_be_hidden()
    page.locator('.preview-nav.next').click();page.wait_for_function("()=>previewController?.key.startsWith('test:2')")
    assert page.locator('.preview-detail-tile').count()==0
    page.locator('#closePreview').click();assert page.locator('#dialog').is_hidden()
    assert not errors,errors
    (out/'results.json').write_text(json.dumps({'requests':requests,'sharpContrast':contrast(sharp),'baseContrast':contrast(soft),'errors':errors},indent=2))
    browser.close()
print('PASS: tall-image width zoom, visible-region sharpness, pan updates, reset and cross-photo cleanup. No real Android decoder/device exercised.')
