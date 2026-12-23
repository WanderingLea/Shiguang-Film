"""Author init -> live edit/refresh -> pack/import and native token/resource contract."""
from pathlib import Path
from urllib.parse import urlparse
import json,os,socket,subprocess,sys,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root/'scripts'))
from theme_tool import bundle,pack
temp=Path(tempfile.mkdtemp(prefix='theme-author-',dir=root/'app/build'));folder=temp/'my-room'
subprocess.run([sys.executable,'scripts/theme_tool.py','init',str(folder),'--id','my-room'],cwd=root,check=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
log=(temp/'server.log').open('w',encoding='utf-8')
server=subprocess.Popen([sys.executable,'-u','scripts/theme_tool.py','serve',str(folder),'--port',str(port)],cwd=root,stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
url=f'http://127.0.0.1:{port}'
try:
    for _ in range(100):
        try:urllib.request.urlopen(url+'/revision',timeout=.2);break
        except OSError:time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
        context=browser.new_context(viewport={'width':700,'height':1000},reduced_motion='reduce');page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url);expect(page.frame_locator('#phone').locator('.sg-dashboard')).to_be_visible()
        # Wait for the revision poll to establish its baseline, then edit the actual source.
        page.wait_for_timeout(1200)
        css=folder/'theme.css';css.write_text(css.read_text(encoding='utf-8')+'\n:root[data-imported-theme=my-room] .brand{letter-spacing:7px}\n',encoding='utf-8')
        page.frame_locator('#phone').locator('.brand').evaluate('(e)=>e.textContent')
        page.wait_for_function("()=>{const f=document.getElementById('phone').contentDocument;const b=f?.querySelector('.brand');return b&&f.defaultView.getComputedStyle(b).letterSpacing==='7px'}",timeout=15000)
        archive=pack(folder,temp/'my-room.sgtheme')
        payload=bundle(folder);token='12345678-1234-1234-1234-123456789abc'
        def serve(route):
            path=urlparse(route.request.url).path
            if path.startswith(('/theme-import/','/theme-package/')):route.fulfill(json=payload);return
            file=root/'app/src/main/assets'/path.lstrip('/')
            if file.is_file():route.fulfill(path=str(file))
            else:route.fulfill(status=404,body='missing')
        context.route('https://app.local/**',serve)
        # Browser file picker imports the newly authored package, not a hand-injected style.
        demo=context.new_page();demo.on('pageerror',lambda e:errors.append(str(e)));demo.goto('https://app.local/index.html');demo.evaluate('ThemeKit.ready');demo.evaluate("screen='settings';settingsTab='appearance';render()")
        with demo.expect_file_chooser() as chooser:demo.locator('[data-theme-action=import]').click()
        chooser.value.set_files(str(archive));demo.locator('#installTheme').click();demo.wait_for_function("()=>ThemeKit.active?.id==='my-room'")
        # Small native token -> resource fetch -> confirmation -> install(token) -> persisted select.
        native=context.new_page();native.on('pageerror',lambda e:errors.append(str(e)))
        manifest=json.loads(payload['files']['manifest.json']['data'])
        script='''window.calls=[];window.Android={readState:()=> '{}',saveState:()=>true,readPerformance:()=> '{}',refresh:()=>{},themeCatalog:()=>JSON.stringify({themes:JSON.parse(localStorage.getItem('mock-themes')||'[]'),active:localStorage.getItem('mock-active')||''}),pickTheme:()=>calls.push(['pick']),installTheme:token=>{calls.push(['install',token]);localStorage.setItem('mock-themes',JSON.stringify([MANIFEST]));return '{}'},selectTheme:id=>{localStorage.setItem('mock-active',id);return true},removeTheme:()=>true};'''.replace('MANIFEST',json.dumps(manifest))
        native.add_init_script(script);native.goto('https://app.local/index.html');native.evaluate('ThemeKit.ready');native.evaluate("screen='settings';settingsTab='appearance';render()")
        native.locator('[data-theme-action=import]').click();assert native.evaluate('calls[0][0]')=='pick'
        native.evaluate('token=>onNativeTheme({token})',token);expect(native.locator('#installTheme')).to_be_visible()
        native.locator('#installTheme').click();native.wait_for_function("()=>ThemeKit.active?.id==='my-room'")
        assert native.evaluate('calls.find(c=>c[0]==="install")[1]')==token
        native.reload();native.evaluate('ThemeKit.ready');assert native.evaluate('ThemeKit.active.id')=='my-room'
        assert not errors,errors
        browser.close()
finally:
    server.terminate();server.wait(timeout=10);log.close()
print('PASS: fresh theme init, live file refresh, real ZIP import, native token/resource install contract and reload. Android picker itself not device-tested.')
