import asyncio,http.server,threading,json
from playwright.async_api import async_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='/home/claude/app/web',**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8124),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
JS=r"""()=>{
 const bad=[],B=(...a)=>bad.length<60&&bad.push(a.join(' ')); const seen=new Set(); let small=0;
 for(let i=0;i<560;i++){ const k=addDays('2026-12-22',i); window.__now=k+'T12:00'; S.days={}; O=null; L=null; arg=null; go('outline'); const c=O.c; if(i<185){ if(seen.has(c.c))B('repeat',c.n,i); seen.add(c.c);} 
  const lose=i%2, chk=(n,q)=>{ if(new Set(q.o).size!==q.o.length)B(c.n,n,'dup',q.o); if(q.o.length!==4)B(c.n,n,'count',q.o.length,q.o); if(!q.o.includes(q.a))B(c.n,n,'no answer'); if(q.o.some(x=>!x||/undefined|NaN/.test(x)))B(c.n,n,'blank',q.o); };
  chk('cap',O.cap); if(O.ci.area)chk('area',O.ci.area); else if(O.ci.o.length<3)B(c.n,'cities'); chk('pop',O.pop); chk('cur',O.cur); chk('tr',O.tr); if(new Set(O.fl).size!==6)B(c.n,'flags');
  if(!O.nb.length)B(c.n,'nb');
  const ov=t=>{ const v=app.querySelector('.view'); if(v.scrollWidth>v.clientWidth+1)B(c.n,t,'wide'); app.querySelectorAll('h2,.opt span,.nb span,.row b').forEach(e=>{if(e.scrollWidth>e.clientWidth+2&&e.tagName!=='SPAN')B(c.n,t,'clip',e.textContent)}); if(/undefined|NaN/.test(app.textContent))B(c.n,t,'undefined'); const s=app.querySelector('.scroll'); if(s&&s.scrollHeight>s.clientHeight+2)small++; };
  if(lose){ D.c.filter(x=>x!==c).slice(i%150,i%150+6).forEach(submit);} else submit(c); ov('r0'); A.next();
  if(lose){ D.c.filter(x=>x!==c&&!c.b.includes(x.c)&&!c.xb.includes(x.c)&&!O.nb.includes(x.c)).slice(0,3).forEach(submit);} else O.nb.forEach(x=>submit(BY[x])); ov('r1'); if(roundState(cur()).pass===!!lose)B(c.n,'nbpass'); A.next();
  const pk=q=>{ if(lose) q.o.filter(x=>x!==q.a).slice(0,q.t).forEach(x=>A.pick(x)); else A.pick(q.a); };
  pk(O.cap); ov('r2'); A.next(); pk({o:O.fl,a:c.c,t:2}); ov('r3'); A.next();
  if(O.ci.area) pk(O.ci.area); else { (lose?O.ci.a.slice().reverse():O.ci.a).forEach(x=>A.city(x)); A.check(); } ov('r4'); A.next();
  A.pair('0|'+(lose?O.pop.o.find(x=>x!==O.pop.a):O.pop.a)); A.pair('1|'+O.cur.a); ov('r5'); A.next(); pk(O.tr); ov('r6'); A.next(); ov('end');
  const o=S.days[k].o; if(!o.done||o.b!==(lose?0:6))B(c.n,'bonus',o.b,JSON.stringify(o.ok)); if(o.win===!!lose)B(c.n,'win'); if(view!=='outline'||!/bonus rounds/.test(app.textContent))B(c.n,'end screen');
 }
 let pr=0; D.p.forEach(p=>{ pr++; if(p.a.length<3)B(p.q,'few'); if(new Set(p.a).size!==p.a.length)B(p.q,'dup'); p.a.forEach(c=>{if(!BY[c])B(p.q,'unknown',c)}); if(miles(p,p.a[p.a.length-1])!==500)B(p.q,'top'); if(p.n)Object.keys(p.n).forEach(c=>{if(!p.a.includes(c))B(p.q,'note',c)}); });
 for(let i=0;i<400;i++) if(new Set(promptsFor(addDays('2026-12-22',i)).map(p=>p.q)).size!==5)B('same-day repeat',i);
 // every country can be tapped on the map
 window.__now='2026-12-25T12:00'; S.days={}; L=null; go('shot'); let miss=[]; const mm=y=>Math.log(Math.tan(Math.PI/4+y*Math.PI/360))*180/Math.PI;
 D.c.forEach(c=>{ const t=D.m.t.find(x=>x[0]===c.c); let X,Y; if(t){X=t[1];Y=t[2]} else {X=(c.ll[0]+180)/360*4096;Y=(mm(84)-mm(c.ll[1]))/360*4096} map.s=t?6:3; map.x=200-X*map.s; map.y=400-Y*map.s; const h=map.hit([200,400]); if(h!==c.c)miss.push(c.n+'>'+h); });
 // backup and restore keep both sets of days
 S.days={'2026-12-24':{m:{s:900}}}; const r=FC.restored(JSON.stringify({v:1,set:{look:'Light',unit:'Miles',block:true},days:{'2026-12-23':{m:{s:800}}}})); const r2=FC.restored('{"x":1}'), r3=FC.restored('nope');
 FC.site('orbs','{"2026-12-25":{"s":99},"bad":{"s":1},"2026-12-24":{"s":7}}'); 
 const x=[]; for(let i=0;i<12;i++)x.push(countryFor(addDays('2026-12-22',i)).c.n);
 return {bad,small,pr,miss,days:JSON.stringify(S.days),r,r2,r3,look:document.body.className,x,xmas:promptsFor('2026-12-25').map(p=>p.q)};
}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=await b.new_page(viewport=dict(width=412,height=840)); e=[]
        pg.on('pageerror',lambda x:e.append(str(x))); await pg.add_init_script("localStorage.setItem('fc',JSON.stringify({v:1,set:{open:true},days:{}}))"); await pg.goto('http://127.0.0.1:8124/'); await pg.wait_for_function('D')
        r=await pg.evaluate(JS); print(json.dumps(r,ensure_ascii=False,indent=0)[:6000]); print('page errors',e[:5]); await b.close()
asyncio.run(main())
