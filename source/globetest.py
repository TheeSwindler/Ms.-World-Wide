import asyncio,http.server,threading,os,json
from playwright.async_api import async_playwright
ROOT=os.path.dirname(os.path.abspath(__file__))
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=ROOT+'/web',**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8127),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
bad=[]
def ok(c,m): print(('ok   ' if c else 'FAIL ')+m); c or bad.append(m)
NAT="window.__op=[];window.Native=new Proxy({},{get:(t,k)=>k==='load'?()=>localStorage.getItem('n'):k==='save'?(j)=>localStorage.setItem('n',j):k==='night'?()=>true:k==='version'?()=>'2.3':(...a)=>{if(k==='open')__op.push(a[0])}});if(!localStorage.getItem('n'))localStorage.setItem('n',JSON.stringify({v:1,set:{open:true},days:{}}))"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); c=await b.new_context(viewport=dict(width=412,height=840),device_scale_factor=2.6,has_touch=True,is_mobile=True); pg=await c.new_page(); er=[]; pg.on('pageerror',lambda x:er.append(str(x)))
        await pg.add_init_script(NAT); await pg.goto('http://127.0.0.1:8127/'); await pg.wait_for_function('D')
        E=pg.evaluate; clip=dict(x=0,y=20,width=412,height=400)
        # where does a place on Earth sit on screen (y right, z up, x toward you)
        await E("window.at=(lon,lat)=>{const r=Math.PI/180,a=[Math.cos(lat*r)*Math.cos(lon*r),Math.cos(lat*r)*Math.sin(lon*r),Math.sin(lat*r)],M=FC_globeState().M;return M.map(q=>q[0]*a[0]+q[1]*a[1]+q[2]*a[2])}")
        a=await E("at(-75,15)"); await pg.wait_for_timeout(1500); d=await E("at(-75,15)"); ok(a[0]>.9 and .1<d[1]-a[1]<.25,f'turns slowly eastward by itself ({d[1]-a[1]:.3f} radii in 1.5 s)')
        await pg.screenshot(path='out/g0.png',clip=clip)
        bx=await pg.locator('.globe').bounding_box(); cx,cy=bx['x']+bx['width']/2,bx['y']+bx['height']/2
        for n,dx,dy in(('right',50,0),('left',-50,0),('up',0,-50),('down',0,50),('diagonal',35,35)):
            await pg.mouse.move(cx,cy); await pg.mouse.down(); s=await E("(()=>{const M=FC_globeState().M;return M[0].slice()})()")
            for i in range(1,11): await pg.mouse.move(cx+dx*i/10,cy+dy*i/10); await pg.wait_for_timeout(12)
            e=await E("(v)=>{const M=FC_globeState().M;return M.map(q=>q[0]*v[0]+q[1]*v[1]+q[2]*v[2])}",s); R=80*bx['width']/204
            ok(abs(e[1]-dx/R)<.03 and abs(-e[2]-dy/R)<.03,f'drag {n}: the spot stays under the finger'); await pg.wait_for_timeout(180); await pg.mouse.up(); w=await E("Math.hypot(...FC_globeState().W)"); ok(w<.3,f'  held still, then let go: no fling ({w:.2f})')
        await pg.mouse.move(cx-60,cy); await pg.mouse.down()
        for i in range(1,7): await pg.mouse.move(cx-60+20*i,cy); await pg.wait_for_timeout(8)
        await pg.mouse.up(); v=[await E("Math.hypot(...FC_globeState().W)")]
        for _ in range(5): await pg.wait_for_timeout(900); v.append(await E("Math.hypot(...FC_globeState().W)"))
        ok(v[0]>5 and all(x>y or y==0 for x,y in zip(v,v[1:])) and v[-1]<.5,'flick spins fast, then slows: '+' '.join(f'{x:.2f}' for x in v)); await pg.screenshot(path='out/g1.png',clip=clip)
        m=await E("(()=>{const M=FC_globeState().M;let e=0;for(let i=0;i<3;i++)for(let j=0;j<3;j++){const d=M[i][0]*M[j][0]+M[i][1]*M[j][1]+M[i][2]*M[j][2];e=Math.max(e,Math.abs(d-(i===j?1:0)))}return e})()"); ok(m<1e-9,'globe stays undistorted')
        # arcs light one by one; each is remembered
        await E("(()=>{const d=rec(today());d.o={g:['PER'],win:true,r:6,n:[],w:0,x:[[],[],[],[],[]],ok:[true],b:4,done:true,c:'PER'};go('home')})()"); await pg.wait_for_timeout(800); await pg.screenshot(path='out/g2.png',clip=clip); await pg.wait_for_timeout(600); ok(await E("globe.lit.join()")=='1,0,0,0' and await E("rec(today()).fx")==1,'first game lights one arc')
        await E("go('scores')"); await E("go('home')"); ok(await E("globe.lit.join()+globe.plan.length")=='1,0,0,00','it does not replay on the next visit')
        # finish a live site: nothing plays until it closes
        await E("(()=>{rec(today()).l={pins:[],q:[],t:900,done:true};A.play('m');FC.site('maptap',{[today()]:{s:874}})})()"); await pg.wait_for_timeout(1200); ok(await E("rec(today()).fx")==1 and not await E("globe.on"),'waits while MapTap covers it'); await pg.wait_for_timeout(500)
        await E("FC.resume()"); await pg.wait_for_timeout(2400); ok(await E("rec(today()).fx")==3 and await E("globe.lit.join()")=='1,1,1,0','two arcs light after MapTap closes')
        await E("A.play('d')"); await E("FC.site('orbs',{[today()]:{s:9,done:true}})"); await E("FC.resume()"); fr=[]
        for i in range(140):
            await pg.screenshot(path=f'out/f{i:03d}.png',clip=clip); fr.append(await E("[+(globe.at||0).toFixed(2),globe.bits.length,+globe.glow.toFixed(2),+globe.dim.toFixed(2)]")); 
            if fr[-1][0]>3.3: break
        print([f for f in fr if f[1] or f[2]][::4]); ok(await E("rec(today()).fx")==5 and max(f[1] for f in fr)==64,'last arc, flash and burst play'); await pg.wait_for_timeout(1500); ok(await E("globe.bits.length+globe.plan.length+globe.glow")==0,'finale ends cleanly'); await pg.screenshot(path='out/g3.png')
        await pg.reload(); await pg.wait_for_function('D'); await pg.wait_for_timeout(700); ok(await E("globe.plan.length+globe.bits.length")==0 and await E("globe.lit.join()")=='1,1,1,1','finale plays once a day, even after a restart')
        t=await E("(()=>{const t=performance.now();for(let i=0;i<200;i++)globe.paint();return (performance.now()-t)/200})()"); print(f'draw time {t:.2f} ms')
        await E("(()=>{const k=today();S.days[k].fx=0;go('settings');A.opt('look|Light');go('home')})()"); await pg.wait_for_timeout(2500); 
        for i in range(12):
            if await E("globe.bits.length")>0: break
            await pg.wait_for_timeout(120)
        await pg.screenshot(path='out/g4.png'); await E("go('scores')"); await pg.wait_for_timeout(100); ok(await E("globe===null"),'stops when you leave the home screen')
        c2=await b.new_context(viewport=dict(width=412,height=840),reduced_motion='reduce'); p2=await c2.new_page(); await p2.add_init_script(NAT); await p2.goto('http://127.0.0.1:8127/'); await p2.wait_for_function('D'); a=await p2.evaluate("FC_globeState().M.flat().map(x=>x.toFixed(9)).join()"); await p2.wait_for_timeout(600); ok(a==await p2.evaluate("FC_globeState().M.flat().map(x=>x.toFixed(9)).join()"),'holds still when the phone has animations turned off')
        ok(not er,'no page errors '+str(er[:3])); print('FAILURES',len(bad)); await b.close()
asyncio.run(main())
