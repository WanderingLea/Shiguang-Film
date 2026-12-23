"""Read-only synthetic UI profiling. No Android calls, real files or photo operations.

Runs production assets in desktop Chromium. CPU throttling is a sensitivity check,
not a device simulation. Results do not include native MediaStore, image decoding,
GPU raster time, Android bridge serialization or disk writes.
"""
from pathlib import Path
from urllib.parse import urlparse
import json, os, platform, datetime
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'app/build/qa-architecture'
OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=os.environ.get('SHIGUANG_TEST_BROWSER') or p.chromium.executable_path)
    report = {'date': str(datetime.date.today()), 'browser': browser.version,
              'host': platform.platform(), 'viewport': [390, 844],
              'samplesPerMetric': 9, 'results': [], 'errors': []}
    for rate in (1, 4):
        for count in (1000, 10000, 50000):
            context = browser.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
            def serve(route):
                path = ROOT / 'app/src/main/assets' / urlparse(route.request.url).path.lstrip('/')
                if path.is_file(): route.fulfill(path=str(path))
                else: route.fulfill(content_type='image/svg+xml', body='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#90a99a"/></svg>')
            context.route('https://app.local/**', serve)
            page = context.new_page()
            page.on('pageerror', lambda e: report['errors'].append(str(e)))
            page.add_init_script("window.Android={readState:()=> '{}',refresh:()=>{},queueState:()=>{},saveState:()=>true,statusInset:()=>0,statusBarIcons:()=>{},surface:()=>{},readPerformance:()=>'{\"level\":2,\"preload\":2,\"previewEdge\":2560}',closeApp:()=>{}}")
            page.goto('https://app.local/index.html')
            cdp = context.new_cdp_session(page)
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate})
            page.evaluate("""n=>{
                const albums=Array.from({length:300},(_,i)=>({key:'external_primary|Pictures/Album'+i+'/',path:'Pictures/Album'+i+'/',name:'测试相册'+i,volume:'external_primary'}));
                const photos=Array.from({length:n},(_,i)=>{const a=albums[i%albums.length],date=Date.UTC(2026,9,1)-(i%1460)*86400000,id='external_primary:image:'+(i+1),name='IMG_'+String(i).padStart(8,'0')+'.jpg';return {id,name,mime:'image/jpeg',size:4200000,date,taken:date,added:date,volume:a.volume,path:a.path,albumKey:a.key,albumName:a.name,fingerprint:id+'|'+a.path+'|'+name+'|4200000|1760000000'};});
                window.profileFixture={photos,albums};window.profileJSON=JSON.stringify({photos,albums});window.profilePageJSON=JSON.stringify({photos:photos.slice(0,500),albums:[]});
                model=new Gallery.Model();model.setLibrary(photos,albums);loaded=true;access='full';Appearance.setDesign('classic');Appearance.setMode('light');mode='month';
                window.measureProfile=fn=>{for(let i=0;i<2;i++)fn();const samples=[];for(let i=0;i<9;i++){const t=performance.now();fn();samples.push(performance.now()-t);}const sorted=[...samples].sort((a,b)=>a-b);return {medianMs:+sorted[4].toFixed(2),maxMs:+sorted[8].toFixed(2),samplesMs:samples.map(v=>+v.toFixed(2))};};
            }""", count)
            metrics = page.evaluate("""()=>({
                payloadBytes:new TextEncoder().encode(profileJSON).length,
                page500Bytes:new TextEncoder().encode(profilePageJSON).length,
                parseFullJSON:measureProfile(()=>JSON.parse(profileJSON)),
                parse500JSON:measureProfile(()=>JSON.parse(profilePageJSON)),
                setLibrary:measureProfile(()=>{const m=new Gallery.Model();m.setLibrary(profileFixture.photos,profileFixture.albums);}),
                groupsMonth:measureProfile(()=>model.groups('month')),
                random50:measureProfile(()=>model.start('random',null,50)),
                albumCovers:measureProfile(()=>Gallery.albumCovers(model.photos))
            })""")
            for screen_name in ('home', 'settings', 'clean'):
                page.evaluate("""s=>{screen=s;settingsTab='exclude';if(s==='clean'){model.state.queue=model.photos.map(p=>p.id);model.state.cursor=100;model.state.title='性能检查';}render();pageAnimation?.cancel();}""", screen_name)
                page.wait_for_timeout(100)
                metrics[screen_name+'RenderLayout'] = page.evaluate("""()=>measureProfile(()=>{render();pageAnimation?.cancel();document.getElementById('app').getBoundingClientRect();})""")
                metrics[screen_name+'DomElements'] = page.locator('#app *').count()
            # Illustrate state serialization growth independently of library size.
            metrics['stateSerialization'] = page.evaluate("""()=>[50,500,Math.min(5000,model.photos.length)].map(n=>{
                const state=new Gallery.Model().state;state.queue=model.photos.map(p=>p.id);for(const p of model.photos.slice(0,n))state.draft[p.id]={id:p.id,kind:'delete',source:p,token:'sample-'+p.id};
                return {decisions:n,bytes:new TextEncoder().encode(JSON.stringify(state)).length,...measureProfile(()=>JSON.stringify(state))};
            })""")
            row={'photos':count,'albums':300,'cpuThrottle':rate,**metrics}
            report['results'].append(row)
            (OUT/'measurements.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
            print(json.dumps({k:v for k,v in row.items() if k in ['photos','cpuThrottle','payloadBytes','parseFullJSON','groupsMonth','homeRenderLayout','settingsRenderLayout','cleanRenderLayout','cleanDomElements']},ensure_ascii=False),flush=True)
            context.close()
    browser.close()
    assert not report['errors'], report['errors']
print('Saved app/build/qa-architecture/measurements.json; timings are diagnostic, not pass/fail.',flush=True)
