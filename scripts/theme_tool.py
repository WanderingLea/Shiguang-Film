"""Validate, package, and live-preview Shiguang themes. Python 3.10+, Node 20+."""
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from html.parser import HTMLParser
import argparse, base64, hashlib, html, json, mimetypes, shutil, subprocess, zipfile

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'app/src/main/assets'
SCRIPTS = ['appearance.js','theme-format.js','themes.js','engine.js','preview-detail.js','tasks.js','mounts.js','viewer.js','museum.js','statistics.js','statistics-ui.js','photo-tools.js','feedback.js','app.js']
STYLES = ['style.css','classic.css','archive.css','darkroom.css','experience.css','viewer.css','museum.css','statistics.css','photo-tools.css','about.css','refinement.css','mounts.css','feedback.css','themes.css','skeuo.css']


def bundle(folder):
    folder = Path(folder).resolve()
    if not folder.is_dir():
        raise ValueError('Theme directory does not exist')
    files = {}
    for p in sorted(folder.rglob('*')):
        if p.is_symlink():
            raise ValueError('Symbolic links are not supported')
        if not p.is_file():
            continue
        name = p.relative_to(folder).as_posix()
        if p.stat().st_size > 4*1024*1024:
            raise ValueError('File exceeds 4 MB: '+name)
        text = p.suffix in {'.css','.json','.txt'} or p.name == 'LICENSE'
        files[name] = {'encoding':'text' if text else 'base64', 'data':p.read_text(encoding='utf-8') if text else base64.b64encode(p.read_bytes()).decode()}
    return {'files':files}


class LayoutCheck(HTMLParser):
    tags = set('div section header footer aside nav main h1 h2 h3 h4 p span small strong em i b u label hr br img sg-slot sg-text'.split())
    def handle_starttag(self, tag, attrs):
        if tag not in self.tags:
            raise ValueError('Unsupported layout tag: '+tag)
        for key, _ in attrs:
            allowed = key in {'class','title','role','aria-hidden','aria-label'} or (tag=='sg-slot' and key=='select') or (tag=='sg-text' and key=='name') or (tag=='img' and key in {'src','alt'})
            if not allowed:
                raise ValueError('Unsupported layout attribute: '+key)


def validate(data):
    node = shutil.which('node')
    if not node:
        raise RuntimeError('Node.js 20+ is required to run the same validator as the app')
    check = "const fs=require('node:fs'),f=require('./app/src/main/assets/theme-format.js');const p=f.validate(JSON.parse(fs.readFileSync(0,'utf8')));console.log(p.manifest.name+' / '+p.manifest.version)"
    result = subprocess.run([node,'-e',check],input=json.dumps(data,ensure_ascii=False),text=True,encoding='utf-8',cwd=ROOT,capture_output=True)
    if result.returncode:
        raise ValueError(result.stderr)
    if 'layout.json' in data['files']:
        for rule in json.loads(data['files']['layout.json']['data']):
            LayoutCheck().feed(rule['template'])
    return result.stdout.strip()


def core_demo(data=None):
    """The real app UI, with generated demo media and no Android bridge."""
    source = (ASSETS/'index.html').read_text(encoding='utf-8')
    scripts = []
    for name in STYLES:
        css=(ASSETS/name).read_text(encoding='utf-8')
        if name=='darkroom.css':
            font=base64.b64encode((ASSETS/'fonts/processing-serif.ttf').read_bytes()).decode()
            css=css.replace("url('fonts/processing-serif.ttf')","url('data:font/ttf;base64,"+font+"')")
        source=source.replace('<link rel="stylesheet" href="'+name+'">','<style>'+css+'</style>')
    for name in SCRIPTS:
        script=(ASSETS/name).read_text(encoding='utf-8')
        if name=='feedback.js':
            sounds={p.stem:base64.b64encode(p.read_bytes()).decode() for p in (ASSETS/'sounds').glob('*.wav')}
            script='window.SHIGUANG_FOLEY='+json.dumps(sounds)+';\n'+script
        scripts.append(script)
        source=source.replace('<script src="'+name+'"></script>','<script>'+script+'</script>')
    if data is not None:
        payload=json.dumps(data,ensure_ascii=False).replace('<','\\u003c')
        preview='''window.previewNavigate=async function(page,palette){await ThemeKit.ready;Appearance.setMode(palette||'light');if(page==='clean'){start('random');}else if(page==='review'){if(!model.queue().length)start('random');model.decide('delete');model.navigate(1);const p=model.current(),a=allAlbums().find(a=>a.key!==p.albumKey&&a.volume===p.volume);if(a)model.decide('move',a);screen='review';render();}else if(page==='trash'){openTrash();}else{screen=page;settingsTab='appearance';render();}window.scrollTo(0,0);};ThemeKit.ready.then(()=>{ThemeKit.preview(PAYLOAD);window.previewNavigate('home','light');});'''.replace('PAYLOAD',payload)
        scripts.append(preview);source=source.replace('</body>','<script>'+preview+'</script></body>')
    hashes=["'sha256-"+base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()+"'" for s in scripts]
    source=source.replace("script-src 'self'",'script-src '+' '.join(hashes))
    notices='\n'.join((ASSETS/'fonts'/name).read_text(encoding='utf-8') for name in ['OFL-NotoSerifSC.txt','OFL-MaShanZheng.txt'])
    source=source.replace('</head>','<!-- Third-party font notices:\n'+notices.replace('--','- -')+'\n--></head>')
    return source


