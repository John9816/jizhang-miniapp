import urllib.request,urllib.error,json,pathlib,base64,time
key=(pathlib.Path.home()/'.config/mengmaai/key').read_text().strip()
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36'
outdir=pathlib.Path.home()/'workspace/proactivity/wallpaper-fill/raw'; outdir.mkdir(parents=True,exist_ok=True)
TRI="three equal vertical panels side by side separated by thin white lines, each panel a complete standalone image, no text, no letters, no watermark, no logo, photorealistic, detailed texture. "
jobs=[]
av=["orange tabby cat face close-up with red scarf on snow, corgi face smiling on green grass, white rabbit with daisy wreath","song dynasty ink landscape mountain lake, cherry blossom branch against blue sky, cute panda eating bamboo","shiba inu with autumn leaves, calico cat sleeping curled, snow mountain sunrise"]
for i,s in enumerate(av,1): jobs.append((f"avatar-{i}.png",TRI+"Cute profile avatar portraits centered in each panel: "+s))
em=["orange cat with shocked surprised expression, corgi laughing with tongue out, cat sleepy yawning","corgi begging with puppy eyes, orange cat angry pouting, rabbit happy jumping","panda thumbs up pose, shiba winking, cat with heart eyes lovestruck"]
for i,s in enumerate(em,1): jobs.append((f"emoji-{i}.png",TRI+"Cute pet emoji sticker style, plain soft pastel background each panel, big expressive face centered: "+s))
ch=["pale cream background tiny orange cat sleeping in bottom corner lots of empty space, light sage green gradient with small leaves at edges empty center, soft pink sky with small clouds empty center","pale blue watercolor wash small sailboat bottom empty space, warm ivory paper texture tiny red plum branch corner, light gray misty mountains bottom third empty top","soft lavender gradient tiny stars empty center, pale mint background small corgi bottom corner, light peach sunset gradient empty center"]
for i,s in enumerate(ch,1): jobs.append((f"chat-{i}.png",TRI+"Minimal chat background wallpaper, very light pale colors, mostly empty negative space for chat text readability: "+s))
pairs=["left panel orange cat sitting looking right, right panel corgi sitting looking left, same snowy park background continuous scene, they face each other","left panel white rabbit under cherry tree looking right, right panel orange cat under cherry tree looking left, matching pink petals","left panel panda holding bamboo looking right, right panel red panda holding bamboo looking left, same bamboo forest","left panel shiba in autumn maple park looking right, right panel calico cat in same park looking left, falling leaves","left panel corgi on beach at sunset looking right, right panel orange cat on same beach looking left, matching sea and sky","left panel song dynasty pine mountain scene, right panel matching moon lake scene, same ink painting style complementary"]
for i,s in enumerate(pairs,1): jobs.append((f"pair-{i}.png","Two equal vertical panels side by side separated by thin white line, a matching pair of phone wallpapers, no text no watermark photorealistic: "+s))
sc=["misty song dynasty mountains river, alpine lake snow peaks reflection, coastal cliff sunset","bamboo forest morning light, desert dunes starry night, waterfall rainbow gorge"]
for i,s in enumerate(sc,1): jobs.append((f"scenery-{i}.png",TRI+"Breathtaking landscape wallpaper vertical composition each panel: "+s))
cu=["tiny corgi puppy in flower field, orange kitten playing yarn ball, baby rabbit in clover","panda cub rolling in snow, shiba puppy with butterfly, ducklings following mother in pond"]
for i,s in enumerate(cu,1): jobs.append((f"cute-{i}.png",TRI+"Fresh cute healing wallpaper each panel: "+s))
car=["red sports coupe on coastal road no badges, silver grand tourer in neon city night no logo, classic green roadster countryside","black luxury SUV mountain road, blue electric sports sedan futuristic tunnel, orange offroad vehicle desert"]
for i,s in enumerate(car,1): jobs.append((f"car-{i}.png",TRI+"Stylish car wallpaper, generic unbranded cars absolutely no logos no badges no license plates: "+s))
tx=["dark navy textured background with subtle gold plum blossom corner empty center, deep red festive background gold cloud pattern edges empty center, sage green paper texture leaves corner empty center","cream ivory background blank space, black ink wash gradient empty center, warm amber sunset blurred empty center"]
for i,s in enumerate(tx,1): jobs.append((f"textbg-{i}.png",TRI+"Elegant blank background for typography poster, empty center: "+s))
for name,prompt in jobs:
 out=outdir/name
 if out.exists() and out.stat().st_size>10000: print(name,'exists',flush=True); continue
 payload=json.dumps({"model":"gpt-image-2.6-sunburst","prompt":prompt,"size":"1536x1024","n":1}).encode()
 for a in range(3):
  try:
   req=urllib.request.Request('https://mengmaai.pro/v1/images/generations',data=payload,headers={'Authorization':f'Bearer {key}','Content-Type':'application/json','User-Agent':UA})
   d=json.load(urllib.request.urlopen(req,timeout=400)); item=d['data'][0]
   if item.get('b64_json'): out.write_bytes(base64.b64decode(item['b64_json']))
   else:
    url=item['url']; url='https://mengmaai.pro'+url if url.startswith('/') else url
    out.write_bytes(urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':UA}),timeout=120).read())
   print(name,'ok',out.stat().st_size,flush=True); break
  except urllib.error.HTTPError as e:
   body=e.read()[:200].decode(errors='ignore'); print(name,'HTTP',e.code,body,flush=True)
   if e.code==428: raise SystemExit('VERIFY_REQUIRED')
   time.sleep(8)
  except Exception as e: print(name,'fail',e,flush=True); time.sleep(8)
print('ALL_DONE')
