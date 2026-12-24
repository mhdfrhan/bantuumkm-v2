"""Validate the design package locally. Does not contact any service."""
import json,re
from pathlib import Path
p=Path(__file__).resolve().parents[1]
def read(k):return json.loads((p/'data'/(k+'.json')).read_text())
def check(v,msg):
    if not v: raise ValueError(msg)
def index(items):
    d={v['id']:v for v in items}
    check(len(d)==len(items),'duplicate ID')
    return d
a=index(read('addons'))
g=index(read('templates'))
r=index(read('rules'))
t=index([s for group in g.values() for s in group['templates']])
check(set(a)==set(r),'missing SKU rules')
base={'online','customers','staff','reports','receipt','support','inventory','weight','table','kitchen','booking'}
def need(k,path=()):
    check(k not in path,'cyclic dependency '+k)
    d=a[k]['requires']
    if d in a:return need(d,path+(k,))
    check(d in base,'unknown prerequisite '+d)
    return d
for k,v in a.items():
    need(k)
    check(v['price_idr']>0 and r[k]['quantity']>0 and not r[k]['default_released'],k)
    check(v['name']+' · '+k in (p/'bisnis/01-addon.md').read_text(),k)
for k,group in g.items():
    doc=(p/'usaha'/(k+'.md')).read_text()
    for s in group['templates']:
        check(s['name']+' · '+s['id'] in doc,s['id'])
        for sku in s['suggested']:
            check(need(sku) in s['capabilities'],(s['id'],sku))
for e in read('examples'):
    check(e['base_idr']+sum(a[k]['price_idr']*v for k,v in e['items'].items())==e['expected_idr'],e)
for f in p.rglob('*.md'):
    txt=f.read_text()
    check(txt.count('~~~')%2==0,f)
    for part in re.findall(r'~~~json\n(.*?)\n~~~',txt,re.S):json.loads(part)
    for url in re.findall(r'\]\(([^)]+)\)',txt):
        if url.startswith(('http://','https://')):continue
        q=(f.parent/url.split('#')[0]).resolve()
        check(p in q.parents and q.is_file(),(f,url))
print('OK:',len(g),'categories,',len(t),'templates,',len(a),'addons,',len(read('examples')),'quotes. Internal links OK.')
