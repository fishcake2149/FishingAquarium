"""Build the independent 8.1-B map from the preserved river map fixture."""
import json
from pathlib import Path

maps = Path(__file__).resolve().parents[1] / 'prototype/v3/maps'
world = json.loads((maps / 'river-village.json').read_text())
village = world['scenes']['village']
village['theme'] = 'renewed'
objects = {item['id']: item for item in village['objects']}
tiles, terrain = village['tiles'], village['terrain']

# Preserve south-facing threshold positions while reclaiming unused setbacks.
buildings = {
    'building:shop': (192, 152, 0),
    'building:aquarium': (288, 208, 0),
    'custom:rohan': (148, 136, 0),
    'custom:yotri': (144, 136, 0),
    'custom:luka': (160, 140, 0),
    'custom:workshop': (188, 152, 0),
    'custom:resident': (168, 140, 4),
    'custom:shore-cottage': (150, 134, 0),
}
for key, (w, h, dx) in buildings.items():
    item = objects[key]
    x = round(item['x'] + (item['w'] - w) / 2) + dx
    y = item['y'] + item['h'] - h
    margin = round(w * .08)
    # The eaves can occlude a character behind the wall.
    item.update(x=x, y=y, w=w, h=h, collision={
        'x': margin, 'y': round(h * .49), 'w': w - 2 * margin, 'h': round(h * .47)
    })
    if key == 'custom:luka':
        item['asset'] = 'house-scale-study'

for item in objects.values():
    if item.get('asset') != 'tree':
        continue
    # Retain the exact trunk footprint in world coordinates.
    c = item['collision']
    w = min(136, max(94, round(item['w'] * 1.24 / 2) * 2))
    h = min(144, max(96, round(item['h'] * 1.18 / 2) * 2))
    dx, dy = (item['w'] - w) // 2, item['h'] - h
    item.update(x=item['x'] + dx, y=item['y'] + dy, w=w, h=h, collisionMode='manual')
    c.update(x=c['x'] - dx, y=c['y'] - dy)

for x in range(43,58):
    for y in range(7,10):
        terrain[f'{x},{y}'] = 'lookout-cliff'
for x in (43,57):
    for y in range(4,7):
        terrain[f'{x},{y}'] = 'lookout-cliff'
objects['custom:lookout-stairs']['h'] = 96
objects['npc:yotri'].update(x=1552,y=336,path=[{'x':1616,'y':176},{'x':1552,'y':336}])

def paint(xs, ys, material):
    for x in xs:
        for y in ys:
            key = f'{x},{y}'
            if key not in terrain and tiles.get(key) not in ('near','mid','far'):
                tiles[key] = material

# The east bridge feeds directly onto the lower stair landing. The path
# skirts the building fronts instead of leading into their old setbacks.
paint(range(47,52), range(10,12), 'stone')
paint(range(46,49), range(12,15), 'dirt')
paint(range(49,52), range(5,7), 'stone')
paint(range(15,20), range(12,14), 'stone')
paint(range(38,46), range(18,20), 'stone')
paint(range(6,9), range(17,19), 'dirt')
paint(range(41,45), range(30,32), 'sand')

for pos in (1424,1728):
    village['objects'].append({'id':f'custom:lookout-rail-{pos}','asset':'fence',
        'x':pos,'y':104,'w':80,'h':28,'collision':{'x':4,'y':13,'w':72,'h':6}})

aquarium = world['scenes']['aquarium']
aquarium.update(width=768, height=512)
lobby = {'custom:waiting-bench': (80, 326), 'custom:lobby-plant': (601, 297), 'custom:lobby-rug': (277, 345)}
for fixture in aquarium['objects']:
    fixture['x'], fixture['y'] = lobby[fixture['id']]

(maps / 'river-renewed.json').write_text(json.dumps(world, ensure_ascii=False, indent=2) + '\n')
