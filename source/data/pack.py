import json,re,shutil,os
G='/home/claude/geodata/'; W='/home/claude/app/web/'
c=json.load(open('countries.json')); m=json.load(open('map.json')); p=json.load(open('prompts.json'))
for x in p: x['a']=x['a'].split()
SKIP=open('skip.txt').read().split() if os.path.exists('skip.txt') else []
open(W+'data.js','w').write('FC_READY('+json.dumps(dict(c=c,m=m,p=p,skip=SKIP),ensure_ascii=False,separators=(',',':'))+');')
for x in c: shutil.copy(G+f"node_modules/flag-icons/flags/4x3/{x['f']}.svg",W+f"flags/{x['f']}.svg")
s=open(W+'app.js').read()
if '__GLOBE__' in s: s=s.replace('__GLOBE__',re.sub(r'(\d+)\.\d',r'\1',json.load(open(G+'out.json'))['globeLand']) if False else json.load(open(G+'out.json'))['globeLand'])
open(W+'app.js','w').write(s)
print(os.path.getsize(W+'data.js'),len(p),len(c))
