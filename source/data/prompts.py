import pickle,json,math,re,unicodedata,collections
from shapely.geometry import LineString
S=pickle.load(open('/tmp/s.pkl','rb')); g=globals()
for k,v in S.items(): g[k]=v
bor={c:[b for b in v if b in fame] for c,v in bor.items()}
out=[]; seen={}
K=0
def add(q,a,gems='',note=None,lo=4,hi=46):
    a=[x for x in dict.fromkeys(a) if x in fame]
    if not lo<=len(a)<=hi: return False
    G=[x for x in gems.split() if x in a]
    a.sort(key=lambda c:(c in G,-fame[c],-pop[c]))
    key=frozenset(a)
    if key in seen or any(o['q']==q for o in out): return False
    seen[key]=q; out.append(dict(k=K,q=q,a=' '.join(a),**({'n':note} if note else {}))); return True
W=lambda s:s.split()
strip=lambda s:''.join(c for c in unicodedata.normalize('NFD',s) if not unicodedata.combining(c))
nm={c:strip(name[c]) for c in C}; let={c:re.sub('[^a-z]','',nm[c].lower()) for c in C}
the=lambda c:('the ' if name[c].split()[0] in('United','Republic','Netherlands','Philippines','Bahamas','Maldives','Comoros','Seychelles','Solomon','Marshall','Czech','Dominican','Central') else '')+name[c]
# --- hand-written
FR='French Guiana, part of France, borders Brazil and Suriname.'
add('A country that borders France',allb['FRA'],'NLD BRA SUR',{'BRA':FR,'SUR':FR,'NLD':'They share the Caribbean island of Saint Martin.'})
add('A country that borders Spain',allb['ESP'],'GBR',{'GBR':'Gibraltar, a British territory, borders Spain.','MAR':'Spain has two cities on the African coast.'})
add('A country in the European Union',W('AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE'))
add('A country in NATO',W('ALB BEL BGR CAN HRV CZE DNK EST FIN FRA DEU GRC HUN ISL ITA LVA LTU LUX MNE NLD MKD NOR POL PRT ROU SVK SVN ESP SWE TUR GBR USA'))
add('A country that uses the euro',[c for c in C if cur[c]=='Euro'],'XKX AND')
add('A country with a king, queen, emir or other monarch',W('BHR BEL BTN BRN KHM DNK SWZ JPN JOR KWT LSO LIE LUX MYS MCO MAR NLD NOR OMN QAT SAU ESP SWE THA TON ARE GBR VAT AUS CAN NZL JAM BHS BLZ GRD ATG KNA LCA VCT PNG SLB TUV AND'),'TUV AND',{'AND':"Andorra's co-princes are a Spanish bishop and the president of France.",'VAT':'The pope is an elected monarch.','TUV':'King Charles III is its head of state.'})
add('A country where King Charles III is head of state',W('GBR AUS CAN NZL JAM BHS BLZ GRD ATG KNA LCA VCT PNG SLB TUV'))
add('A former Soviet republic',W('RUS UKR BLR MDA EST LVA LTU GEO ARM AZE KAZ UZB TKM KGZ TJK'))
add('A country that was part of Yugoslavia',W('SVN HRV BIH SRB MNE MKD XKX'))
add('A country on the Mediterranean Sea',W('ESP FRA MCO ITA SVN HRV BIH MNE ALB GRC TUR SYR LBN ISR PSE EGY LBY TUN DZA MAR MLT CYP GBR'),'BIH SVN GBR',{'GBR':'Gibraltar, a British territory, is on the Mediterranean.','BIH':'Bosnia has about 12 miles of Adriatic coast.'})
add('A country on the Black Sea',W('BGR ROU UKR RUS GEO TUR'))
add('A country on the Caspian Sea',W('RUS KAZ TKM IRN AZE'))
add('A country on the Baltic Sea',W('SWE FIN RUS EST LVA LTU POL DEU DNK'))
add('A country on the Red Sea or its gulfs',W('EGY SDN ERI DJI YEM SAU JOR ISR'),'',{'JOR':'Jordan has a short coast on the Gulf of Aqaba.'})
add('A country on the Persian Gulf',W('IRN IRQ KWT SAU BHR QAT ARE OMN'),'OMN',{'OMN':'Its Musandam exclave reaches the gulf.'})
add('A country with territory in the Caribbean',W('COL VEN MEX BLZ GTM HND NIC CRI PAN CUB JAM HTI DOM ATG BRB DMA GRD KNA LCA VCT TTO USA NLD FRA GBR BHS'),'FRA GBR NLD',{'NLD':'Aruba, Curaçao and others belong to the Dutch kingdom.','USA':'Puerto Rico is a US territory.'},hi=50)
add('A country the Danube flows through or along',W('DEU AUT SVK HUN HRV SRB ROU BGR MDA UKR'),'MDA')
add('A country in the Nile basin',W('EGY SDN SSD ETH UGA KEN TZA RWA BDI COD ERI'))
add('A country the Mekong flows through or along',W('CHN MMR LAO THA KHM VNM'))
add('A country the Rhine flows through or along',W('CHE LIE AUT DEU FRA NLD'))
add('A country with part of the Amazon rainforest',W('BRA PER COL VEN ECU BOL GUY SUR FRA'),'FRA',{'FRA':'French Guiana, part of France, is mostly rainforest.'})
add('A country in the Alps',W('FRA CHE ITA AUT DEU SVN LIE MCO'),'MCO')
add('A country in the Andes',W('VEN COL ECU PER BOL CHL ARG'))
add('A country in the Himalayas',W('NPL IND BTN CHN PAK'))
add('A country with part of the Sahara',W('DZA TCD EGY LBY MLI MRT MAR NER SDN TUN'))
add('A country that claims land in Antarctica',W('ARG AUS CHL FRA NZL NOR GBR'))
add('A country that has hosted the Olympics',W('GRC FRA USA GBR SWE BEL NLD DEU FIN AUS ITA JPN MEX CAN RUS KOR ESP CHN BRA CHE NOR AUT BIH'),'BIH',{'BIH':'Sarajevo hosted the 1984 Winter Games as part of Yugoslavia.'})
add("A country that has hosted men's World Cup matches",W('URY ITA FRA BRA CHE SWE CHL GBR MEX DEU ARG ESP USA JPN KOR ZAF RUS QAT CAN'))
LEFT=W('AUS NZL GBR IRL CYP MLT IND PAK BGD LKA NPL BTN MDV THA MYS SGP IDN BRN TLS JPN PNG FJI SLB TON WSM TUV KIR NRU KEN TZA UGA ZAF NAM BWA ZWE ZMB MWI MOZ LSO SWZ MUS SYC JAM BHS BRB TTO GRD LCA VCT DMA KNA ATG GUY SUR')
add('A country that drives on the left',LEFT,hi=70)
for k in('Asia','Africa','North America','Oceania','Europe'): add(f'A country in {k} that drives on the left',[c for c in LEFT if cont[c]==k])
add('A country with a crescent on its flag',W('DZA AZE BRN COM LBY MYS MDV MRT NPL PAK SGP TUN TUR TKM UZB MNG HRV'),'MNG HRV',{'HRV':"Look closely at the small shields on Croatia's flag."})
add('A country with a red and white flag, no other colors',W('AUT CAN DNK GEO IDN JPN LVA MCO POL SGP CHE TON TUN TUR BHR QAT PER'),'TON',{'QAT':'Its red is closer to maroon.'})
add('A country with the Union Jack on its flag',W('GBR AUS NZL FJI TUV'))
add('A country with a compass direction in its name',W('PRK KOR ZAF SSD MKD CAF TLS'),'CAF',{'CAF':'Central counts here.'},lo=4) if False else add('A country with north, south, east or west in its name',W('PRK KOR ZAF SSD MKD TLS'))
add('A country that shares an island with another country',W('GBR IRL HTI DOM IDN MYS BRN TLS PNG FRA NLD CYP ARG CHL FIN SWE CUB USA'),'FIN SWE FRA NLD USA CUB',{'FIN':'Finland and Sweden split the tiny island of Märket.','SWE':'Sweden and Finland split the tiny island of Märket.','FRA':'Saint Martin is split with the Netherlands.','NLD':'Saint Martin is split with France.','CUB':'The US base at Guantánamo Bay counts.','USA':'The base at Guantánamo Bay counts.','CYP':'Britain has base areas on the island.','ARG':'Tierra del Fuego is split with Chile.','CHL':'Tierra del Fuego is split with Argentina.'})
add('A country completely surrounded by one other country',W('LSO SMR VAT'),lo=3)
add('A country with only one land neighbor',[c for c in C if len(bor[c])==1 and c not in('MAR',)])
add('A country with eight or more land neighbors',[c for c in C if len([b for b in bor[c]])>=8])
isl=[c for c in C if not bor[c] and c!='AUS']+W('HTI DOM IRL GBR IDN TLS PNG BRN')
add('An island country',isl,hi=70)
for k in('Asia','Africa','North America','Europe'): add(f'An island country in {k}',[c for c in isl if cont[c]==k])
LL=[c for c in C if wc[c]['land']]
add('A landlocked country',LL,hi=60)
for k in('Asia','Africa','Europe'): add(f'A landlocked country in {k}',[c for c in LL if cont[c]==k])
# --- lines of latitude and longitude, measured from the map
def cross(line): return [c for c in C if own[c].intersects(line)]
add('A country the equator crosses on land',cross(LineString([(-180,0),(180,0)]))+['STP'],'STP',{'STP':'The line crosses its tiny Rolas island.'})
add('A country the Tropic of Cancer crosses',cross(LineString([(-180,23.436),(180,23.436)])))
add('A country the Tropic of Capricorn crosses',cross(LineString([(-180,-23.436),(180,-23.436)])),'FRA')
add('A country with land inside the Arctic Circle',cross(LineString([(-180,66.6),(180,66.6)]))+['ISL'],'ISL',{'ISL':'Only its island of Grímsey reaches the circle.'})
add('A country the prime meridian crosses',cross(LineString([(0,-60),(0,84)])))
def lat(c): 
    b=home[c].bounds; return b[1],b[3]
