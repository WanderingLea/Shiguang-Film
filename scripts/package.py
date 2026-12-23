"""Curated publication tree, source ZIP, portable theme author kit and offline app demo."""
from pathlib import Path
import hashlib,json,re,shutil,zipfile
from theme_tool import core_demo,pack,bundle,preview_html
root=Path(__file__).resolve().parents[1];dist=root/'dist';dist.mkdir(exist_ok=True)
version='0.27.0-beta.1'
roots=['app/src','scripts','tests','themes','skills','.github']
names=['README.md','README_EN.md','LICENSE','AI_POLICY.md','CLAUDE.md','CHANGELOG.md','THIRD_PARTY_NOTICES.md','CONTRIBUTING.md','SECURITY.md','requirements-dev.txt','.gitignore','build.gradle','settings.gradle','app/build.gradle','docs/icon.png','docs/BUILD.md','docs/THEMES.md','docs/DESIGN-REFERENCES.md','docs/release-0.14.0.md','docs/release-0.15.0.md','docs/release-0.15.1.md','docs/release-0.16.0.md','docs/release-0.16.1.md','docs/release-0.16.2.md','docs/release-0.16.3.md','docs/release-0.17.0.md','docs/release-0.17.1.md','docs/release-0.18.0.md','docs/release-0.19.0.md','docs/release-0.20.0.md','docs/release-0.21.0.md','docs/release-0.21.1.md','docs/release-0.22.0.md','docs/release-0.23.0.md','docs/release-0.23.1.md','docs/release-0.24.0.md','docs/release-0.25.0.md','docs/release-0.25.1.md','docs/release-0.26.0.md','docs/release-0.27.0.md','docs/SOUND-MOTION-REFERENCES.md']
names += ['docs/ARCHITECTURE-REVIEW-2026-11-06.md','docs/architecture-measurements-2026-11-06.json']
files=[root/name for name in names]
for directory in roots:
    files += [p for p in (root/directory).rglob('*') if p.is_file() and '__pycache__' not in p.parts and p.suffix not in {'.pyc','.pyo'}]
files=sorted(set(files))
for p in files:
    if p.is_symlink() or not p.is_file():raise ValueError('Missing or symlinked publication file: '+str(p))
    if p.suffix in {'.keystore','.jks','.pem','.key'} or p.name in {'.env','local.properties'}:raise ValueError('Private file selected')
    if p.suffix in {'.md','.py','.js','.json','.yml','.xml','.txt','.gradle'}:
        text=p.read_text(encoding='utf-8')
        if re.search(r'[A-Za-z]:[/\\](?:Users|developing)[/\\]',text,re.I):raise ValueError('Machine-specific path: '+str(p.relative_to(root)))
# Never copy the working directory wholesale: output, old snapshots and keys stay local.
public=dist/f'github-ready-{version}'/'Shiguang-Film';public.mkdir(parents=True,exist_ok=True)
expected={p.relative_to(root).as_posix() for p in files}
for old in public.rglob('*'):
    if old.is_file() and '.git' not in old.parts and old.relative_to(public).as_posix() not in expected:
        raise ValueError('Unexpected existing file in publication tree; choose a fresh output tree: '+str(old))
for p in files:
    target=public/p.relative_to(root);target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,target)
source=dist/f'Shiguang-source-{version}.zip'
with zipfile.ZipFile(source,'w',zipfile.ZIP_DEFLATED) as z:
    for p in files:z.write(p,Path('Shiguang-Film')/p.relative_to(root))
pack(root/'themes/night-signal',dist/'night-signal-1.0.0.sgtheme')
(dist/'night-signal-preview.html').write_text(preview_html(bundle(root/'themes/night-signal')),encoding='utf-8')
(dist/'Shiguang-app-preview.html').write_text(core_demo(),encoding='utf-8')
kit=dist/f'Shiguang-Theme-Author-Kit-{version}.zip'
with zipfile.ZipFile(kit,'w',zipfile.ZIP_DEFLATED) as z:
    for p in files:
        rel=p.relative_to(root).as_posix()
        if rel.startswith(('app/src/main/assets/','themes/','skills/')) or rel in {'LICENSE','THIRD_PARTY_NOTICES.md','docs/THEMES.md','scripts/theme_tool.py'}:
            z.write(p,Path('Shiguang-Theme-Author-Kit')/rel)
    z.writestr('Shiguang-Theme-Author-Kit/README.md',"# 拾光主题制作工具包\n\n需要 Python 3.10+ 和 Node.js 20+；不需要 Android SDK。\n\n先阅读 docs/THEMES.md，也可让 Agent 使用 skills/shiguang-theme-author/SKILL.md。\n\n在此目录运行：\n\n```text\npython scripts/theme_tool.py init themes/my-room --id my-room\npython scripts/theme_tool.py serve themes/my-room --port 8770\npython scripts/theme_tool.py check themes/my-room\npython scripts/theme_tool.py preview themes/my-room --output dist/my-room-preview.html\npython scripts/theme_tool.py pack themes/my-room --output dist/my-room.sgtheme\n```\n\n预览地址 http://127.0.0.1:8770；保存文件会刷新。也可直接打开 night-signal-preview.html。应用设置 → 外观 → 导入主题，选择 .sgtheme 文件。\n\n原创代码、工具及示例按 MITNC-1.0（LicenseRef-MITNC-1.0）提供；字体遵循各自 SIL OFL 1.1，见 LICENSE 和 THIRD_PARTY_NOTICES.md。\n")
    for name in ['night-signal-preview.html','night-signal-1.0.0.sgtheme']:z.write(dist/name,Path('Shiguang-Theme-Author-Kit')/name)
for p in [source,kit]:
    with zipfile.ZipFile(p) as z:assert z.testzip() is None
manifest={p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
(dist/'publication-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
outputs=[source,kit,dist/'night-signal-1.0.0.sgtheme',dist/'night-signal-preview.html',dist/'Shiguang-app-preview.html',dist/f'Shiguang-Film-{version}.apk']
(dist/'SHA256.txt').write_text(''.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in outputs if p.exists()),encoding='utf-8')
print(f'Packaged {len(files)} source files. Publication tree: {public}')
