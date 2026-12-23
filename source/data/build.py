import json,re,math,csv,random,collections
from shapely.geometry import shape,Polygon,MultiPolygon,LineString,Point
from shapely.ops import unary_union,transform
from shapely import affinity
G='/home/claude/geodata/'
wc={c['c']:c for c in json.load(open(G+'wc.json'))}
if 'UNK' in wc: wc['XKX']=wc.pop('UNK')
triv={};
for l in open('trivia.txt'):
    p=l.rstrip('\n').split('|'); triv[p[0]]=p[1:]
fame={}
for l in open('fame.txt'):
    p=l.split(); 
    for c in p[1:]: fame[c]=int(p[0])
C=sorted(fame)
NAME={'COD':'DR Congo','COG':'Republic of the Congo','CIV':'Ivory Coast','CPV':'Cape Verde','TLS':'East Timor','CZE':'Czechia','MMR':'Myanmar','SWZ':'Eswatini','MKD':'North Macedonia','USA':'United States','GBR':'United Kingdom','ARE':'United Arab Emirates','TUR':'Turkey','XKX':'Kosovo','PSE':'Palestine','VAT':'Vatican City','STP':'São Tomé and Príncipe','FSM':'Micronesia','GMB':'Gambia','BHS':'Bahamas'}
name={c:NAME.get(c,wc[c]['n']) for c in C}
# ---------- geometry
def load(f):
    d=collections.defaultdict(list)
    for x in json.load(open(G+'raw/'+f))['features']: d[x['properties']['ADM0_A3']].append((x['properties'],shape(x['geometry']).buffer(0)))
    return d
n50,n10=load('ne_50m_admin_0_countries.geojson'),load('ne_10m_admin_0_countries.geojson')
FIX={'KOS':'XKX','PSX':'PSE','SDS':'SSD'}
sovname={}
for d in (n50,n10):
    for a,l in d.items():
        for p,g in l:
            if p['TYPE'] in('Sovereign country','Country') and p['SOVEREIGNT']==p['ADMIN']: sovname[p['SOVEREIGNT']]=FIX.get(a,a)
OW={'SOL':'SOM','CYN':'CYP','CNM':'CYP','ESB':'GBR','WSB':'GBR','KAB':'KAZ','USG':'USA','HKG':'CHN','MAC':'CHN','SAH':'ESH','PSX':'PSE','KOS':'XKX','SDS':'SSD'}
def owner(p):
    a=p['ADM0_A3']
    if a in OW: return OW[a]
    s=sovname.get(p['SOVEREIGNT']); return FIX.get(s,s)
geo=collections.defaultdict(list); home={}
for a,l in n50.items():
    for p,g in l:
        o=owner(p)
        if a=='ATA' or o is None: continue
        geo[o].append(g)
        if o==FIX.get(a,a): home[o]=g
for c in C:   # tiny ones absent at 50m
    if c not in home:
        for a,l in n10.items():
            for p,g in l:
                if FIX.get(a,a)==c: home[c]=g; geo[c].append(g); print('from 10m',c)
own={c:unary_union(geo[c]) for c in geo}
from shapely.geometry import Polygon as PG
own['KAZ']=unary_union([PG(p.exterior) for p in (own['KAZ'].geoms if own['KAZ'].geom_type=='MultiPolygon' else [own['KAZ']])])
miss=[c for c in C if c not in home]; assert not miss,miss
h10={}
for a,l in n10.items():
    for p,g in l:
        k=FIX.get(a,a)
        if k in fame: h10[k]=g
polys=lambda g:[g] if g.geom_type=='Polygon' else [p for p in g.geoms if p.geom_type=='Polygon']
R=6371.0
def hav(a,b):
    l1,p1,l2,p2=map(math.radians,(*a,*b)); h=math.sin((p2-p1)/2)**2+math.cos(p1)*math.cos(p2)*math.sin((l2-l1)/2)**2
    return 2*R*math.asin(min(1,math.sqrt(h)))