add('A country entirely south of the equator',[c for c in C if lat(c)[1]<0])
K=2
L_=0 # --- languages, currency
L=collections.defaultdict(list)
for c in C:
    for l in lang[c]: L[l].append(c)
AD={'English':'','German':'BEL','Dutch':'SUR','French':'VUT','Portuguese':'','Italian':'','Spanish':'GNQ','Arabic':''}
L['Russian']=['RUS','BLR','KAZ','KGZ']; L['Spanish'].remove('BLZ'); L['French']=[c for c in L['French'] if c not in('LBN','BFA','MLI','NER')]; L['German']='DEU AUT CHE LIE LUX BEL'.split(); L['Swahili'].append('RWA')
for l,a in L.items():
    if l in('English','French','Spanish','Arabic','Portuguese','German','Dutch','Russian','Swahili','Italian','Malay','Tamil'):
        add(f'A country where {l} is an official language',a,AD.get(l,''),lo=3,hi=70)
        if l in('English','French','Spanish','Arabic','Portuguese'):
            for k in('Africa','Asia','Oceania','North America','South America','Europe'): add(f'A country in {k} where {l} is an official language',[c for c in a if cont[c]==k])
U=collections.defaultdict(list)
for c in C:
    w=cur[c].split()[-1].lower(); w={'króna':'krone','krona':'krone','koruna':'krone','riyal':'rial'}.get(w,w); U[w].append(c)
