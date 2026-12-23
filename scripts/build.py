"""Dependency-free local Android build using the official SDK and JDK 17+."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.27.0-beta.1'
VERSION_CODE = '67'
parser = argparse.ArgumentParser()
parser.add_argument('--sdk', default=os.environ.get('ANDROID_HOME', str(Path.home() / 'AppData/Local/Android/Sdk')))
parser.add_argument('--ks', default=os.environ.get('SHIGUANG_KEYSTORE', ''))
parser.add_argument('--ks-alias', default=os.environ.get('SHIGUANG_KEY_ALIAS', ''))
parser.add_argument('--ks-pass', default=os.environ.get('SHIGUANG_KEYSTORE_PASS', ''))
parser.add_argument('--key-pass', default=os.environ.get('SHIGUANG_KEY_PASS', ''))
args = parser.parse_args()
SDK = Path(args.sdk)
BT = SDK / 'build-tools/35.0.0'
ANDROID = SDK / 'platforms/android-35/android.jar'
BUILD = ROOT / 'app/build/local'
DIST = ROOT / 'dist'
JAVA = Path(shutil.which('java')).resolve().parent

def sdk_tool(name):
    return BT / (name + (('.bat' if name in {'d8', 'apksigner'} else '.exe') if os.name == 'nt' else ''))

def java_tool(name):
    return JAVA / (name + ('.exe' if os.name == 'nt' else ''))

for folder in [BUILD, DIST, BUILD/'generated', BUILD/'classes', BUILD/'dex']:
    folder.mkdir(parents=True, exist_ok=True)

def run(parts, redact=False):
    parts = [str(p) for p in parts]
    preview = Path(parts[0]).name + (' <redacted>' if redact else ' ' + ' '.join(parts[1:3]))
    print('> ' + preview, flush=True)
    subprocess.run(parts, cwd=ROOT, check=True)

assert ANDROID.exists(), f'Missing SDK platform: {ANDROID}'
run([sdk_tool('aapt2'), 'compile', '--dir', ROOT/'app/src/main/res', '-o', BUILD/'resources.zip'])
run([sdk_tool('aapt2'), 'link', '-o', BUILD/'resources.apk', '-I', ANDROID, '--manifest', ROOT/'app/src/main/AndroidManifest.xml', '--java', BUILD/'generated', '-A', ROOT/'app/src/main/assets', '--min-sdk-version', '30', '--target-sdk-version', '35', '--version-code', VERSION_CODE, '--version-name', VERSION, BUILD/'resources.zip'])
sources = [*(ROOT/'app/src/main/java').rglob('*.java'), *(BUILD/'generated').rglob('*.java')]
run([java_tool('javac'), '-encoding', 'UTF-8', '-source', '17', '-target', '17', '-classpath', ANDROID, '-d', BUILD/'classes', *sources])
run([java_tool('jar'), '--create', '--file', BUILD/'classes.jar', '-C', BUILD/'classes', '.'])
run([sdk_tool('d8'), '--lib', ANDROID, '--min-api', '30', '--output', BUILD/'dex', BUILD/'classes.jar'])
shutil.copy2(BUILD/'resources.apk', BUILD/'unsigned.apk')
with zipfile.ZipFile(BUILD/'unsigned.apk', 'a', zipfile.ZIP_DEFLATED) as archive:
    for dex in (BUILD/'dex').glob('*.dex'):
        archive.write(dex, dex.name)
run([sdk_tool('zipalign'), '-f', '4', BUILD/'unsigned.apk', BUILD/'aligned.apk'])

if args.ks:
    key = Path(args.ks)
    assert key.is_file(), f'Missing signing keystore: {key}'
    alias = args.ks_alias or 'shiguang-release'
    ks_pass = args.ks_pass
    key_pass = args.key_pass or ks_pass
    assert ks_pass, 'Release keystore requires --ks-pass or SHIGUANG_KEYSTORE_PASS'
    signing_mode = 'release'
else:
    key = ROOT/'local-development.keystore'
    alias = 'local'
    ks_pass = 'android'
    key_pass = 'android'
    signing_mode = 'local-development'
    if not key.exists():
        run([java_tool('keytool'), '-genkeypair', '-keystore', key, '-storepass', ks_pass, '-keypass', key_pass, '-alias', alias, '-dname', 'CN=Shiguang Film Local Development', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000'])

apk = DIST/f'Shiguang-Film-{VERSION}.apk'
run([sdk_tool('apksigner'), 'sign', '--ks', key, '--ks-key-alias', alias, '--ks-pass', f'pass:{ks_pass}', '--key-pass', f'pass:{key_pass}', '--out', apk, BUILD/'aligned.apk'], redact=True)
run([sdk_tool('apksigner'), 'verify', '--verbose', '--print-certs', apk])
run([sdk_tool('aapt'), 'dump', 'badging', apk])
digest = hashlib.sha256(apk.read_bytes()).hexdigest()
(DIST/'SHA256.txt').write_text(digest+'  '+apk.name+'\n', encoding='utf-8')
print(f'Built {apk} ({apk.stat().st_size:,} bytes, mode={signing_mode})\nSHA256 {digest}')
