(() => {
  'use strict';
  const entry=(id,label,size,{area='both',preview=id,action='object'}={})=>({id,label,size,area,preview,action});
  const floor=(id,label,area='both')=>entry(id,label,null,{area,preview:'tile-'+id,action:'tile'});
  const water=(id,label)=>entry(id,label,null,{area:'outside',preview:'water-'+id,action:'tile'});
  const resident=(id,label,preview='player')=>entry('npc:'+id,label,[26,36],{area:'outside',preview});
  const categories=[
    ['floor','바닥',[floor('grass','잔디'),floor('dirt','흙길'),floor('stone','돌길'),floor('sand','모래'),floor('wood','나무 바닥'),floor('ceramic','실내 타일')]],
    ['buildings','건물',[
      entry('furniture-shop','원목 가구점',[160,108],{area:'outside',preview:'interior-furniture-shop'}),entry('house-scale-study','시제품 주택',[160,140],{area:'outside'}),entry('house-small','작은 주택',[96,96],{area:'outside'}),entry('house-standard','일반 주택',[128,96],{area:'outside'}),
      entry('house-large','큰 주택',[160,128],{area:'outside'}),entry('house-wood','목조 주택 · 작업장',[128,128],{area:'outside'}),
      entry('building:shop','실제 상점',null,{area:'outside',preview:'shop'}),entry('building:aquarium','실제 아쿠아리움',null,{area:'outside',preview:'aquarium'}),
      entry('shop','상점 외관 장식',[288,224],{area:'outside'}),entry('aquarium','아쿠아리움 외관 장식',[384,256],{area:'outside'}),
      entry('wall','벽',null,{area:'inside',preview:null}),entry('exit','출입구',null,{area:'inside',preview:null})
    ]],
    ['furniture','가구',[
      ['bed','침대'],['desk','책상'],['chair','의자'],['table','식탁'],['shelf','책장'],
      ['kitchen','주방'],['cabinet','수납장'],['rug','카펫'],['rod','낚싯대']
    ].map(([id,label])=>entry(id,label,[48,48],{area:'inside'}))],
    ['nature','자연',[
      entry('tree-scale-study','시제품 나무',[128,128],{area:'outside'}),entry('tree','꽃나무',[110,125],{area:'outside'}),entry('pine','침엽수',[84,120],{area:'outside'}),
      entry('rock','바위',[48,36]),entry('flower','꽃',[32,32],{area:'outside'}),entry('shrub','덤불',[48,32],{area:'outside'}),
      entry('grass-tuft','풀',[30,24],{area:'outside'}),entry('planter','화단',[48,32]),entry('plant','화분',[48,48])
    ]],
    ['terrain','지형 경계',[
      ...[['cliff','바위 절벽'],['lookout-cliff','시제품 전망대 절벽'],['stone-wall','돌담'],['forest-edge','울창한 숲 경계']]
        .map(([id,label])=>entry(id,label,null,{area:'outside',preview:'terrain-'+id,action:'tile'})),
      water('near','얕은 물'),water('mid','중간 수심'),water('far','깊은 물'),
      ...[['bridge-wood','나무다리'],['bridge-stone','돌다리'],['cliff-stairs','절벽 계단']]
        .map(([id,label])=>entry(id,label,null,{area:'outside',preview:'terrain-'+id}))
    ]],
    ['water','수역',[
      water('near','얕은 물'),water('mid','중간 수심'),water('far','깊은 물'),
      entry('aquatic-plant','물가 수초',[32,40],{area:'outside'})
    ]],
    ['facilities','시설',[
      entry('bus-stop','버스정류장',[96,80],{area:'outside'}),entry('bus','버스',[128,72],{area:'outside'}),
      entry('bench','벤치',[48,48]),entry('lamp','가로등',[32,48]),entry('fence','울타리',[48,48],{area:'outside'}),
      entry('signpost','표지판',[32,44],{area:'outside'})
    ]],
    ['residents','주민',[
      entry('spawn:player','마을 시작점',null,{area:'outside',preview:'player'}),
      ...[['bruno','브루노'],['rohan','로한'],['yotri','요트리'],['luka','루카']].map(([id,label])=>resident(id,label,'npc-'+id)),
      ...[1,2,3].map(i=>resident('resident'+i,'마을 주민 '+i)),
      entry('path','NPC 이동 경로',null,{area:'outside',preview:null,action:'path'})
    ]],
    ['tanks','수조',[
      entry('tank','대형 수조',[240,120],{area:'inside'}),entry('small-tank','소형 수조',[64,48],{area:'inside'}),
      entry('aquatic-plant','수초 장식',[32,40],{area:'inside'}),entry('driftwood','유목 장식',[48,32],{area:'inside'})
    ]]
  ];
  window.FishingAquariumPalette=categories;
})();
