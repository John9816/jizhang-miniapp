#!/usr/bin/env python3
import io,json,urllib.request
from pathlib import Path
from PIL import Image
items=json.loads(Path('/tmp/fill-items.json').read_text())
token=(Path.home()/'.config/cloudflare/token').read_text().strip()
def api(method,path,data=None,ctype=None):
    req=urllib.request.Request('https://api.cloudflare.com/client/v4'+path,data=data,method=method,
        headers={'Authorization':'Bearer '+token,**({'Content-Type':ctype} if ctype else {})})
    with urllib.request.urlopen(req,timeout=120) as r: return json.load(r)
acct=api('GET','/accounts')['result'][0]['id']
def put(key,data,ctype):
    d=api('PUT',f'/accounts/{acct}/r2/buckets/duckmusic-apk/objects/{key}',data,ctype)
    if not d.get('success'): raise SystemExit(f'upload fail {key} {d.get("errors")}')
for n,it in enumerate(items,1):
    f=Path(it['_file']); name=f.name
    ctype='image/png' if name.endswith('.png') else 'image/jpeg'
    put(f'wallpaper/fill/{name}',f.read_bytes(),ctype)
    im=Image.open(f)
    if im.width>540: im=im.resize((540,round(im.height*540/im.width)),Image.LANCZOS)
    buf=io.BytesIO()
    if name.endswith('.png'): im.save(buf,'PNG')
    else: im.convert('RGB').save(buf,'JPEG',quality=80)
    put(f'wallpaper/thumb/fill/{name}',buf.getvalue(),ctype)
    if n%12==0 or n==len(items): print(n,'/',len(items),flush=True)
# import D1
key=(Path.home()/'.config/wallpaper-api/admin-key').read_text().strip()
payload={'items':[{k:v for k,v in it.items() if not k.startswith('_')} for it in items]}
req=urllib.request.Request('https://dl.751152.xyz/wallpaper-api/admin/import',
    data=json.dumps(payload,ensure_ascii=False).encode(),method='POST',
    headers={'Content-Type':'application/json','x-admin-key':key})
with urllib.request.urlopen(req,timeout=120) as r: print('import',r.read().decode()[:500])
