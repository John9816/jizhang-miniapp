#!/usr/bin/env python3
import io,json,math,urllib.request
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
RAW=Path.home()/'workspace/proactivity/wallpaper-fill/raw'
OUT=Path.home()/'workspace/proactivity/wallpaper-fill/out'; OUT.mkdir(exist_ok=True)
BASE='https://dl.751152.xyz/wallpaper'
DATE='2026-12-30'
items=[]
def save(im,name):
    p=OUT/name; im.save(p,quality=90) if name.endswith('.jpg') else im.save(p); return p
def add(id_,cat,type_,title,series,tags,im,featured=0,pair=None,ext='jpg'):
    name=f'{id_}.{ext}'; save(im,name)
    it={'id':id_,'cat':cat,'type':type_,'date':DATE,'title':title,'series':series,'tags':tags,
        'thumb':f'{BASE}/thumb/fill/{name}','full':f'{BASE}/fill/{name}','featured':featured,'_file':str(OUT/name)}
    if pair: it['pair_group']=pair
    items.append(it)
def panels(fname,n=3):
    im=Image.open(RAW/fname).convert('RGB'); w=im.width//n
    # trim 4px borders to remove white divider lines
    return [im.crop((i*w+4,0,(i+1)*w-4,im.height)) for i in range(n)]
def square(im):
    s=min(im.size); x=(im.width-s)//2; y=max(0,(im.height-s)//3)
    return im.crop((x,y,x+s,y+s)).resize((768,768),Image.LANCZOS)
def vert(im):
    return im.resize((768,1536),Image.LANCZOS) if im.height>im.width else im

groups=[
 ('avatar',3,'avatar','pet','头像','萌宠头像',['头像','萌宠','可爱'],
  ['红围巾橘猫头像','微笑柯基头像','雏菊兔兔头像','宋式山水头像','樱花头像','熊猫头像','秋日柴犬头像','睡梦三花头像','雪山日出头像'],True),
 ('emoji',3,'emoji','pet','表情','萌宠表情',['表情','萌宠','搞笑'],
  ['震惊橘猫表情','大笑柯基表情','困困橘猫表情','卖萌柯基表情','生气橘猫表情','开心兔兔表情','点赞熊猫表情','眨眼柴犬表情','心动橘猫表情'],True),
 ('chat',3,'chat-bg','scene','聊天背景','清新聊天背景',['聊天背景','清新','留白'],
  ['奶油橘猫聊天背景','鼠尾草绿聊天背景','粉色云朵聊天背景','水彩帆船聊天背景','梅枝宣纸聊天背景','雾山聊天背景','薰衣草星空聊天背景','薄荷柯基聊天背景','蜜桃落日聊天背景'],False),
 ('scenery',2,'wallpaper','scene','风景','风景壁纸',['风景','山水','治愈'],
  ['宋式雾山风景','雪山湖泊风景','海岸落日风景','竹林晨光风景','沙漠星空风景','瀑布彩虹风景'],False),
 ('cute',2,'wallpaper','cute','清新可爱','清新可爱壁纸',['清新可爱','萌宠','治愈'],
  ['花田柯基','毛线小橘猫','三叶草兔兔','雪地熊猫','蝴蝶柴犬','池塘鸭鸭'],False),
 ('car',2,'wallpaper','car','名车','名车壁纸',['名车','跑车','酷炫'],
  ['海岸红色跑车','霓虹银色轿跑','乡间绿色敞篷车','山路黑色越野车','隧道蓝色电车','沙漠橙色越野车'],False),
]
for prefix,count,type_,cat,catname,series,tags,titles,sq in groups:
    idx=0
    for f in range(1,count+1):
        for im in panels(f'{prefix}-{f}.png'):
            idx+=1
            add(f'fill-{prefix}-{idx:02d}',cat,type_,titles[idx-1],series,tags+ [titles[idx-1][:4]],
                square(im) if sq else vert(im), featured=10 if idx<=3 else 0)
# pairs
pair_titles=['雪地猫狗一对','樱花兔猫一对','竹林熊猫一对','枫叶柴猫一对','海边猫狗一对','宋式山水一对']
for i in range(1,7):
    ps=panels(f'pair-{i}.png',2)
    for j,im in enumerate(ps):
        add(f'fill-pair-{i:02d}{"ab"[j]}','pet' if i<6 else 'song','pair',
            f'{pair_titles[i-1]}·{"左" if j==0 else "右"}','天生一对',['天生一对','情侣','成对'],
            vert(im),featured=8,pair=f'pair-2026-{i:02d}')