def area(p): return p.area*math.cos(math.radians(p.centroid.y))
def shift(g,lon): # recentre longitudes on lon
    def f(x,y):
        return ([((v-lon+180)%360)-180 for v in x],list(y)) if hasattr(x,'__iter__') else (((x-lon+180)%360)-180,y)
    return transform(f,g)
DROP={'NOR':lambda c:c.y>72 or c.y<0,'USA':lambda c:not(-126<c.x<-66 and 24<c.y<50),'NLD':lambda c:c.x<0,'FRA':lambda c:not(-6<c.x<10 and 40<c.y),'NZL':lambda c:c.x<0 or c.y<-48 or c.y>-34,'ESP':lambda c:c.y<34.5,'PRT':lambda c:c.x<-10,'ECU':lambda c:c.x<-85,'CHL':lambda c:c.x<-77,'ZAF':lambda c:c.y<-40,'AUS':lambda c:c.y<-45 or c.x<112,'GNQ':lambda c:c.y<0,'CRI':lambda c:c.y<7,'COL':lambda c:c.x<-79.5,'IND':lambda c:False}
def main(c):
    ps=sorted(polys(h10.get(c,home[c])),key=area,reverse=True)
    if c in DROP: ps=[p for p in ps if not DROP[c](p.centroid)]
    A=area(ps[0]); b=ps[0].bounds; diag=hav(b[:2],b[2:]) if b[2]-b[0]<180 else 6000
    keep=[ps[0]]; rest=ps[1:]; lim=max(400,.6*diag); tot=sum(map(area,ps))
    ch=True
    while ch and rest:
        ch=False
        for p in list(rest):
            q=p.representative_point().coords[0]
            if any(min(hav(q,k.representative_point().coords[0]),hav(q,k.exterior.coords[0]))<lim+ (diag/2 if k is ps[0] else 0) for k in keep[:40]):
                rest.remove(p)
                if area(p)>tot*.0004: keep.append(p); ch=True
    return keep
cen={}
for c in C:
    g=main(c); big=g[0].representative_point().x; m=shift(MultiPolygon(g),big)
    w=[(area(p),p.centroid) for p in polys(m)]; s=sum(a for a,_ in w)
    cen[c]=(((sum(a*q.x for a,q in w)/s)+big+180)%360-180, sum(a*q.y for a,q in w)/s)
def merc(y): return math.degrees(math.log(math.tan(math.pi/4+math.radians(y)/2)))
def path(ps,lon,size):
    m=[shift(p,lon) for p in ps]; m=[transform(lambda x,y:(list(x),[-merc(v) for v in y]) if hasattr(x,'__iter__') else (x,-merc(y)),p) for p in m]
    u=MultiPolygon([p for p in m]); x0,y0,x1,y1=u.bounds; s=size/max(x1-x0,y1-y0); ox=(size-(x1-x0)*s)/2; oy=(size-(y1-y0)*s)/2
    out=''
    for p in m:
        q=affinity.affine_transform(p,[s,0,0,s,ox-x0*s,oy-y0*s]).simplify(.35)
        for part in polys(q):
            for ring in [part.exterior,*part.interiors]:
                pts=[(round(x,1),round(y,1)) for x,y in ring.coords]
                if len(pts)<4: continue
                out+='M'+'L'.join(f'{x:g} {y:g}' for x,y in pts[:-1])+'Z'
    return out
# ---------- borders
wc['LKA']['b']=[]
for k in('IND',): wc[k]['b']=[x for x in wc[k]['b'] if x!='LKA']
bor={c:[b for b in ('XKX' if b=='UNK' else b for b in wc[c]['b']) if b in fame or b=='ESH'] for c in C}
extra=[('XKX',x) for x in('ALB','MKD','MNE','SRB')]
for a,b in extra:
    for p,q in((a,b),(b,a)):
        if q not in bor[p]: bor[p].append(q)
