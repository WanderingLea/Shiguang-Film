"""Optional: regenerate the two title outlines from the OFL Ma Shan Zheng font.
Requires fonttools 4.60.1. Pass the official MaShanZheng-Regular.ttf path.
"""
from pathlib import Path
import argparse, json, re
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('font',type=Path)
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
font=TTFont(args.font);glyphs=font.getGlyphSet();cmap=font.getBestCmap()
paths=[];bounds=[];x=0
for char in '拾光':
    glyph=glyphs[cmap[ord(char)]];pen=SVGPathPen(glyphs);glyph.draw(pen)
    box=BoundsPen(glyphs);glyph.draw(box);a,b,c,d=box.bounds;bounds.append((a+x,b,c+x,d))
    paths.append(f'<path transform="translate({x} 0)" d="{pen.getCommands()}"/>');x+=glyph.width
left=min(b[0] for b in bounds)-10;bottom=min(b[1] for b in bounds)-10;right=max(b[2] for b in bounds)+10;top=max(b[3] for b in bounds)+10
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{left} {-top} {right-left} {top-bottom}" aria-hidden="true"><g fill="currentColor" transform="scale(1 -1)">'+''.join(paths)+'</g></svg>'
p=root/'app/src/main/assets/app.js';source=p.read_text(encoding='utf-8')
source=re.sub(r'const coverTitleMarkup=.*?;\n',lambda _: 'const coverTitleMarkup='+json.dumps(svg,ensure_ascii=False)+';\n',source,count=1)
p.write_text(source,encoding='utf-8')
print('Updated title outlines; retain fonts/OFL-MaShanZheng.txt with distributions.')
