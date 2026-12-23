"""Run model, ZIP, Android-independent Java and real demo UI regression checks."""
from pathlib import Path
import os,shutil,subprocess,sys,hashlib,urllib.request,re
ROOT=Path(__file__).resolve().parents[1]

# Browser previews also need to be loadable by the Android asset interceptor.
native_source=(ROOT/'app/src/main/java/cn/shiguang/album/MainActivity.java').read_text(encoding='utf-8')
asset_guard=re.search(r'Arrays.asList\(([^\n]+)\)\.contains\(file\)',native_source).group(1)
for asset in re.findall(r'(?:src|href)="([^"]+)"',(ROOT/'app/src/main/assets/index.html').read_text(encoding='utf-8')):
    assert '"'+asset+'"' in asset_guard, 'Android asset not permitted: '+asset
    assert (ROOT/'app/src/main/assets'/asset).is_file(), 'Missing asset: '+asset
def run(*args):
    print('Checking:',str(args[0]),str(args[1]) if len(args)>1 else '',flush=True)
    subprocess.run([str(a) for a in args],cwd=ROOT,env=os.environ,check=True)
for script in sorted((ROOT/'app/src/main/assets').glob('*.js')):run('node','--check',script)
run(sys.executable,'scripts/theme_tool.py','pack','themes/night-signal','--output','dist/night-signal-1.0.0.sgtheme')
run(sys.executable,'scripts/theme_tool.py','preview','themes/night-signal','--output','dist/night-signal-preview.html')
run('node','--test',*sorted((ROOT/'tests').glob('*.test.js')))
out=ROOT/'app/build/theme-tests';out.mkdir(parents=True,exist_ok=True)
java=Path(shutil.which('java')).resolve().parent
suffix='.exe' if os.name=='nt' else ''
run(java/('javac'+suffix),'-encoding','UTF-8','-d',out,ROOT/'app/src/main/java/cn/shiguang/album/ThemeArchive.java',ROOT/'tests/ThemeArchiveTest.java')
run(java/('java'+suffix),'-cp',out,'cn.shiguang.album.ThemeArchiveTest')
run(java/('javac'+suffix),'-encoding','UTF-8','-d',out,ROOT/'app/src/main/java/cn/shiguang/album/DetailGeometry.java',ROOT/'tests/DetailGeometryTest.java')
run(java/('java'+suffix),'-cp',out,'cn.shiguang.album.DetailGeometryTest')

dependency=ROOT/'app/build/test-deps/json-20250517.jar';dependency.parent.mkdir(parents=True,exist_ok=True)
if not dependency.exists():
    with urllib.request.urlopen('https://repo.maven.apache.org/maven2/org/json/json/20250517/json-20250517.jar',timeout=30) as response:dependency.write_bytes(response.read())
if hashlib.sha256(dependency.read_bytes()).hexdigest()!='3ea61b2a06e31edf1c91134fe9106b0ebb16628be169f3db75bc7a2b06b45796':raise ValueError('Test JSON dependency checksum mismatch')
run(java/('javac'+suffix),'-encoding','UTF-8','-cp',dependency,'-d',out,ROOT/'app/src/main/java/cn/shiguang/album/StatisticsStore.java',ROOT/'tests/StatisticsStoreTest.java')
run(java/('java'+suffix),'-cp',str(out)+os.pathsep+str(dependency),'cn.shiguang.album.StatisticsStoreTest')
run(java/('javac'+suffix),'-encoding','UTF-8','-cp',dependency,'-d',out,ROOT/'app/src/main/java/cn/shiguang/album/MediaBatchIds.java',ROOT/'app/src/main/java/cn/shiguang/album/AppTrashStore.java',ROOT/'tests/AppTrashStoreTest.java')
run(java/('java'+suffix),'-cp',str(out)+os.pathsep+str(dependency),'cn.shiguang.album.AppTrashStoreTest')
if not os.environ.get('SHIGUANG_TEST_BROWSER'):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:os.environ['SHIGUANG_TEST_BROWSER']=p.chromium.executable_path
run(sys.executable,'tests/native-audio.py')
for name in ['feedback-ui.py','classic-mounts-ui.py','mounts-ui.py','ui-refinement-ui.py','responsiveness-ui.py','photo-tools-ui.py','album-search-ui.py','preview-detail-ui.py','statistics-ui.py','resume-museum-ui.py','themes-ui.py','theme-author-ui.py','viewer-ui.py','skeuo-presets-ui.py','experience-ui.py','cleanup-native-ui.py','app-recycle-ui.py','trash-native-ui.py']:
    run(sys.executable,'-u',ROOT/'tests'/name)
print('PASS: all selected checks. Real Android file IO and physical devices require separate testing.',flush=True)
