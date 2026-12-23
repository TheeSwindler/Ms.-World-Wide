import asyncio,http.server,threading
from playwright.async_api import async_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='/home/claude/app/work/t/b/2',**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8125),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=await b.new_page(viewport=dict(width=412,height=840)); e=[]; pg.on('pageerror',lambda x:e.append(str(x)))
        await pg.add_init_script("window.calls=[];window.Native=new Proxy({},{get:(t,k)=>k==='load'?()=>window.__saved||null:k==='night'?()=>true:k==='version'?()=>'1.1':(...a)=>{calls.push([k,...a.map(x=>String(x).slice(0,60))])}})")
        await pg.goto('http://127.0.0.1:8125/'); await pg.wait_for_function('D'); 
        await pg.click('.row[data-v=m]'); await pg.click('.row[data-v=d]'); await pg.evaluate("""FC.site('maptap', "{\\"2026-12-22\\":{\\"s\\":874}}")""")
        print('row', await pg.inner_text('.row[data-v=m]')); await pg.click('[data-a=settings]')
        for x in('update','backup','restore','block'): await pg.click(f'[data-a={x}]')
        await pg.evaluate("FC.update('ready')"); print(await pg.inner_text('[data-a=update]')); await pg.click('[data-a=update]')
        print('back', await pg.evaluate("[FC.back(),FC.back()]")); print(await pg.evaluate('calls')); print('errors',e); await b.close()
asyncio.run(main())