# text posters local typography
phrases=['好运连连','平安喜乐','心想事成','万事顺意','岁岁平安','福气满满']
font_paths=['/usr/share/fonts/truetype/noto/NotoSerifCJK-Bold.ttc','/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']
fp=next((p for p in font_paths if Path(p).exists()),None)
idx=0
for f in range(1,3):
    for im in panels(f'textbg-{f}.png'):
        idx+=1; im=vert(im).copy(); d=ImageDraw.Draw(im)
        phrase=phrases[idx-1]
        font=ImageFont.truetype(fp,150) if fp else ImageFont.load_default()
        # vertical two columns of two chars
        cols=[phrase[:2],phrase[2:]]
        for ci,col in enumerate(cols):
            x=im.width//2+ (90 if ci==0 else -240)
            for ri,ch in enumerate(col):
                y=im.height//2-260+ri*190
                d.text((x+4,y+4),ch,font=font,fill=(0,0,0))
                d.text((x,y),ch,font=font,fill=(255,248,220))
        add(f'fill-text-{idx:02d}','text','wallpaper',f'文字控·{phrase}','文字控壁纸',['文字控','祝福','新年'],im,featured=6)
# pendants programmatic transparent frames 9
def pendant(kind):
    S=768; im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
    colors={'cat':(244,162,97),'bow':(244,143,177),'flower':(255,183,197),'star':(255,209,102),
            'frog':(129,199,132),'heart':(239,83,80),'crown':(255,193,7),'leaf':(78,138,90),'cloud':(144,202,249)}
    c=colors[kind]+(255,)
    d.ellipse([54,54,S-54,S-54],outline=c,width=26)
    if kind=='cat':
        d.polygon([(150,150),(210,40),(290,130)],fill=c); d.polygon([(618,150),(558,40),(478,130)],fill=c)
    elif kind=='bow':
        d.polygon([(384,90),(250,30),(250,150)],fill=c); d.polygon([(384,90),(518,30),(518,150)],fill=c); d.ellipse([354,60,414,120],fill=(255,255,255,255))
    elif kind=='flower':
        for a in range(0,360,30):
            x=384+300*math.cos(math.radians(a)); y=384+300*math.sin(math.radians(a))
            d.ellipse([x-34,y-34,x+34,y+34],fill=c); d.ellipse([x-12,y-12,x+12,y+12],fill=(255,235,59,255))
    elif kind=='star':
        for (x,y,r) in [(150,120,54),(620,140,44),(600,620,50),(140,610,40)]:
            pts=[]
            for k in range(10):
                ang=-math.pi/2+k*math.pi/5; rr=r if k%2==0 else r*0.45
                pts.append((x+rr*math.cos(ang),y+rr*math.sin(ang)))
            d.polygon(pts,fill=c)
    elif kind=='frog':
        d.ellipse([170,30,290,150],fill=c); d.ellipse([478,30,598,150],fill=c)
        d.ellipse([205,65,255,115],fill=(255,255,255,255)); d.ellipse([513,65,563,115],fill=(255,255,255,255))
    elif kind=='heart':
        for (x,y) in [(150,130),(618,130),(384,660)]:
            d.ellipse([x-45,y-35,x,y+20],fill=c); d.ellipse([x,y-35,x+45,y+20],fill=c); d.polygon([(x-42,y),(x+42,y),(x,y+70)],fill=c)
    elif kind=='crown':
        d.polygon([(284,130),(324,40),(384,110),(444,40),(484,130)],fill=c)
    elif kind=='leaf':
        for a in range(0,360,45):
            x=384+300*math.cos(math.radians(a)); y=384+300*math.sin(math.radians(a))
            d.ellipse([x-22,y-48,x+22,y+48],fill=c)
    elif kind=='cloud':
        for (x,y) in [(170,110),(600,110),(384,665)]:
            d.ellipse([x-70,y-35,x+10,y+35],fill=c); d.ellipse([x-20,y-55,x+70,y+35],fill=c)
    return im
pendant_names=[('cat','猫耳挂件'),('bow','蝴蝶结挂件'),('flower','花环挂件'),('star','星星挂件'),('frog','青蛙挂件'),
               ('heart','爱心挂件'),('crown','皇冠挂件'),('leaf','绿叶挂件'),('cloud','云朵挂件')]
for i,(kind,name) in enumerate(pendant_names,1):
    add(f'fill-pendant-{i:02d}','cute','pendant',name,'头像挂件',['头像挂件','头像','可爱'],pendant(kind),featured=5,ext='png')

Path('/tmp/fill-items.json').write_text(json.dumps(items,ensure_ascii=False,indent=1))
print('items',len(items))
from collections import Counter
print(Counter((i['type'],i['cat']) for i in items))