for w,l in(('dollar','the dollar (any kind)'),('franc','a franc'),('dinar','a dinar'),('peso','a peso'),('pound','a pound'),('rupee','a rupee'),('shilling','a shilling'),('krone','a krone, krona or koruna'),('rial','a rial or riyal')): 
    a=U[w]+(['PAN'] if w=='dollar' else []); add(f'A country whose currency is {l}',a,hi=60)
K=2
CT=('Africa','Asia','Europe','North America','South America','Oceania')
add('A country with more than 100 million people',[c for c in C if pop[c]>1e8 or c in()])
add('A country with fewer than 100,000 people',[c for c in C if pop[c]<1e5])
for k,t in(('Africa',50e6),('Asia',60e6),('Europe',30e6)): add(f'A country in {k} with more than {int(t/1e6)} million people',[c for c in C if cont[c]==k and pop[c]>t])
for k,t in(('Africa',3e6),('Asia',4e6),('Europe',1.5e6),('North America',1e6)): add(f'A country in {k} with fewer than {t/1e6:g} million people'.replace('1 million people','a million people'),[c for c in C if cont[c]==k and pop[c]<t])
ar={c:wc[c]['area']*.386102 for c in C}
add('A country larger than Mexico',[c for c in C if ar[c]>ar['MEX']])
add('A country smaller than Rhode Island',[c for c in C if ar[c]<1214])
for k,x in(('Africa','EGY'),('Asia','THA'),('Europe','ITA'),('South America','PER')): add(f'A country in {k} larger than {the(x)}',[c for c in C if cont[c]==k and ar[c]>ar[x]])
for k,x in(('Africa','RWA'),('Asia','ISR'),('Europe','BEL'),('North America','JAM')): add(f'A country in {k} smaller than {the(x)}',[c for c in C if cont[c]==k and ar[c]<ar[x]])
K=3
for k in 'ABCDEFGHIJKLMNOPQRSTUVWYZ':
    add(f'A country that starts with {k}',[c for c in C if nm[c][0]==k])
    add(f'A country whose capital starts with {k}',[c for c in C if cap[c] and strip(cap[c])[0]==k])
    add(f'A country that ends with {k}',[c for c in C if let[c][-1]==k],hi=40)
    for q in CT:
        add(f'A country in {q} that starts with {k}',[c for c in C if nm[c][0]==k and cont[c]==q])
        if k in 'AENORSYIL': add(f'A country in {q} that ends with {k}',[c for c in C if let[c][-1]==k and cont[c]==q],hi=24)
    for q in CT: add(f'A country in {q} whose capital starts with {k}',[c for c in C if cap[c] and strip(cap[c])[0]==k and cont[c]==q])
    add(f'A country with a double {k} in its name',[c for c in C if k.lower()*2 in nm[c].lower()])
