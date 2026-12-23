import json,asyncio
from playwright.async_api import async_playwright
g=json.load(open('/home/claude/geodata/out.json'))['globeLand']
arcs=['M108.8 5.2A97 97 0 0 1 198.8 95.2','M198.8 108.8A97 97 0 0 1 108.8 198.8','M95.2 198.8A97 97 0 0 1 5.2 108.8','M5.2 95.2A97 97 0 0 1 95.2 5.2']
def svg(sz,frac,bg): 
    k=frac*sz/204; o=(sz-204*k)/2
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{sz}" height="{sz}">{bg}<g transform="translate({o},{o}) scale({k})" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round">'+''.join(f'<path d="{a}"/>' for a in arcs)+f'<g transform="translate(102 102) scale(.93) translate(-102 -102)"><path d="{g}" fill="#fff" stroke="none"/></g></g></svg>'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=await b.new_page()
        for n,sz,f,bg in [('android/res/drawable-xxxhdpi/icon_front.png',432,.56,''),('android/res/mipmap-xxxhdpi/icon.png',192,.8,'<rect width="192" height="192" rx="44" fill="#000"/>'),('out/icon-preview.png',512,.72,'<rect width="512" height="512" rx="118" fill="#000"/>')]:
            await pg.set_viewport_size(dict(width=sz,height=sz)); await pg.set_content('<style>body{margin:0;background:transparent}svg{display:block}</style>'+svg(sz,f,bg)); await pg.screenshot(path='/home/claude/app/'+n,omit_background=True)
        await b.close()
asyncio.run(main())