for c in C:
    for b in bor[c]:
        if b in fame and c not in bor[b]: print('asym',c,b); bor[b].append(c)
ovs=[('FRA','BRA'),('FRA','SUR'),('FRA','NLD'),('GBR','ESP'),('GBR','CYP'),('DNK','CAN'),('ESP','MAR')]
allb={c:set(bor[c]) for c in C}
for a,b in ovs: allb[a].add(b); allb[b].add(a)
near={}; M={c:main(c) for c in C}
for c in C:
    if not bor[c]:
        A=[shift(p,cen[c][0]) for p in main(c)]
        def dm(o):
            best=1e9
            aa=[v for p in M[c][:12] for v in list(p.exterior.coords)[::max(1,len(p.exterior.coords)//24)]]
            for q in M[o]:
                step=max(1,len(q.exterior.coords)//80)
                for v in list(q.exterior.coords)[::step]:
                    for u in aa[:90]: best=min(best,hav(u,v))
            return best
        cand=sorted((o for o in C if o!=c),key=lambda o:hav(cen[c],cen[o]))[:22]
        near[c]=sorted(cand,key=dm)[:6]
# ---------- population
pop={}
for r in csv.DictReader(open(G+'raw/pop.csv')): pop[r['Country Code']]=float(r['Value'])
pop.update({'TWN':23400000,'VAT':500,'XKX':pop.get('XKX',1600000),'ERI':pop.get('ERI',3500000)})
print('nopop',[c for c in C if c not in pop])
# ---------- currency
CUR={'BGR':'Euro','HRV':'Euro','ZWE':'ZiG','PAN':'Balboa','SLV':'US dollar','ECU':'US dollar','CUB':'Peso','LSO':'Loti','BTN':'Ngultrum','PSE':'Shekel','MNE':'Euro','XKX':'Euro','STP':'Dobra','BIH':'Convertible mark','TLS':'US dollar','MHL':'US dollar','FSM':'US dollar','PLW':'US dollar','NAM':'Dollar','CHE':'Franc','LIE':'Franc','KIR':'Dollar','TUV':'Dollar','NRU':'Dollar','CHN':'Yuan','USA':'Dollar','ARM':'Dram','TJK':'Somoni','ISR':'Shekel','VEN':'Bolívar','POL':'Złoty','MDV':'Rufiyaa','GEO':'Lari','UKR':'Hryvnia','NIC':'Córdoba','GTM':'Quetzal','HND':'Lempira','PRY':'Guaraní','CRI':'Colón','BOL':'Boliviano','VUT':'Vatu','WSM':'Tala','TON':'Paʻanga','PNG':'Kina','ISL':'Króna','NOR':'Krone','DNK':'Krone','SWE':'Krona','CZE':'Koruna','PRT':'Euro','MRT':'Ouguiya','GMB':'Dalasi','SLE':'Leone','GHA':'Cedi','NGA':'Naira','AGO':'Kwanza','ZMB':'Kwacha','MWI':'Kwacha','MOZ':'Metical','MDG':'Ariary','BWA':'Pula','SWZ':'Lilangeni','ETH':'Birr','ERI':'Nakfa','CPV':'Escudo','UZB':'Sum','KGZ':'Som','KAZ':'Tenge','TKM':'Manat','AZE':'Manat','MNG':'Tögrög','KHM':'Riel','LAO':'Kip','MMR':'Kyat','THA':'Baht','VNM':'Dong','MYS':'Ringgit','IDN':'Rupiah','BGD':'Taka','AFG':'Afghani','ALB':'Lek','MKD':'Denar','SRB':'Dinar','ROU':'Leu','MDA':'Leu','HUN':'Forint','RUS':'Ruble','BLR':'Ruble','TUR':'Lira','BRA':'Real','PER':'Sol','HTI':'Gourde','ARG':'Peso','ZAF':'Rand','JPN':'Yen','KOR':'Won','PRK':'Won','TWN':'Dollar','GBR':'Pound','EGY':'Pound','SDN':'Pound','SSD':'Pound','SYR':'Pound','LBN':'Pound'}
AFR={c for c in C if any('CFA' in x[1] for x in wc[c]['cur'])}
cur={}
for c in C:
    if c in CUR: cur[c]=CUR[c]
    elif c in AFR: cur[c]='CFA franc'
    else: cur[c]=wc[c]['cur'][0][1].split()[-1].capitalize()
cur['XKX']='Euro'
# ---------- cities
ne=collections.defaultdict(dict)
for f in json.load(open(G+'raw/ne_10m_populated_places_simple.geojson'))['features']:
    p=f['properties']; a=FIX.get(p['adm0_a3'],p['adm0_a3']); ne[a][p['name']]=max(ne[a].get(p['name'],0),p['pop_max'])
c2={wc[c]['c2']:c for c in C}; gn=collections.defaultdict(dict)
for k,n,p in json.load(open(G+'cities.json')):
    if k in c2: gn[c2[k]][n]=max(gn[c2[k]].get(n,0),p)
norm=lambda s:re.sub(r'[^a-z]','',__import__('unicodedata').normalize('NFD',s.lower()))
GA={'Ulan Bator':'Ulaanbaatar','New York City':'New York','Nay Pyi Taw':'Naypyidaw',"Sana'a":'Sanaa'}
EX={'Antwerpen':'Antwerp','Gent':'Ghent','Brugge':'Bruges','Köln':'Cologne','Genève':'Geneva','Göteborg':'Gothenburg','Århus':'Aarhus','Sevilla':'Seville','Luimneach':'Limerick','Gaillimh':'Galway','Pátra':'Patras','Thessaloníki':'Thessaloniki','Lárisa':'Larissa','Ulan Bator':'Ulaanbaatar','Nay Pyi Taw':'Naypyidaw','Nizhniy Novgorod':'Nizhny Novgorod',"Homyel'":'Homyel','Frankfurt am Main':'Frankfurt','Bombay':'Mumbai','Nazrēt':'Nazret',"Hamhŭng":'Hamhung',"Namp’o":'Nampo',"Sunch’ŏn":'Sunchon','Hŭngnam':'Hungnam','Al Ḩudaydah':'Hodeidah','Ta‘izz':'Taiz','Ḩamāh':'Hama','Ḩawallī':'Hawalli','Saint Petersburg':'St. Petersburg','Montréal':'Montreal','Québec':'Quebec','Zürich':'Zurich','Bender':'Bender','Kraków':'Kraków'}
def nice(n,c):
    U=__import__('unicodedata')
    n=n.replace('\u200e','').replace('’',"'").replace('‘',"'")
    if n in EX: return EX[n]
    if c in('LVA','LTU'): return n
    d=U.normalize('NFD',n); kill='\u0304\u0323\u0331\u032e\u0306' + ('' if c in('TUR','ROU','AZE','TKM','XKX','ALB','MDA') else '\u0327')
    if c in('FRA','PRT','BRA','CIV','BEN','TGO','SEN','CMR','GAB','GIN','HTI'): kill=kill.replace('\u0327','')
    return U.normalize('NFC',''.join(x for x in d if x not in kill))
cities={}
for c in C:
    e={norm(k):v for k,v in ne[c].items()}; pick=[]
    for n,q in sorted(gn[c].items(),key=lambda x:-x[1]):
        p=e.get(norm(n)) or e.get(norm(GA.get(n,'?')))
        if not p or p<3000: continue
        if any(norm(n) in norm(m) or norm(m) in norm(n) for m,_,_ in pick): continue
        if all(P>=1.03*p and Q>=1.12*q for _,P,Q in pick): pick.append((n,p,q))
        if len(pick)==4: break
    cities[c]=[nice(x[0],c) for x in pick]
cities.update({'AGO':['Luanda','Huambo','Benguela','Malanje'],'ISR':['Jerusalem','Tel Aviv','Haifa','Nazareth'],'CYP':['Nicosia','Limassol','Larnaca','Paphos'],'SVN':['Ljubljana','Maribor','Kranj','Koper'],'LBN':['Beirut','Tripoli','Sidon','Tyre']})
for l in open('cityfix.txt'):
    k,_,v=l.rstrip('\n').partition(' '); cities[k]=[x for x in v.split(',') if x]
cities['PSE']=['Gaza City','Hebron','Nablus','Ramallah']
CAP={'MNG':'Ulaanbaatar','SMR':'San Marino','GRD':"St. George's",'ATG':"St. John's",'ISL':'Reykjavík','ISR':'','PSE':'','GNQ':'Ciudad de la Paz','ZAF':'Pretoria','BOL':'Sucre','XKX':'Pristina','LKA':'Sri Jayawardenepura Kotte','SWZ':'Mbabane','KAZ':'Astana','BDI':'Gitega','USA':'Washington, D.C.','KIR':'South Tarawa','UKR':'Kyiv','CHE':'Bern','NRU':'Yaren','MYS':'Kuala Lumpur','BEN':'Porto-Novo','CIV':'Yamoussoukro','TZA':'Dodoma','MHL':'Majuro','TCD':"N'Djamena",'MCO':'Monaco'}
AVOID={'BOL':['La Paz'],'ZAF':['Cape Town','Bloemfontein'],'LKA':['Colombo'],'PSE':['Jerusalem','East Jerusalem','Gaza'],'ISR':['Tel Aviv','Tel Aviv-Yafo'],'SWZ':['Lobamba'],'MYS':['Putrajaya'],'CHL':['Valparaíso','Valparaiso'],'CIV':[],'MNE':['Cetinje'],'GEO':['Kutaisi'],'KIR':['Tarawa'],'NRU':[],'IDN':['Nusantara'],'MMR':['Nay Pyi Taw'],'GRD':["Saint George's"],'KAZ':['Nur-Sultan'],'PRT':['Funchal'],'NZL':['Manukau City']}
cap={c:CAP.get(c,(wc[c]['cap'] or ['?'])[0]) for c in C}
capd={}
rnd=random.Random(5)
for c in C:
    if not cap[c]: capd[c]=[]; continue
    pool=[n for n,_ in sorted(gn[c].items(),key=lambda x:-x[1]) if norm(n)!=norm(cap[c]) and norm(cap[c]) not in norm(n) and norm(n) not in norm(cap[c]) and n not in AVOID.get(c,[])]
    e={norm(k) for k in ne[c]}
    pool=[n for n in pool if len(n)<22 and '(' not in n and not re.search(r'\d|Village| City$|Kampung|Mueang|Nones',n)]
    pool=[nice(n,c) for n in ([n for n in pool if norm(n) in e]+[n for n in pool if norm(n) not in e])[:5]]
    if c in('SGP','VAT','MCO','NRU','TUV','LIE','SMR','AND','PLW','LUX','MLT','BHR','DJI','BRN') or len(pool)<3 : 
        pool=[cap[o] for o in sorted((o for o in C if o!=c),key=lambda o:hav(cen[c],cen[o])) if cap[o] and o not in('LKA','NLD')][:5]
    capd[c]=pool
print('SGP cap',cap['SGP'],capd['SGP'])
# skip capital round where the answer is given away by the name
# ---------- aliases
AL=collections.defaultdict(set)
for c in C:
    for a in wc[c]['alt']+[wc[c]['n'],wc[c]['o']]:
        if len(a)>3 and re.match(r"^[A-Za-zÀ-ž' .,-]+$",a): AL[c].add(a)
for c,a in {'USA':['USA','US','America','United States of America'],'GBR':['UK','Britain','Great Britain','England'],'ARE':['UAE','Emirates'],'COD':['DRC','Democratic Republic of the Congo','Congo-Kinshasa'],'COG':['Congo','Congo-Brazzaville'],'TLS':['Timor-Leste'],'CIV':["Cote d'Ivoire"],'CPV':['Cabo Verde'],'SWZ':['Swaziland'],'MMR':['Burma'],'CZE':['Czech Republic'],'TUR':['Türkiye','Turkiye'],'MKD':['Macedonia'],'VAT':['Vatican','Holy See'],'NLD':['Holland'],'GMB':['The Gambia'],'BHS':['The Bahamas'],'FSM':['Federated States of Micronesia'],'KOR':['Korea'],'BIH':['Bosnia'],'STP':['Sao Tome']}.items(): AL[c]|=set(a)
REG={'Africa':'Africa','Asia':'Asia','Europe':'Europe','Oceania':'Oceania'}
cont={c:('South America' if wc[c]['sub']=='South America' else 'North America' if wc[c]['reg']=='Americas' else wc[c]['reg']) for c in C}
sub={c:wc[c]['sub'] for c in C}
lang={c:[l for l in wc[c]['lang'] if 'Sign' not in l] for c in C}
countries=[]
for c in C:
    ps=main(c)
    countries.append(dict(c=c,f=wc[c]['c2'].lower() if c!='XKX' else 'xk',n=name[c],a=sorted(x for x in AL[c] if x!=name[c]),ll=[round(cen[c][0],2),round(cen[c][1],2)],cont=cont[c],cap=cap[c],cd=capd[c],b=[b for b in bor[c] if b in fame],xb=sorted(allb[c]-set(bor[c])),nr=near.get(c,[]),p=round(pop[c]),ar=wc[c]['area'],cu=cur[c],ci=cities[c],tld=(wc[c]['tld'] or [''])[0],la=lang[c],fm=fame[c],q=triv[c],s=path(ps,cen[c][0],240)))
terr=[dict(n=x['n'],ll=None) for x in []]
json.dump(countries,open('countries.json','w'),ensure_ascii=False,separators=(',',':'))
# ---------- world map, Web Mercator 4096 wide
W=4096
def pj(x,y):
    y=max(-60,min(84,y)); return ((x+180)/360*W, (merc(84)-merc(y))/360*W)
mp=[];tiny=[]
for o,g in own.items():
    d='';
    for p in polys(g):
        for ring in [p.exterior,*p.interiors]:
            pts=[];
            for x,y in ring.coords:
                a,b=pj(x,y); q=(round(a),round(b)) if g.area>30 else (round(a,1),round(b,1))
                if not pts or pts[-1]!=q: pts.append(q)
            if len(pts)<3: continue
            d+='M'+'L'.join(f'{x:g} {y:g}' for x,y in pts)+'Z'
    b=unary_union([shift(p,cen[o][0]) for p in polys(home[o])]).bounds if o in cen else g.bounds
    if o in cen:
        big=max(polys(home[o]),key=area).bounds; sz=max(big[2]-big[0],big[3]-big[1])*W/360
        if sz<11: x,y=pj(*cen[o]); tiny.append([o,round(x,1),round(y,1)])
    mp.append([o,d])
json.dump(dict(w=W,h=round((merc(84)-merc(-60))/360*W),c=mp,t=tiny),open('map.json','w'),separators=(',',':'))
print('map owners',len(mp),[o for o in own if o not in fame],'tiny',len(tiny))
json.dump({c:dict(all=sorted(allb[c])) for c in C},open('/tmp/b.json','w'))
import pickle; pickle.dump(dict(own=own,home=home,C=C,name=name,cont=cont,sub=sub,lang=lang,cur=cur,pop=pop,cap=cap,allb=allb,bor=bor,fame=fame,wc=wc,cen=cen),open('/tmp/s.pkl','wb'))
print('fewcities',[(c,cities[c]) for c in C if len(cities[c])<3])
