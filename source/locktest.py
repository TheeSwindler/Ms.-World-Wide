import asyncio,http.server,threading,os
from playwright.async_api import async_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=os.path.dirname(os.path.abspath(__file__))+'/web',**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8126),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
bad=[]
def ok(c,m): print(('ok   ' if c else 'FAIL ')+m); c or bad.append(m)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); c=await b.new_context(viewport=dict(width=412,height=840),device_scale_factor=1.5,has_touch=True,is_mobile=True,timezone_id='America/Denver'); pg=await c.new_page(); er=[]; pg.on('pageerror',lambda x:er.append(str(x)))
        await pg.add_init_script("window.__now=sessionStorage.getItem('t')||'2026-12-24T21:00:00';window.gates=[];window.Native=new Proxy({},{get:(t,k)=>k==='load'?()=>localStorage.getItem('n'):k==='save'?(j)=>localStorage.setItem('n',j):k==='night'?()=>true:k==='version'?()=>'2.2':(...a)=>{if(k==='gate')gates.push(a[0])}})")
        url='http://127.0.0.1:8126/'
        async def at(t): await pg.evaluate(f"sessionStorage.setItem('t','{t}')"); await pg.goto(url); await pg.wait_for_function('D')
        async def code(x):
            for d in x: await pg.tap(f'.keys [data-v="{d}"]')
        L=lambda: pg.evaluate("!!document.querySelector('.lock')")
        await pg.goto(url); await pg.wait_for_function('D'); ok(await L(),'locked on first start'); await pg.wait_for_timeout(250); await pg.screenshot(path='out/lock.png')
        await code('106'); await pg.tap('.keys [data-v=x]'); ok(await pg.evaluate("document.querySelectorAll('.dots .on').length")==2,'delete works')
        await code('0000'); ok(await L() and 'Wrong' in await pg.inner_text('h1'),'wrong code refused')
        ok(await pg.evaluate("[FC.back(),(go('settings'),!!document.querySelector('.lock')),(FC.site('maptap',{'2026-12-24':{s:5}}),!!document.querySelector('.lock')),(FC.resume(),!!document.querySelector('.lock'))].join()")=='false,true,true,true','no way round the lock')
        await code('106024'); ok(not await L(),'code opens it on Christmas Eve')
        await pg.tap('.big'); await pg.evaluate("submit(D.c.find(c=>c!==O.c))"); await pg.evaluate("FC.lock()"); ok(await L(),'locks again after leaving'); await code('106024'); ok(await pg.evaluate("S.days['2026-12-24'].o.g.length")==1,'game in progress kept')
        await pg.evaluate("go('scores')"); await pg.evaluate("FC.lock()"); ok(await L(),'locks from Scores')
        await at('2026-12-25T05:59:00'); await code('106024'); ok(not await L(),'5:59 code opens it'); await at('2026-12-25T05:59:30'); ok(await L(),'5:59 entry did not remove the lock')
        await at('2026-12-25T06:00:00'); ok(await L(),'6:00 still asks once'); await code('106024'); ok(not await L() and await pg.evaluate('gates.at(-1)')==False,'6:00 entry removes the lock')
        await pg.evaluate("FC.lock()"); ok(not await L(),'stays open after leaving'); await at('2026-12-25T09:00:00'); ok(not await L(),'stays open after restart')
        await pg.evaluate("FC.restored(JSON.stringify({v:1,set:{},days:{}}))"); ok(not await L(),'restoring an old backup does not lock it')
        await pg.evaluate("localStorage.clear()"); await at('2027-01-02T09:00:00'); ok(not await L(),'fresh install after January 1 has no lock')
        ok(not er,'no page errors '+str(er)); await b.close()
        print('FAILURES',len(bad))
asyncio.run(main())
