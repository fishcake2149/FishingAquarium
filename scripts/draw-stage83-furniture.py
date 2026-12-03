"""Build original indexed-style furniture sprites on a two-pixel drawing grid."""
from pathlib import Path
from PIL import Image, ImageDraw

DEST = Path(__file__).resolve().parents[1] / 'prototype/v3/assets/pixel'
INK, DARK, WOOD, MID, LIGHT, GLOW = '#382d2d','#614032','#915a3b','#b4784d','#d39b61','#efbe80'
GLASS = ('#254d56','#387785','#58a5a9','#97d2c8','#d5eee1')
GREEN = ('#304d47','#47734d','#6a9252','#a1b666')

def sprite(name, size, paint):
    image = Image.new('RGBA', size)
    draw = ImageDraw.Draw(image)
    paint(draw, size)
    image.resize((size[0]*2,size[1]*2), Image.Resampling.NEAREST).save(DEST / f'interior-{name}.png')

def box(d, x, y, w, h, color):
    d.rectangle((x,y,x+w-1,y+h-1), fill=color)

def legs(d, x, y, w, h):
    for a in (x+2,x+w-6):
        box(d,a,y,4,h,INK); box(d,a+1,y,2,h-1,WOOD)

def top(d, x, y, w, h):
    d.polygon([(x+3,y),(x+w-4,y),(x+w-1,y+4),(x+w-1,y+h+3),
               (x,y+h+3),(x,y+4)], fill=INK)
    d.polygon([(x+4,y+1),(x+w-5,y+1),(x+w-2,y+4),(x+w-2,y+h-1),
               (x+1,y+h-1),(x+1,y+4)], fill=LIGHT)
    box(d,x+2,y+h, w-4,2,WOOD)
    d.line((x+4,y+2,x+w-5,y+2),fill=GLOW)
    d.line((x+3,y+h-3,x+w-4,y+h-3),fill=MID)

def bench(d,s):
    legs(d,2,15,28,8)
    box(d,3,5,3,13,INK); box(d,26,5,3,13,INK)
    top(d,2,3,28,7); top(d,2,12,28,7)

def chair(d,s):
    legs(d,1,14,14,9)
    box(d,2,4,12,11,INK); box(d,3,5,10,6,WOOD); box(d,4,5,8,2,LIGHT)
    box(d,4,10,8,2,MID); top(d,1,12,14,6)

def table(d,s):
    legs(d,3,19,26,11)
    top(d,1,6,30,16)
    for y in (11,16):
        d.line((4,y,27,y),fill=MID)
        d.line((4,y+1,26,y+1),fill=GLOW)

def shelf(d,s):
    box(d,2,3,28,28,INK); box(d,3,4,26,25,DARK); box(d,5,5,22,23,'#493631')
    for y in (7,16):
        for x,w,h,c in [(6,2,5,'#77968a'),(10,3,6,'#bd6f50'),(15,3,4,'#d6a362'),(20,5,5,'#7794a0')]:
            box(d,x,y+7-h,w,h,c); box(d,x,y+7-h,1,h,'#e5c399')
        box(d,4,y+7,24,2,MID)
    top(d,1,1,30,4)
    box(d,5,27,22,2,WOOD)

def plant(d,s):
    d.polygon([(3,15),(13,15),(12,21),(10,23),(6,23),(4,21)],fill=INK)
    box(d,4,16,8,2,'#d4906e'); box(d,6,18,5,4,'#a76150')
    d.line((8,15,8,6),fill=GREEN[0],width=2)
    for points,color in [
        ([(8,11),(4,5),(6,1),(9,3),(10,8)],GREEN[1]),
        ([(8,12),(10,6),(14,3),(15,7),(12,11)],GREEN[2]),
        ([(7,13),(3,12),(0,7),(5,7),(7,9)],GREEN[2]),
        ([(8,15),(10,12),(15,10),(14,14),(11,16)],GREEN[1])]:
        d.polygon(points,fill=color,outline=GREEN[0])
    d.point([(6,4),(12,6),(3,9),(11,13)],fill=GREEN[3])

def rug(d,s):
    w,h=s
    for x in range(3,w-2,3):
        d.line((x,0,x,2),fill=GLOW); d.line((x,h-3,x,h-1),fill=MID)
    d.rounded_rectangle((1,2,w-2,h-3),radius=3,fill='#964d4d',outline='#55383c')
    d.rounded_rectangle((3,4,w-4,h-5),radius=2,outline='#d99f70')
    box(d,6,7,w-12,h-14,'#ad6054')
    for x in (11,24,36):
        y=h//2
        d.polygon([(x,y-5),(x+5,y),(x,y+5),(x-5,y)],fill='#d3946b')
        d.polygon([(x,y-3),(x+3,y),(x,y+3),(x-3,y)],fill='#81494a')
        d.point([(x,y-1),(x-1,y),(x+1,y),(x,y+1)],fill='#f0c38e')

