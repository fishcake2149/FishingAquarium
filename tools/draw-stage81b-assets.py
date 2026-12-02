"""Generate the renewed village's original low-resolution PNG kit."""
from pathlib import Path
import random
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1] / 'prototype/v3/assets/pixel'
INK = '#323942'

def sprite(name, size, paint):
    image = Image.new('RGBA', size)
    paint(ImageDraw.Draw(image), *size)
    image.save(root / f'renewed-{name}.png')

def building(name, size, roof, highlight, accent, style):
    def paint(d, w, h):
        m, e = w//2, h-8
        r, p = d.rectangle, d.polygon
        p([(2,e),(w-3,e),(w-1,h-4),(w-7,h-2),(6,h-2)], '#24362e65')
        r((6,h//2,w-7,e), INK)
        r((9,h//2,w-10,e-4), '#dec193')
        r((9,e-8,w-10,e-3), '#a68974')
        r((9,h//2,w-10,h//2+8), '#b89877')
        edge=h//2+5
        if style=='hall':
            p([(1,edge),(1,edge-12),(11,17),(m-22,8),(m+22,8),(w-12,17),(w-2,edge-12),(w-2,edge)], INK)
            p([(4,edge-6),(4,edge-13),(13,19),(m-21,11),(m+21,11),(w-14,19),(w-5,edge-13),(w-5,edge-6)], roof)
            p([(13,19),(m-21,11),(m+21,11),(w-14,19),(w-31,22),(31,22)], highlight)
        else:
            ridge=9 if style=='large' else 13
            p([(2,edge),(2,edge-8),(14,ridge),(w-15,ridge),(w-3,edge-8),(w-3,edge)], INK)
            p([(5,edge-5),(5,edge-9),(16,ridge+3),(w-17,ridge+3),(w-6,edge-9),(w-6,edge-5)], roof)
            p([(12,edge-16),(16,ridge+3),(w-17,ridge+3),(w-12,edge-16),(m,edge-20)], highlight)
        r((4,edge-4,w-5,edge), '#554647')
        r((11,edge+1,w-12,edge+3), '#a57555')
        for x in (w//5,w-w//5):
            span=10 if style=='hall' else 6
            r((x-span,edge+7,x+span,e-9), '#674c42')
            r((x-span+2,edge+9,x+span-2,e-11), accent)
            r((x-span+3,edge+10,x-1,edge+12), '#c3ded0')
            r((x,edge+8,x,e-10), '#bd976e')
        p([(m-11,e-2),(m-11,edge+10),(m-7,edge+6),(m+7,edge+6),(m+11,edge+10),(m+11,e-2)], INK)
        r((m-8,edge+10,m+8,e-3), '#5c8076')
        r((m-5,edge+12,m+5,edge+15), '#b2cec1')
        r((m+5,e-9,m+6,e-8), '#efc77e')
        r((m-14,e-2,m+14,e), '#bcad95')
        if style=='shop':
            for i in range(6):
                color=('#e4c99e','#978052')[i%2]
                r((m-18+i*6,edge+3,m-13+i*6,edge+8),color)
        elif style=='hall':
            p([(m-13,edge-12),(m-5,edge-17),(m+6,edge-17),(m+13,edge-13),(m+20,edge-18),(m+20,edge-7),(m+13,edge-11),(m+6,edge-7),(m-5,edge-7)], '#e1d5a3')
            r((m-8,edge-13,m-7,edge-12), INK)
        elif style=='wood':
            r((10,e-17,m-14,e-16), '#a07a5f')
            r((m+14,e-17,w-11,e-16), '#a07a5f')
        elif style=='large':
            r((w-26,9,w-19,23), '#776c66')
            r((w-28,7,w-17,10), INK)
    sprite(name,size,paint)

building('house-small',(74,68),'#6c8980','#96afa0','#6f9b93','small')
building('house-standard',(80,70),'#a95e52','#d88a65','#729b92','small')
building('house-large',(94,78),'#626f87','#8894a6','#8babaa','large')
building('house-wood',(78,72),'#887557','#b7a373','#80a197','wood')
building('shop',(96,76),'#83774e','#b0a066','#628781','shop')
building('aquarium',(140,104),'#386c82','#689ca5','#518c9c','hall')

def pine(d,w,h):
    d.ellipse((8,48,40,55), '#273d3360')
    d.rectangle((21,30,26,53), '#705541')
    for y, half in ((2,12),(13,17),(25,22)):
        d.polygon([(24,y),(24+half,y+19),(29,y+21),(24-half,y+19)], '#30473e')
        d.polygon([(24,y+3),(22+half,y+17),(28,y+19),(26-half,y+17)], '#55795b')
        d.polygon([(24,y+3),(25,y+11),(26-half,y+17),(30-half,y+12)], '#7d9a70')
sprite('pine',(48,56),pine)

def rock(d,w,h):
    d.polygon([(1,h-5),(5,h//2),(10,3),(w-9,2),(w-3,8),(w-2,h-4),(w-9,h-2),(5,h-2)], '#465451')
    d.polygon([(4,h-6),(8,8),(12,4),(w-10,3),(w-5,8),(w-9,h-7)], '#89928a')
    d.polygon([(8,8),(12,4),(w-10,3),(w-14,8)], '#a8aa95')
sprite('rock',(26,20),rock)

def foliage(d,w,h):
    d.polygon([(1,h-3),(2,8),(6,7),(8,3),(14,3),(17,6),(22,5),(w-2,10),(w-2,h-4),(w-6,h-2)], '#385449')
    d.polygon([(4,h-6),(5,9),(10,5),(14,5),(17,8),(22,7),(w-5,11),(w-6,h-6)], '#689365')
    d.polygon([(6,11),(10,6),(14,6),(16,9),(13,11)], '#8aad73')
sprite('shrub',(28,19),foliage)

def garden(name):
    def paint(d,w,h):
        if name in ('plant','planter'):
            d.polygon([(2,h-9),(w-3,h-9),(w-6,h-2),(5,h-2)], '#8d6151')
            d.line((2,h-9,w-3,h-9), '#c58966',width=2)
        for i,x in enumerate((w//5,w//2,w*4//5)):
            y=5+((i+1)%2)*4
            d.polygon([(x-4,y+1),(x,y),(x+2,y+6),(x+4,y+3),(x+2,h-6),(x-1,h-6)],'#568060')
            if name in ('flower','planter'):
                d.rectangle((x-2,y-2,x+2,y+2), ['#d99b8e','#e6c581','#b194ad'][i])
                d.point((x,y),'#ead8a4')
    sprite(name,(24,20),paint)
for name in ('flower','planter','plant','grass-tuft','aquatic-plant'):
    garden(name)

def street(name):
    def paint(d,w,h):
        r=d.rectangle
        if name=='lamp':
            r((w//2-1,6,w//2+1,h-3),'#61514a')
            r((w//2-4,3,w//2+4,11), INK)
            r((w//2-3,5,w//2+3,9),'#e9c788')
            r((w//2-4,h-4,w//2+4,h-2),'#736760')
        elif name=='signpost':
            r((w//2-1,7,w//2+1,h-2),'#705841')
            d.polygon([(2,5),(w-7,5),(w-2,9),(w-7,13),(2,13)],'#725545')
            r((4,7,w-9,8),'#c6a075')
        else:
            for x in (3,w-7):
                r((x,h//2,x+3,h-2),'#655149')
            r((1,6,w-2,h//2+2),'#735546')
            r((2,7,w-3,9),'#c49668')
            if name=='bench':
                r((1,h//2+3,w-2,h-6),'#987256')
                r((2,h//2+3,w-3,h//2+4),'#c99f71')
    sprite(name,(34,21) if name in ('bench','fence') else (16,27),paint)
for name in ('bench','fence','lamp','signpost'):
    street(name)

def transit(name):
    def paint(d,w,h):
        r=d.rectangle
        if name=='bus':
            d.rounded_rectangle((2,4,w-3,h-6),radius=4,fill='#344d50')
            r((4,8,w-5,h-9),'#72978a')
            r((5,5,w-6,7),'#d6bd8b')
            for x in range(8,w-8,9):r((x,10,x+6,15),'#3d616a')
            for x in (12,w-14):r((x,h-9,x+6,h-3),INK)
        else:
            for x in (4,w-8):r((x,13,x+3,h-3),'#78614f')
            r((7,h-12,w-9,h-8),'#a97d59')
            d.polygon([(2,14),(7,5),(w-8,5),(w-3,14)],'#5f7c77')
            r((3,14,w-4,16),'#3f5854')
            r((w-12,19,w-5,25),'#e0c792')
    sprite(name,(60,31) if name=='bus' else (49,39),paint)
for name in ('bus','bus-stop'):
    transit(name)

def ground(name, base, shades):
    rng=random.Random(name)
    im=Image.new('RGB',(128,128),base)
    d=ImageDraw.Draw(im)
    for y in range(0,128,16):
        for x in range(0,128,16):
            if name=='stone':
                d.rectangle((x,y,x+15,y+15),shades[0])
                d.polygon([(x+1,y+3),(x+4,y+1),(x+13,y+1),(x+15,y+4),(x+14,y+13),(x+11,y+15),(x+2,y+14)],rng.choice(shades[1:]))
            elif rng.randrange(3)!=0:
                u,v=x+rng.randrange(1,8),y+rng.randrange(1,9)
                d.polygon([(u,v+2),(u+2,v),(u+6,v),(u+7,v+2),(u+5,v+4),(u+1,v+4)],rng.choice(shades))
    im.resize((256,256),Image.Resampling.NEAREST).save(root / f'tile-renewed-{name}.png')
ground('grass','#789d67',['#83a56d','#729562','#88a670','#6f945f'])
ground('dirt','#bf956d',['#c79e76','#b68b66','#c39a73'])
ground('stone','#8d8d82',['#787b75','#a5a694','#9a9e90','#afb19d'])
ground('sand','#dabb89',['#e2c493','#d4b483','#d9b582'])

def boundary(name):
    def paint(d,w,h):
        if name=='stone-wall':
            d.rectangle((0,0,w-1,h-1),'#6e766a')
            d.polygon([(0,4),(4,2),(12,2),(14,4),(14,8),(0,8)],'#abb19b')
            d.polygon([(1,10),(6,9),(15,10),(15,14),(12,15),(2,14)],'#919a88')
            d.line((0,15,w-1,15),'#4e5a50')
        else:
            d.rectangle((0,0,w-1,h-1),'#405d48')
            d.polygon([(0,5),(4,3),(7,0),(12,2),(15,5),(15,11),(10,13),(6,11),(2,13),(0,11)],'#64875a')
            d.polygon([(2,6),(5,3),(10,2),(12,5),(8,8),(4,8)],'#81a16b')
    sprite('terrain-'+name,(16,16),paint)

def bridge(name):
    def paint(d,w,h):
        wood=name=='bridge-wood'
        main, shade, lip=('#b69569','#847050','#d3ac79') if wood else ('#a3a394','#737c74','#c0c0a9')
        d.rectangle((0,0,w-1,h-1),shade)
        for x in range(0,w,4):
            d.rectangle((x,3,x+2,12),main)
            d.line((x,4,x,12),lip)
        for y in (1,13):
            d.rectangle((0,y,w-1,y+1),lip)
    sprite('terrain-'+name,(16,16),paint)
for name in ('stone-wall','forest-edge'):
    boundary(name)
for name in ('bridge-wood','bridge-stone'):
    bridge(name)