def preview_html(data,live=False):
    content=html.escape(core_demo(data),quote=True)
    return '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>拾光主题工作台</title>
<style>*{box-sizing:border-box}body{margin:0;background:#20252b;color:#e4e8ed;font:14px system-ui}header{padding:15px 20px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}h1{font-size:17px;margin:0 16px 0 0}select,button{padding:7px;background:#33414d;color:white;border:1px solid #5c6a74;border-radius:5px}p{margin:0 20px 15px;color:#abb9c4;font-size:12px}iframe{display:block;margin:0 auto 24px;border:0;border-radius:10px;background:#000;max-width:100%}#error{white-space:pre-wrap;color:#ffc3a5}</style>
<header><h1>拾光 · 主题工作台</h1><select id="page"><option value="home">首页</option><option value="cover">开屏</option><option value="clean">整理</option><option value="review">处理清单</option><option value="trash">回收站</option><option value="settings">设置</option><option value="statistics">整理统计</option></select><select id="palette"><option value="light">浅色</option><option value="dark">暗黑</option><option value="black">AMOLED</option></select><select id="size"><option value="390,844">390 × 844</option><option value="320,640">320 × 640</option><option value="500,900">500 × 900</option></select><button id="reload">重载主题</button></header><p>使用真实应用界面与示意照片。可点击、滑动、打开弹窗；不会访问手机相册。LIVE_TEXT</p><p id="error"></p>
<iframe id="phone" width="390" height="844" title="主题交互预览" srcdoc="CONTENT"></iframe>
<script>const phone=document.getElementById('phone'),page=document.getElementById('page'),palette=document.getElementById('palette'),size=document.getElementById('size'),q=new URLSearchParams(location.search);for(const e of [page,palette,size])if(q.has(e.id))e.value=q.get(e.id);function update(){const [w,h]=size.value.split(',');phone.width=w;phone.height=h;phone.contentWindow.previewNavigate?.(page.value,palette.value);const p=new URLSearchParams();for(const e of [page,palette,size])p.set(e.id,e.value);history.replaceState(null,'','?'+p);}phone.onload=()=>setTimeout(update,80);for(const e of [page,palette,size])e.onchange=update;document.getElementById('reload').onclick=()=>location.reload();LIVE_JS</script></html>'''.replace('CONTENT',content).replace('LIVE_TEXT','保存主题文件后会自动刷新。' if live else '这是可离线打开的单文件预览。').replace('LIVE_JS',"let revision='';setInterval(async()=>{try{const r=await fetch('/revision',{cache:'no-store'}),next=await r.text();if(revision&&revision!==next)location.reload();revision=next;}catch(e){}},1000);" if live else '')


def pack(folder,destination):
    data=bundle(folder);validate(data)
    destination=Path(destination);destination.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(destination,'w',zipfile.ZIP_STORED) as z:
        for name,f in data['files'].items():
            z.writestr(name,f['data'].encode() if f['encoding']=='text' else base64.b64decode(f['data']))
    if destination.stat().st_size>8*1024*1024:
        destination.unlink();raise ValueError('Package exceeds 8 MB')
    return destination


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='command',required=True)
    for command in ['check','pack','preview','serve']:
        p=sub.add_parser(command);p.add_argument('folder',type=Path)
        if command in ['pack','preview']:p.add_argument('--output',required=True,type=Path)
        if command=='serve':p.add_argument('--port',type=int,default=8770)
    p=sub.add_parser('init');p.add_argument('folder',type=Path);p.add_argument('--id',required=True)
    args=parser.parse_args()
    if args.command=='init':
        if args.folder.exists():raise ValueError('Choose a new directory; existing files are not overwritten')
        shutil.copytree(ROOT/'themes/night-signal',args.folder)
        manifest=args.folder/'manifest.json';m=json.loads(manifest.read_text(encoding='utf-8'));m['id']=args.id;m['name']='我的拾光主题';m['author']='Theme author';manifest.write_text(json.dumps(m,ensure_ascii=False,indent=2),encoding='utf-8')
        css=args.folder/'theme.css';css.write_text(css.read_text(encoding='utf-8').replace('night-signal',args.id),encoding='utf-8')
    data=bundle(args.folder);print(validate(data),flush=True)
    if args.command=='pack':print(pack(args.folder,args.output))
    elif args.command=='preview':args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(preview_html(data),encoding='utf-8');print(args.output)
    elif args.command=='serve':
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                try:
                    data=bundle(args.folder)
                    if self.path=='/revision':body=hashlib.sha256(json.dumps(data,sort_keys=True).encode()).hexdigest().encode();mime='text/plain'
                    else:validate(data);body=preview_html(data,live=True).encode();mime='text/html; charset=utf-8'
                    self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
                except Exception as e:
                    self.send_response(400);self.end_headers();self.wfile.write(str(e).encode())
            def log_message(self,*args):pass
        server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler);print(f'Live preview: http://127.0.0.1:{args.port}',flush=True);server.serve_forever()


if __name__=='__main__':main()