def lamp(d,s):
    d.polygon([(3,30),(5,27),(11,27),(13,30),(11,31),(4,31)],fill=INK)
    box(d,7,10,3,19,DARK); box(d,7,11,1,17,GLOW)
    d.polygon([(5,2),(10,2),(14,10),(13,12),(2,12),(1,10)],fill='#f4cb8e',outline=INK)
    d.polygon([(9,3),(11,5),(13,10),(10,10)],fill='#d4965a')
    d.line((3,9,12,9),fill=GLOW)

def tank(d,s):
    legs(d,1,18,30,6)
    box(d,0,4,32,16,INK); box(d,2,5,28,13,GLASS[1])
    box(d,3,6,26,6,GLASS[2]); box(d,3,6,26,1,GLASS[4])
    d.polygon([(3,16),(9,14),(15,16),(24,14),(28,16),(28,17),(3,17)],fill='#7baa95')
    d.line([(5,15),(6,11),(8,9)],fill='#567f62',width=2)
    d.line([(5,15),(3,12)],fill='#567f62')
    d.line([(25,15),(25,10),(27,8)],fill='#567f62')
    d.line((30,5,30,17),fill=GLASS[3]); box(d,2,18,28,2,WOOD)
    d.polygon([(3,2),(28,2),(31,4),(0,4)],fill=WOOD,outline=INK)

def bed(d,s):
    legs(d,1,18,22,12)
    box(d,2,2,20,22,INK); box(d,3,3,18,17,WOOD); box(d,4,4,16,2,LIGHT)
    box(d,4,8,16,18,'#f2d8af'); box(d,6,9,12,6,'#fff0cd'); box(d,6,14,12,1,'#d3ad91')
    box(d,4,16,16,10,'#699387'); box(d,4,16,16,2,'#9fb8a0'); box(d,4,24,16,2,'#457570')
    box(d,2,26,20,2,WOOD)

def desk(d,s):
    legs(d,2,12,28,11)
    top(d,1,3,30,10); box(d,19,17,9,5,WOOD); box(d,22,19,3,1,GLOW)
    box(d,7,7,10,4,'#916252'); box(d,7,6,9,3,'#f4d7a5'); box(d,11,6,1,3,'#a88060')

def kitchen(d,s):
    box(d,2,8,36,15,INK); box(d,3,13,34,8,WOOD)
    top(d,1,3,38,9)
    for x in (4,14,26):
        box(d,x,14,8,6,MID); box(d,x+3,15,2,1,GLOW)
    box(d,7,5,11,5,GLASS[0]); box(d,8,6,9,3,GLASS[2]); box(d,11,3,2,4,GLASS[3])
    box(d,25,5,10,6,'#695550')
    for x in (26,31):
        d.ellipse((x,6,x+3,9),fill='#3e3330',outline='#ad8a72')

def cabinet(d,s):
    legs(d,2,17,20,6)
    box(d,1,5,22,15,INK); box(d,2,6,20,12,WOOD)
    top(d,1,2,22,5)
    for x in (3,12):
        box(d,x,12,8,6,MID); box(d,x+3,13,2,1,GLOW)

def storefront(d,s):
    box(d,5,46,70,7,'#655753'); box(d,7,22,66,29,INK)
    box(d,9,24,62,25,'#e2b086')
    for x in (10,18,41,66): box(d,x,26,3,23,MID)
    d.polygon([(2,26),(14,5),(63,5),(78,24),(76,28),(3,28)],fill=INK)
    d.polygon([(4,25),(16,6),(62,6),(76,24),(75,26),(4,26)],fill='#9d674e')
    d.polygon([(7,22),(16,7),(61,7),(72,21)],fill='#ba805a')
    for y,x in ((10,14),(15,11),(20,8)):
        box(d,x,y,80-2*x,1,'#a87151')
    box(d,5,24,70,3,DARK); box(d,8,24,63,1,'#db9c6b')
    for x in (13,52):
        box(d,x,32,13,11,INK); box(d,x+1,33,11,8,GLASS[0]); box(d,x+2,34,8,6,GLASS[2])
        d.line((x+2,38,x+6,34),fill=GLASS[3]); box(d,x+6,33,1,8,DARK)
        box(d,x-1,42,15,2,WOOD)
    box(d,32,36,15,15,INK); box(d,34,38,11,12,WOOD); box(d,35,40,3,9,MID)
    box(d,42,44,2,1,GLOW); box(d,30,50,19,2,'#aaa093')
    box(d,29,29,21,6,INK); box(d,30,30,19,4,LIGHT)
    d.line((35,32,44,32),fill=DARK); d.point([(34,33),(45,33)],fill=DARK)

for name,size,paint in [
    ('bench',(32,24),bench),('chair',(16,24),chair),('table',(32,32),table),
    ('shelf',(32,32),shelf),('plant',(16,24),plant),('rug',(48,32),rug),
    ('lamp',(16,32),lamp),('small-tank',(32,24),tank),('bed',(24,32),bed),
    ('desk',(32,24),desk),('kitchen',(40,24),kitchen),('cabinet',(24,24),cabinet),
    ('furniture-shop',(80,54),storefront)
]:
    sprite(name,size,paint)