for n in range(4,13): add(f'A country with exactly {n} letters in its name',[c for c in C if ' ' not in nm[c] and len(let[c])==n])
for n in range(4,11):
    for q in CT: add(f'A country in {q} with exactly {n} letters in its name',[c for c in C if ' ' not in nm[c] and len(let[c])==n and cont[c]==q])
add('A country that starts and ends with the same letter',[c for c in C if let[c][0]==let[c][-1]])
add('A country with "land" in its name',[c for c in C if 'land' in let[c]])
add('A country that ends in "stan"',[c for c in C if let[c].endswith('stan')])
add('A country with a two-word name',[c for c in C if len(nm[c].split())==2 and '-' not in nm[c]])
add('A country with three or more words in its name',[c for c in C if len(nm[c].split())>=3])
add('A country with "and" as a word in its name',[c for c in C if ' and ' in nm[c]])
add('A country with "Guinea" or "Congo" in its name',W('GIN GNB GNQ PNG COD COG'))
add('A country with no letter A in its name',[c for c in C if 'a' not in let[c]])
add('A country with only one vowel in its name',[c for c in C if len(re.findall('[aeiou]',let[c]))==1])
add('A country whose capital starts with the same letter as the country',[c for c in C if cap[c] and strip(cap[c])[0]==nm[c][0]])
add('A country whose capital has its name in it',[c for c in C if cap[c] and (let[c] in re.sub('[^a-z]','',strip(cap[c]).lower()))])
add('A country whose capital ends with A',[c for c in C if cap[c] and strip(cap[c])[-1]=='a'],hi=60)
for x in 'QXZKVWFJ': add(f'A country with the letter {x} in its name',[c for c in C if x.lower() in let[c]],hi=34)
K=1
doneb={'FRA','ESP'}
for c in sorted((c for c in C if c not in doneb),key=lambda c:-fame[c]): add(f'A country that borders {the(c)}',bor[c],lo=4)
for a in C:
    for b in C:
        if a<b and fame[a]>=4 and fame[b]>=4 and a not in('FRA','ESP') and b not in('FRA','ESP'): add(f'A country that borders {the(a)} or {the(b)}, but isn’t either one',set(bor[a]+bor[b])-{a,b} if b in bor[a] else [],lo=5,hi=12)
for k in CT:
    for q in CT: 
        if k!=q: add(f'A country in {k} that borders a country in {q}',[c for c in C if cont[c]==k and any(cont[b]==q for b in bor[c])])
    add(f'A country in {k} with five or more neighbors',[c for c in C if cont[c]==k and len(bor[c])>=5])
K=0
sg=collections.defaultdict(list)
for c in C: sg[sub[c]].append(c)
SN={'Caribbean':'the Caribbean','Central America':'Central America','Western Africa':'West Africa','Eastern Africa':'East Africa','Southeast Asia':'Southeast Asia','South-Eastern Asia':'Southeast Asia','Central Asia':'Central Asia','Middle Africa':'Central Africa','Southern Africa':'southern Africa','Melanesia':'Melanesia','Micronesia':'Micronesia','Polynesia':'Polynesia'}
for k,l in SN.items():
    if k in sg: add(f'A country in {l}',sg[k])
add('A country in South America',sg['South America']); add('A country in Oceania',[c for c in C if cont[c]=='Oceania'])
print(len(out)); json.dump(out,open('prompts.json','w'),ensure_ascii=False,separators=(',',':'))
print(collections.Counter(o['k'] for o in out))
for o in out:
    if 'land neigh' in o['q'] or o['k']==2: print(o['q'],'|',o['a'])
