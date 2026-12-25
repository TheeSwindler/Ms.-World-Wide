import asyncio,sys,http.server,threading,functools,json
from playwright.async_api import async_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='/home/claude/app/web')
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='/home/claude/app/web',**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8123),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
OUT='/home/claude/app/out/'; import os; os.makedirs(OUT,exist_ok=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        c=await b.new_context(viewport=dict(width=412,height=840),device_scale_factor=1.5,has_touch=True,is_mobile=True)
        pg=await c.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        await pg.add_init_script("localStorage.setItem('fc',JSON.stringify({v:1,set:{open:true},days:{}}))"); await pg.goto('http://127.0.0.1:8123/'); await pg.wait_for_function('D'); await pg.wait_for_timeout(300)
        n=0
        async def shot(t):
            nonlocal n; await pg.wait_for_timeout(230); await pg.screenshot(path=f'{OUT}{n:02d}-{t}.png'); n+=1
        # shapes montage
        await pg.evaluate("""()=>{const w=document.createElement('div');w.id='mont';w.style='position:fixed;inset:0;z-index:9;background:#000;display:grid;grid-template-columns:repeat(18,1fr);gap:2px;font-size:7px;color:#888';w.innerHTML=D.c.map(c=>'<div class="shape" style="padding:2px;min-height:0;display:block;text-align:center"><svg viewBox="0 0 240 240" style="height:52px;max-width:100%"><path d="'+c.s+'"/></svg>'+c.c+'</div>').join('');document.body.append(w)}""")
        await pg.set_viewport_size(dict(width=1200,height=820)); await shot('shapes'); await pg.evaluate("document.querySelector('#mont').remove()"); await pg.set_viewport_size(dict(width=412,height=840))
        await shot('home')
        await pg.tap('[data-a=play][data-v=o] >> nth=0'); await shot('country0')
        ans=await pg.evaluate("O.c.n"); print('answer',ans, await pg.evaluate("[O.nb,O.cap,O.fl,O.ci,O.pop,O.cur,O.tr]"))
        for g in ['Mex','Japan']:
            await pg.fill('.ask input',g); 
            if g=='Mex': await shot('suggest')
            await pg.tap('.sug button >> nth=0') if await pg.is_visible('.sug') else await pg.tap('.go')
        await shot('country2'); await pg.fill('.ask input',ans); await pg.tap('.go'); await shot('countrywin'); await pg.tap('[data-a=next]')
        await shot('nb0'); nb=await pg.evaluate("O.nb.map(c=>BY[c].n)")
        await pg.fill('.ask input','Fiji'); await pg.tap('.go')
        for x in nb:
            await pg.fill('.ask input',x); await pg.tap('.go')
            if x==nb[0]: await shot('nb1')
        await shot('nbdone'); await pg.tap('[data-a=next]')
        a=await pg.evaluate("[O.cap.a,O.cap.o.find(x=>x!==O.cap.a)]"); await pg.tap(f'.opt[data-v="{a[1]}"]'); await pg.tap(f'.opt[data-v="{a[0]}"]'); await shot('capital'); await pg.tap('[data-a=next]')
        f=await pg.evaluate("O.c.c"); await pg.wait_for_timeout(300); await pg.tap(f'.flags button[data-v="{f}"]'); await shot('flag'); await pg.tap('[data-a=next]')
        if await pg.evaluate("!O.ci.area"):
            for x in await pg.evaluate("O.ci.a.slice().reverse()"): await pg.tap(f'.opt[data-v="{x}"]')
            await shot('cities'); await pg.tap('[data-a=check]'); await shot('citiesdone')
        else: await pg.tap(f'.opt[data-v="{await pg.evaluate("O.ci.area.a")}"]'); await shot('area')
        await pg.tap('[data-a=next]')
        await pg.tap(f'.opt[data-v="0|{await pg.evaluate("O.pop.a")}"]'); await pg.tap(f'.opt[data-v="1|{await pg.evaluate("O.cur.o.find(x=>x!==O.cur.a)")}"]'); await shot('pop'); await pg.tap('[data-a=next]')
        await pg.tap(f'.opt[data-v="{await pg.evaluate("O.tr.a")}"]'); await shot('trivia'); await pg.tap('[data-a=next]'); await shot('outlinedone'); await pg.tap('[data-a=home] >> nth=-1'); await shot('home1')
        await pg.tap('.big'); await pg.evaluate("window.FC.site('maptap',{'2026-12-22':{s:874},'2026-12-21':{s:919}})")
        await pg.evaluate("go('shot')"); await shot('shot0')
        for i in range(5):
            r=await pg.evaluate("""(i)=>{const p=L.p[i],c=i==3?D.c.find(c=>!p.a.includes(c.c)).c:p.a[p.a.length-1-(i%3)],t=D.m.t.find(x=>x[0]===c);let X,Y;if(t){X=t[1];Y=t[2]}else{const b=BY[c].ll;X=(b[0]+180)/360*4096;const mm=y=>Math.log(Math.tan(Math.PI/4+y*Math.PI/360))*180/Math.PI;Y=(mm(84)-mm(b[1]))/360*4096}
              map.s=Math.max(map.s,t?3:.6);map.x=206-X*map.s;map.y=430-Y*map.s;map.clamp();map.draw();return [p.q,c,X*map.s+map.x,Y*map.s+map.y]}""",i)
            await pg.wait_for_timeout(100); await pg.touchscreen.tap(r[2],r[3]); await pg.wait_for_timeout(120)
            print(r[0],r[1],'picked',await pg.evaluate("L.at"))
            if i<2: await shot('pin')
            await pg.tap('[data-a=drop]'); 
            if i in(0,3): await shot('drop')
            await pg.wait_for_timeout(320); await pg.tap('[data-a=nextShot]')
        await shot('result'); await pg.tap('.ans >> nth=0'); await shot('expand'); await pg.tap('.foot .big')
        await pg.evaluate("window.FC.site('orbs',{'2026-12-22':{s:9,done:true}})"); await shot('homeall')
        await pg.tap('[data-a=scores] >> nth=-1'); await shot('scores1')
        await pg.evaluate("""()=>{const r=rng('x');for(let i=1;i<40;i++){if(i==7)continue;const d=rec(addDays(today(),-i));d.o={g:Array(1+Math.floor(r()*6)).fill('PER'),win:r()>.08,r:6,n:[],w:0,x:[[],[],[],[],[]],ok:[true,false,true],b:Math.floor(r()*7),done:true,c:'PER'};d.m={s:700+Math.floor(r()*290)};d.d={s:4+Math.floor(r()*9),done:true};d.l={pins:[['PER',90],['PER',90],['PER',0],['PER',90],['PER',90]],q:D.p.slice(0,5).map(p=>p.q),t:500+Math.floor(r()*1900),done:true}}render()}""")
        for t in 'omld': await pg.tap(f'[data-a=tab][data-v={t}]'); await shot('scores-'+t)
        await pg.evaluate("go('settings')"); await shot('settings'); await pg.tap('[data-v="look|Light"]'); await pg.tap('[data-v="unit|Kilometers"]'); await shot('settingslight')
        await pg.evaluate("go('home')"); await shot('homelight'); await pg.evaluate("go('result',{k:addDays(today(),-1),from:'scores'})"); await shot('pastlight')
        await pg.set_viewport_size(dict(width=412,height=500)); await pg.evaluate("()=>{window.__now='2026-12-25T10:00';S.set.open=true;S.days={};O=null;L=null;go('outline')}"); await shot('keyboard')
        await pg.evaluate("()=>{S.days[today()].o.g=['USA','FRA'];S.days[today()].o.r=1;render()}"); await shot('keyboardnb')
        print('ERR',errs)
        sched=await pg.evaluate("""()=>{const o=[];for(let i=0;i<14;i++)o.push(countryFor(addDays('2026-12-22',i)).c.n);const q=promptsFor('2026-12-25').map(p=>p.q);const seen={};let rep=null;for(let i=0;i<120&&rep==null;i++)promptsFor(addDays('2026-12-22',i)).forEach(p=>{if(seen[p.q]!=null&&rep==null)rep=i;seen[p.q]=i});return [o,q,rep]}"""); print(sched)
        await b.close()
asyncio.run(main())
