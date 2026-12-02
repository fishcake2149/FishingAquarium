(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const map=window.FishingAquariumMap;
  const params=new URLSearchParams(location.search);
  const developerEditor=params.get('developer')==='1'&&
    (!matchMedia('(any-pointer: coarse)').matches||matchMedia('(any-pointer: fine)').matches);
  const editorKey=map.storageKey+(developerEditor?':developer82':'');
  const footprints=window.FishingAquariumCollision;
  const water=window.FishingAquariumWater;
  const traversal=window.FishingAquariumTraversal;
  const terrainArt=window.FishingAquariumTerrainArt;
  const labels={tree:'꽃나무',pine:'침엽수',rock:'바위',shop:'상점',aquarium:'아쿠아리움',tank:'대형 수조','small-tank':'소형 수조',flower:'꽃',bench:'벤치',plant:'화분',grass:'잔디',dirt:'흙길',stone:'돌길',water:'물',wall:'벽',floor:'바닥',exit:'출입구'};
  const colors={grass:'#77a267',dirt:'#b88d6c',stone:'#92938a',water:'#559eac',wall:'#865e44',floor:'#e3ba9d',exit:'#6a4830'};
  const frames={tree:[110,125],pine:[84,120],rock:[48,36],shop:[288,224],aquarium:[384,256],tank:[240,120],'small-tank':[64,48]};
  const categories=window.FishingAquariumPalette;
  const entries=categories.flatMap(([, ,items])=>items);
  for(const item of entries){
    labels[item.id]??=item.label;
    if(item.size)frames[item.id]=item.size;
  }
  let category='buildings';
  const artUrl=id=>'../prototype/v3/assets/pixel/'+id+'.png';
  const isOutside=()=>scene==='village'&&!houseId;
  const visible=item=>item.area==='both'||item.area===(isOutside()?'outside':'inside');
  const tileAllowed=kind=>isOutside()||(!['near','mid','far'].includes(kind)&&!traversal.boundary(kind));
  function resetTileOptions(){
    for(const option of $('tileKind').options)option.disabled=!tileAllowed(option.value);
    if(!tileAllowed($('tileKind').value))$('tileKind').value='ceramic';
  }
  function renderPalette(){
    const query=$('assetSearch').value.trim().toLowerCase();
    for(const tab of $('assetTabs').children){
      const active=tab.dataset.category===category;
      tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
    }
    const activeCategory=categories.find(([id])=>id===category);
    $('terrainControls').hidden=!(isOutside()&&(category==='terrain'||traversal.passage(asset)||traversal.boundary($('tileKind').value)));
    const kind=asset||$('tileKind').value;
    $('terrainInfo').textContent=traversal.passage(kind)
      ? '선택: '+labels[kind]+' · 해당 지형을 클릭하면 통로 길이를 자동으로 맞춥니다.'
      : '선택: '+(labels[kind]||kind)+(traversal.boundary(kind)||['near','mid','far'].includes(kind)?' · 통행 차단.':' · 바닥 통행 가능.')
        +' 디버그 색상은 녹색이 통행, 붉은색이 차단입니다.';
    $('palette').setAttribute('aria-labelledby','category-'+category);
    const items=(query?entries:activeCategory[2]).filter(item=>visible(item)&&(!query||(item.label+' '+item.id).toLowerCase().includes(query)));
    $('palette').replaceChildren(...items.map(item=>{
      const btn=button('',()=>{
        if(item.action==='tile'){
          const method=$('tileTool').value;tool('select');$('tileKind').value=item.id;
          $('tileTool').value=method==='rect'?'rect':'brush';
          say(item.label+' · 맵을 드래그해 칠하세요.');
        }else if(item.action==='path'){
          tool('path');say('주민을 선택한 뒤 이동 경유점을 클릭하세요.');
        }else{
          tool('place');$('tileTool').value='';asset=item.id;
          if(traversal.passage(asset))$('passageDirection').value=asset==='cliff-stairs'?'vertical':'horizontal';
          say(item.label+' · 맵에서 설치할 위치를 클릭하세요.');
        }
        renderPalette();
      });
      const chosen=item.action==='tile'?!!$('tileTool').value&&$('tileTool').value!=='erase'&&$('tileKind').value===item.id:
        item.action==='path'?mode==='path':asset===item.id;
      btn.setAttribute('aria-pressed',String(chosen));btn.className='asset-card';btn.dataset.asset=item.id;
      const preview=document.createElement('span');preview.className='asset-preview';
      if(item.preview){
        const img=document.createElement('img');img.src=artUrl(item.preview);img.alt='';img.draggable=false;
        if(item.preview==='player'||item.preview.startsWith('npc-'))preview.classList.add('sprite-thumb');
        preview.append(img);
      }else{
        preview.classList.add('swatch');preview.style.background=map.tileColors[item.id]||colors[item.id]||'';
        if(item.action==='path')preview.textContent='↗';
      }
      const title=document.createElement('span');title.textContent=item.label;
      btn.append(preview,title);return btn;
    }));
    if(!items.length){const message=document.createElement('p');message.textContent=query?'검색 결과가 없습니다.':'이 장면에서 사용할 자산이 없습니다.';$('palette').append(message);}
  }
  const images=new Map();
  const canvas=$('canvas'),ctx=canvas.getContext('2d');
  let baseline,draft,scene='village',houseId=null,undo=[],redo=[],selected=new Set(),mode='select',asset=null,drag=null;
  let view={x:16,y:16,scale:1};
  const clone=structuredClone;
  const say=value=>{$('status').textContent=value;};
  const current=()=> (houseId&&draft.scenes.village.objects.find(o=>o.id===houseId)?.room)||draft.scenes[scene];
  const byId=id=>current().objects.find(o=>o.id===id);
  function objects(){
    const edits=new Map(current().objects.map(o=>[o.id,o]));
    return (houseId||current().blank?current().objects:[...baseline.scenes[scene].objects.map(o=>edits.get(o.id)||o),...current().objects.filter(o=>o.id.startsWith('custom:'))]).filter(o=>!o.removed);
  }
  const active=()=>objects().filter(o=>selected.has(o.id));
  const critical=id=>/^(spawn:|npc:|fixture:(tank|exit|desk|wall-))/.test(id);
  const collision=o=>o.collision&&{...o.collision,x:o.x+o.collision.x,y:o.y+o.collision.y};
  const contains=(o,p)=>p.x>=o.x&&p.x<=o.x+o.w&&p.y>=o.y&&p.y<=o.y+o.h;
  const put=o=>{const index=current().objects.findIndex(v=>v.id===o.id);if(index<0)current().objects.push(o);else current().objects[index]=o;};
  const freshId=()=> 'custom:'+crypto.randomUUID();
  function commit(previous){
    try{draft=map.validate(draft);}
    catch(error){draft=previous;refresh();say(error.message);return;}
    if(JSON.stringify(previous)!==JSON.stringify(draft)){undo.push(previous);if(undo.length>60)undo.shift();redo=[];}
    refresh();
  }
  function change(fn){const previous=clone(draft);fn();commit(previous);}
  function history(from,to){if(!from.length)return;to.push(draft);draft=from.pop();refresh();}
  function button(text,fn){const el=document.createElement('button');el.textContent=text;el.onclick=fn;return el;}
  const name=o=>labels[o.asset]||labels[o.id]||({'spawn:player':'플레이어 시작점','fixture:desk':'관리자 책상'}[o.id])||o.id;
  function field(label,value,fn,min){
    const el=document.createElement('label');el.append(label);
    const input=document.createElement('input');input.type='number';input.step='any';input.value=value;if(min!=null)input.min=min;
    input.onchange=()=>{if(input.value===''){input.value=value;return;}fn(input.valueAsNumber);};
    el.append(input);return el;
  }
  function refresh(){
    if(!draft)return;
    if(!draft.scenes.shop&&baseline.scenes.shop){
      const s=baseline.scenes.shop;draft.scenes.shop={width:s.width,height:s.height,objects:[]};
    }
    if(houseId&&!draft.scenes.village.objects.some(o=>o.id===houseId&&o.room&&!o.removed))houseId=null;
    resetTileOptions();renderPalette();
    const list=objects(), selection=active(), o=selection[0];
    const search=$('search').value.toLowerCase();
    $('objects').replaceChildren(...list.filter(o=>(name(o)+' '+o.id).toLowerCase().includes(search)).map(o=>{
      const node=button(name(o)+' · '+o.id,e=>{choose(o.id,e.shiftKey);if(!e.shiftKey)center(o);});
      node.dataset.object=o.id;if(selected.has(o.id))node.className='primary';return node;
    }));
    $('mapWidth').value=current().width;$('mapHeight').value=current().height;
    $('cols').value=current().width/32;$('rows').value=current().height/32;
    const panel=$('properties');panel.replaceChildren();
    if(o){
      const title=document.createElement('p');title.textContent=selection.length>1?selection.length+'개 선택':o.id;panel.append(title);
      const fields=document.createElement('div');fields.className='fields';panel.append(fields);
      for(const [key,label] of [['x','X'],['y','Y'],['w','너비'],['h','높이'],['depth','렌더 기준점 Y 오프셋']]){
        const sizeField=key==='w'||key==='h';
        fields.append(field(label,o[key],value=>change(()=>put(sizeField
          ?traversal.resize(o,key==='w'?value:o.w,key==='h'?value:o.h):{...o,[key]:value})),sizeField?1:undefined));
      }
      if(traversal.passage(o.asset)){
        const text=document.createElement('p');
        text.textContent=(o.direction==='vertical'?'세로':'가로')+' 통로 · '+(compileGrid(list).errors.get(o.id)||'양쪽 진입 지점 연결');
        panel.append(text);
      }else{
        const enable=document.createElement('label'), check=document.createElement('input');
        check.type='checkbox';check.checked=!!o.collision;
        check.onchange=()=>change(()=>put({...o,collision:check.checked?footprints.footprint(o.asset,o.w,o.h,o.rotation)||{x:0,y:0,w:o.w,h:o.h}:null}));
        enable.append(check,' 충돌 사용');panel.append(enable);
        if(o.collision){
          const modeLabel=document.createElement('label'), sync=document.createElement('select');
          sync.setAttribute('aria-label','충돌 크기 모드');
          sync.add(new Option('자동 동기화','auto'));sync.add(new Option('수동','manual'));
          sync.value=traversal.collisionMode(o);
          sync.onchange=()=>change(()=>put({...o,collisionMode:sync.value}));
          modeLabel.append('충돌 크기 모드 ',sync);panel.append(modeLabel);
        }
        if(o.collision) for(const [key,label] of [['x','충돌 X'],['y','충돌 Y'],['w','충돌 너비'],['h','충돌 높이']]){
          fields.append(field(label,o.collision[key],value=>change(()=>put({...o,collisionMode:'manual',collision:{...o.collision,[key]:value}})),key==='w'||key==='h'?1:undefined));
        }
      }
      if(o.asset==='fence')panel.append(button('울타리 방향 전환',()=>change(()=>put(footprints.rotateFence(o)))));
      if(o.id.startsWith('npc:')){
        panel.append(button('마지막 경유점 삭제',()=>change(()=>put({...o,path:o.path.slice(0,-1)}))));
        for(const [index,p] of o.path.entries()){
          const point=document.createElement('div');point.className='fields';
          for(const axis of ['x','y'])point.append(field((index+1)+' '+axis.toUpperCase(),p[axis],value=>change(()=>put({...o,path:o.path.map((v,i)=>i===index?{...v,[axis]:value}:v)})),0));
          panel.append(point);
        }
      }
    }
    $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
    $('room').disabled=!!houseId||!o?.room;$('outside').hidden=!houseId;
    $('duplicate').disabled=!selection.some(o=>o.asset);$('delete').disabled=!selection.some(o=>!critical(o.id));
    $('warnings').replaceChildren(...warnings(list).map(value=>{const li=document.createElement('li');li.textContent=value;return li;}));
    draw();
  }
  function originalPond(list){
    if(!isOutside()||current().blank||current().hidePond)return null;
    const p=list.find(o=>o.id==='fixture:pond');
    return p?{cx:p.x+p.w/2,cy:p.y+p.h/2,rx:p.w/2,ry:p.h/2}:null;
  }
  function traversalFallback(list){
    const pond=originalPond(list);
    return (tx,ty)=>{
      const x=tx*32+16,y=ty*32+16;
      if(!current().blank&&!baseline.terrain.landAt(x,y))return 'outside';
      return pond?map.pondDepth(pond,x,y):null;
    };
  }
  function compileGrid(list){
    const pond=originalPond(list),tiles=current().tiles;
    return traversal.compile(current(),list,{
      fallback:traversalFallback(list),
      waterAt:(x,y)=>{
        const tile=tiles?.[Math.floor(x/32)+','+Math.floor(y/32)];
        return tile?['near','mid','far'].includes(tile):!!pond&&map.pondDistance(pond,x,y)<1.018;
      },
      occupied:(x,y)=>list.some(o=>traversal.obstacleIntersects(o,x,y))
    });
  }
  function warnings(list){
    const notes=[], blockers=list.map(collision).filter(Boolean);
    const grid=isOutside()?compileGrid(list):null;
    if(grid)for(const [id,message] of grid.errors)notes.push(name(list.find(o=>o.id===id))+' · '+message);
    if(current().blank)for(const id of map.required)if(!list.some(o=>o.id===id))notes.push('필수 배치 누락 · '+id);
    for(const o of list){
      if(o.x+o.w>current().width||o.y+o.h>current().height)notes.push(name(o)+' · 맵 경계 밖');
      if(o.id==='spawn:player'&&(blockers.some(c=>contains(c,o))||grid?.blocked(Math.floor(o.x/32),Math.floor(o.y/32))))notes.push('플레이어 시작점이 충돌 영역에 있습니다.');
      if(o.asset==='exit'||o.id==='building:aquarium'||o.id==='building:shop'||o.id==='fixture:tank'){
        const anchors=[.2,.5,.8].map(t=>({x:o.x+o.w*t,y:o.y+o.h+18}));
        if(anchors.every(p=>p.y>current().height||grid?.blocked(Math.floor(p.x/32),Math.floor(p.y/32))||blockers.some(c=>contains(c,p))))notes.push(name(o)+' · 앞쪽 접근 공간을 확인하세요.');
      }
    }
    if(current().blank){
      const spawn=list.find(o=>o.id==='spawn:player');
      if(spawn){
        const cols=Math.floor(current().width/32),rows=Math.floor(current().height/32);
        const startX=Math.floor(spawn.x/32),startY=Math.floor(spawn.y/32);
        const walkable=(x,y)=>x>=0&&y>=0&&x<cols&&y<rows&&
          !grid?.blocked(x,y);
        const reached=new Set(),queue=[];
        const visit=(x,y,fromX=x,fromY=y)=>{const key=x+','+y;if(!reached.has(key)&&walkable(x,y)&&(!grid||grid.canStep(fromX,fromY,x,y))){reached.add(key);queue.push([x,y]);}};
        visit(startX,startY);
        for(let i=0;i<queue.length;i++){
          const [x,y]=queue[i];visit(x-1,y,x,y);visit(x+1,y,x,y);visit(x,y-1,x,y);visit(x,y+1,x,y);
        }
        for(const o of list.filter(o=>o.id==='building:aquarium'||o.id==='building:shop'||o.room)){
          const x=Math.floor((o.x+o.w/2)/32),y=Math.floor((o.y+o.h+16)/32);
          if(!reached.has(x+','+y))notes.push(name(o)+' · 시작점에서 출입구까지 통로를 확인하세요.');
        }
      }
    }
    return notes.slice(0,30);
  }
  function screen(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
  const world=p=>({x:(p.x-view.x)/view.scale,y:(p.y-view.y)/view.scale});
  const snap=v=>$('snap').checked?Math.round(v/32)*32:Math.round(v);
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  const point=(p)=>({x:clamp(snap(p.x),0,current().width-1),y:clamp(snap(p.y),0,current().height-1)});
  const order=(a,b)=>Number(!colors[a.asset])-Number(!colors[b.asset])||a.y+a.h+a.depth-b.y-b.h-b.depth;
  function draw(){
    if(!draft)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#102319';ctx.fillRect(0,0,w,h);
    ctx.setTransform(view.scale,0,0,view.scale,view.x,view.y);
    ctx.imageSmoothingEnabled=false;
    const area=current(), ground=isOutside()?'grass':scene==='aquarium'&&!houseId?'ceramic':'wood';
    map.drawFloor(ctx,map.floorArt(ground,area.theme),{x:0,y:0,w:area.width,h:area.height},0,0,false);
    const list=objects(), legacyPond=originalPond(list);
    if(scene==='village'&&!houseId&&!current().blank){
      const terrain=baseline.terrain;
      ctx.fillStyle='#284e3a';ctx.fillRect(0,0,current().width,current().height);
      ctx.fillStyle='#719761';
      for(const polygon of terrain.land){
        ctx.beginPath();polygon.forEach(([x,y],i)=>i?ctx.lineTo(x*32,y*32):ctx.moveTo(x*32,y*32));ctx.closePath();ctx.fill();
      }
      for(const [keys,color] of [[terrain.paths,'#b89167'],[terrain.roads,'#727676']]){
        ctx.fillStyle=color;
        for(const key of keys){const [x,y]=key.split(',').map(Number);ctx.fillRect(x*32,y*32,32,32);}
      }
      if(legacyPond)water.drawLegacy(ctx,legacyPond,0,0,null,false);
    }
    map.drawTiles(ctx,area,0,0,isOutside()&&area.blank?'grass':undefined,false,null,legacyPond);
    if(isOutside())terrainArt.draw(ctx,area,list,compileGrid(list),0,0,true,$('showTraversal').checked);
    if(houseId&&!objects().some(o=>o.asset==='exit')){ctx.fillStyle='#6a4830';ctx.fillRect(current().width/2-24,current().height-48,48,24);}
    if($('showGrid').checked&&view.scale>=.3){
      ctx.strokeStyle='#173f2833';ctx.lineWidth=1/view.scale;ctx.beginPath();
      for(let x=0;x<=current().width;x+=32){ctx.moveTo(x,0);ctx.lineTo(x,current().height);}
      for(let y=0;y<=current().height;y+=32){ctx.moveTo(0,y);ctx.lineTo(current().width,y);}
      ctx.stroke();
    }
    for(const o of list.sort(order)){
      const img=traversal.passage(o.asset)?null:images.get(o.id)||images.get(map.villageArt(o.asset,area.theme))||images.get(o.asset);
      if(img?.complete&&img.naturalWidth){
        const sprite=o.id.startsWith('npc:')||o.id==='spawn:player';
        if(sprite)ctx.drawImage(img,0,0,img.naturalWidth/4,img.naturalHeight/4,o.x,o.y,o.w,o.h);
        else if(o.asset==='fence'&&o.rotation===90){ctx.save();ctx.translate(o.x+o.w,o.y);ctx.rotate(Math.PI/2);ctx.drawImage(img,0,0,o.h,o.w);ctx.restore();}
        else ctx.drawImage(img,o.x,o.y,o.w,o.h);
      }
      else if(o.id!=='fixture:pond'&&!traversal.passage(o.asset)){ctx.fillStyle=colors[o.asset]||(o.id.startsWith('npc:')?'#cf9d70':'#90644d');ctx.fillRect(o.x,o.y,o.w,o.h);}
      const c=collision(o);
      if(c&&$('showHit').checked){ctx.strokeStyle='#ff966b';ctx.lineWidth=1/view.scale;ctx.strokeRect(c.x,c.y,c.w,c.h);}
      if($('showZones').checked&&/^(building:|fixture:(tank|desk|exit)$)/.test(o.id)){
        ctx.strokeStyle='#b9e7ff';ctx.lineWidth=1/view.scale;ctx.setLineDash([5/view.scale,4/view.scale]);
        ctx.strokeRect(o.x-12,o.y-12,o.w+24,o.h+24);ctx.setLineDash([]);
      }
      if(!selected.has(o.id))continue;
      ctx.strokeStyle='#e6ffb0';ctx.lineWidth=2/view.scale;ctx.strokeRect(o.x,o.y,o.w,o.h);
      ctx.fillStyle='#e6ffb0';ctx.fillRect(o.x+o.w-5/view.scale,o.y+o.h-5/view.scale,10/view.scale,10/view.scale);
      if(c&&mode==='hit'){ctx.fillStyle='#ff966b';ctx.fillRect(c.x+c.w-5/view.scale,c.y+c.h-5/view.scale,10/view.scale,10/view.scale);}
      const schedule=o.id.startsWith('npc:')&&map.npcSchedules[o.id.split(':')[1]];
      const route=o.path.length?o.path:schedule?[schedule.inside,schedule.outside].map(([x,y])=>({x:x*32,y:y*32})):[];
      if(route.length){
        ctx.strokeStyle='#f1dd77';ctx.beginPath();ctx.moveTo(o.x,o.y);
        for(const p of route)ctx.lineTo(p.x,p.y);ctx.stroke();
        for(const p of route){ctx.fillStyle='#f1dd77';ctx.fillRect(p.x-4/view.scale,p.y-4/view.scale,8/view.scale,8/view.scale);}
      }
    }
    $('zoom').textContent=Math.round(view.scale*100)+'%';
  }
  function fit(){
    view={x:12,y:12,scale:Math.max(.08,Math.min((canvas.clientWidth-24)/current().width,(canvas.clientHeight-24)/current().height,2))};draw();
  }
  function center(o){view.x=canvas.clientWidth/2-(o.x+o.w/2)*view.scale;view.y=canvas.clientHeight/2-(o.y+o.h/2)*view.scale;draw();}
  function choose(id,multi){if(!multi)selected.clear();if(multi&&selected.has(id))selected.delete(id);else selected.add(id);refresh();}
  function tool(next){mode=next;asset=null;$('tileTool').value='';for(const id of ['select','hit','path'])$(id).classList.toggle('primary',id===next);}
  for(const id of ['select','hit','path'])$(id).onclick=()=>{tool(id);renderPalette();draw();};
  function paint(a,b,kind){
    const layer=kind?traversal.boundary(kind):drag?.terrainLayer;
    const tiles=layer?(current().terrain??={}):(current().tiles??={});
    const loX=Math.max(0,Math.floor(Math.min(a.x,b.x)/32)),loY=Math.max(0,Math.floor(Math.min(a.y,b.y)/32));
    const hiX=Math.min(Math.ceil(current().width/32)-1,Math.floor(Math.max(a.x,b.x)/32));
    const hiY=Math.min(Math.ceil(current().height/32)-1,Math.floor(Math.max(a.y,b.y)/32));
    for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++)if(kind)tiles[x+','+y]=kind;else delete tiles[x+','+y];
  }
  function dab(p){
    const size=Math.min(16,Math.max(1,Math.floor(Number($('brushSize').value)||1)));
    const from={x:p.x-Math.floor((size-1)/2)*32,y:p.y-Math.floor((size-1)/2)*32};
    paint(from,{x:from.x+(size-1)*32,y:from.y+(size-1)*32},drag.kind);
  }
  canvas.onpointerdown=e=>{
    if(!draft||developerEditor&&e.pointerType==='touch')return;
    canvas.focus();
    const s=screen(e),p=world(s),start=point(p),o=active()[0];
    if(e.button===1||e.button===2){drag={type:'pan',s,view:{...view}};canvas.setPointerCapture(e.pointerId);return;}
    if(e.button!==0)return;
    if($('tileTool').value){
      const method=$('tileTool').value;
      drag={type:'tiles',method,terrainLayer:traversal.boundary($('tileKind').value),kind:method==='erase'?null:$('tileKind').value,p,last:p,previous:clone(draft),moved:true};
      if(method==='rect')paint(p,p,drag.kind);else dab(p);
      canvas.setPointerCapture(e.pointerId);draw();return;
    }
    if(asset){
      if(traversal.passage(asset)){
        const list=objects();
        const span=traversal.span(current(),asset,$('passageDirection').value,Math.floor(p.x/32),Math.floor(p.y/32),traversalFallback(list),Number($('passageWidth').value));
        if(!span){say('폭만큼 양 끝이 맞는 물 또는 절벽 구간을 선택하세요.');return;}
        const id=freshId(),o={id,asset,...span,depth:0,collision:null,path:[]};
        const grid=compileGrid([...list,o]);
        if(grid.errors.has(id)){say(grid.errors.get(id));return;}
        change(()=>put(o));choose(id,false);tool('select');renderPalette();
        say('통로가 양쪽 진입 지점에 연결됐습니다.');return;
      }
      if(houseId&&(asset.includes(':')||map.houses.includes(asset))){say('주택 내부에는 가구 또는 장식물을 설치하세요.');return;}
      if(asset.includes(':')){
        const template=baseline.scenes.village.objects.find(o=>o.id===asset);
        if(template){change(()=>put({...clone(template),...start}));choose(template.id,false);}
        tool('select');renderPalette();return;
      }
      const id=freshId(),[w,h]=(frames[asset]||[32,32]).map(value=>$('snap').checked?Math.max(32,snap(value)):value);
      const collision=footprints.footprint(asset,w,h);
      change(()=>put({id,asset,...start,w,h,depth:0,collision,path:[],...(collision?{collisionMode:'auto'}:{}),...(map.houses.includes(asset)?{room:{width:384,height:320,objects:[]}}:{})}));
      choose(id,false);tool('select');renderPalette();return;
    }
    if(mode==='path'&&o?.id.startsWith('npc:')){change(()=>put({...o,path:[...o.path,start]}));return;}
    const c=o&&collision(o);
    const corner=r=>r&&Math.abs(p.x-r.x-r.w)<9/view.scale&&Math.abs(p.y-r.y-r.h)<9/view.scale;
    if(mode==='hit'&&o){
      drag={type:corner(c)?'hit-size':c&&contains(c,p)?'hit-move':'hit-new',p,start,items:[o],previous:clone(draft)};
    }else if(o&&corner(o)){
      drag={type:'size',p,items:[o],previous:clone(draft)};
    }else{
      const hit=objects().sort(order).reverse().find(o=>contains(o,p));
      if(!hit){selected.clear();refresh();return;}
      if(e.shiftKey||!selected.has(hit.id))choose(hit.id,e.shiftKey);
      drag={type:'move',p,items:active(),previous:clone(draft)};
    }
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!draft)return;
    const s=screen(e),p=world(s);
    if(developerEditor)$('tileCoords').textContent=`타일 ${Math.floor(p.x/32)}, ${Math.floor(p.y/32)}`;
    if(!drag)return;
    if(drag.type==='pan'){view.x=drag.view.x+s.x-drag.s.x;view.y=drag.view.y+s.y-drag.s.y;draw();return;}
    if(drag.type==='tiles'){
      if(drag.method==='rect'){draft=clone(drag.previous);paint(drag.p,p,drag.kind);}
      else{
        const dx=p.x-drag.last.x,dy=p.y-drag.last.y,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/16));
        for(let i=1;i<=steps;i++)dab({x:drag.last.x+dx*i/steps,y:drag.last.y+dy*i/steps});
      }
      drag.last=p;draw();return;
    }
    if(!drag.moved&&Math.hypot(p.x-drag.p.x,p.y-drag.p.y)*view.scale<3)return;
    drag.moved=true;
    const dx=p.x-drag.p.x,dy=p.y-drag.p.y;
    for(const o of drag.items){
      if(drag.type==='move')put({...o,...point({x:o.x+dx,y:o.y+dy})});
      if(drag.type==='size')put(traversal.resize(o,Math.max(1,snap(o.w+dx)),Math.max(1,snap(o.h+dy))));
      if(drag.type==='hit-size')put({...o,collisionMode:'manual',collision:{...o.collision,w:Math.max(1,snap(o.collision.w+dx)),h:Math.max(1,snap(o.collision.h+dy))}});
      if(drag.type==='hit-move')put({...o,collisionMode:'manual',collision:{...o.collision,x:snap(o.collision.x+dx),y:snap(o.collision.y+dy)}});
      if(drag.type==='hit-new'){
        const end=point(p);
        put({...o,collisionMode:'manual',collision:{x:Math.min(drag.start.x,end.x)-o.x,y:Math.min(drag.start.y,end.y)-o.y,w:Math.max(1,Math.abs(drag.start.x-end.x)),h:Math.max(1,Math.abs(drag.start.y-end.y))}});
      }
    }
    draw();
  };
  canvas.onpointerup=()=>{const previous=drag?.previous,moved=drag?.moved;drag=null;if(previous&&moved)commit(previous);};
  canvas.onpointercancel=()=>{if(drag?.previous)draft=drag.previous;drag=null;refresh();};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.addEventListener('wheel',e=>{
    if(!draft)return;e.preventDefault();
    const s=screen(e),p=world(s);view.scale=clamp(view.scale*Math.exp(-e.deltaY*.002),.08,5);
    view.x=s.x-p.x*view.scale;view.y=s.y-p.y*view.scale;draw();
  },{passive:false});
  const slot=()=>editorKey+($('draftName').value.trim()?':'+$('draftName').value.trim():'');
  function save(){try{if(developerEditor&&localStorage.getItem(slot())&&!confirm('이 개발 초안을 덮어쓸까요?'))return false;const value=JSON.stringify(map.validate(draft));localStorage.setItem(slot(),value);say('이 브라우저에 초안을 저장했습니다.');return true;}catch(error){say(error.message);return false;}}
  $('save').onclick=save;
  $('restore').onclick=()=>{try{const raw=localStorage.getItem(slot());if(!raw)throw new Error('저장된 초안이 없습니다.');const clean=map.validate(JSON.parse(raw));change(()=>{draft=clean;selected.clear();});fit();say('초안을 불러왔습니다.');}catch(error){say(error.message);}};
  $('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(map.validate(draft),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='fishing-aquarium-map.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>2_000_000)throw new Error('2MB 이하 JSON을 선택하세요.');const clean=map.validate(JSON.parse(await file.text()));change(()=>{draft=clean;selected.clear();});fit();say('JSON을 불러왔습니다.');}catch(error){say('가져오기 실패 · '+error.message);}finally{e.target.value='';}};
  $('play').onclick=()=>{
    const missing=draft.scenes.village.blank?map.required.filter(id=>!draft.scenes.village.objects.some(o=>o.id===id&&!o.removed)):[];
    if(missing.length&&!confirm('필수 배치 누락: '+missing.join(', ')+'\n그래도 테스트할까요?'))return;
    if(developerEditor){
      if(!save())return;
      if(parent!==window)parent.postMessage({type:'fishing-dev-play',scene,slot:$('draftName').value.trim()},location.origin);
      else window.open('../prototype/v3/index.html?map=river-renewed&developer=1&devDraft='+encodeURIComponent($('draftName').value.trim())+'&start='+scene,'_blank','noopener');
      return;
    }
    if(save())window.open('../prototype/v3/index.html?map=draft&start='+scene+'&slot='+encodeURIComponent($('draftName').value.trim()),'_blank','noopener');
  };
  $('undo').onclick=()=>history(undo,redo);$('redo').onclick=()=>history(redo,undo);
  $('duplicate').onclick=()=>change(()=>{const copies=active().filter(o=>o.asset).map(o=>({...clone(o),...point({x:o.x+32,y:o.y+32}),id:freshId()}));copies.forEach(put);selected=new Set(copies.map(o=>o.id));});
  $('delete').onclick=()=>{if(!confirm('선택한 오브젝트를 삭제할까요?'))return;change(()=>{for(const o of active())if(!critical(o.id))put({id:o.id,removed:true,asset:o.asset});selected.clear();});};
  const resetVillage=blank=>{
    if(!draft||!confirm('현재 마을 편집 내용을 바꿀까요? 실행 취소로 돌아갈 수 있습니다.'))return;
    const base=baseline.scenes.village;
    change(()=>{draft.scenes.village=blank?{blank:true,width:current().width,height:current().height,tiles:{},objects:[]}:{width:base.width,height:base.height,objects:[]};selected.clear();});
    $('scene').value='village';$('scene').onchange();
  };
  $('newMap').onclick=()=>resetVillage(true);$('preset').onclick=()=>resetVillage(false);
  function loadPreset(factory,label){
    if(!draft||!confirm(label+' 프리셋을 작업창에 열까요? 실행 취소로 돌아갈 수 있습니다.'))return;
    change(()=>{draft=map.validate(factory());houseId=null;selected.clear();});
    $('scene').value='village';$('scene').onchange();say(label+' 프리셋을 열었습니다.');
  }
  $('village6').onclick=()=>loadPreset(map.villagePreset,'6단계 마을');
  $('traversalPreset').onclick=()=>loadPreset(map.traversalPreset,'지형 예제');
  $('riverPreset').onclick=async()=>{
    try{
      const river=await map.fetchRiverVillage();
      loadPreset(()=>river,'굽이물 마을');
    }catch(error){say('굽이물 마을을 열지 못했습니다. '+error.message);}
  };
  async function openScaleStudy(layout, ask){
    const label=layout==='expanded'?'8.1-A 공간 확장':'8.1-A 압축 배치';
    try{
      const study=await map.fetchScaleStudy(layout);
      if(ask)loadPreset(()=>study,label);
      else{draft=study;refresh();fit();say(label+' 프리셋을 열었습니다.');}
    }catch(error){say(label+'을 열지 못했습니다. '+error.message);}
  }
  async function openRenewal(ask){
    try{
      const village=await map.fetchRenewedVillage();
      if(ask)loadPreset(()=>village,'8.1-B 굽이물 마을');
      else{draft=village;refresh();fit();say('8.1-B 굽이물 마을을 열었습니다.');}
    }catch(error){say('8.1-B 마을을 열지 못했습니다. '+error.message);}
  }
  $('riverRenewed').onclick=()=>openRenewal(true);
  $('scaleExpanded').onclick=()=>openScaleStudy('expanded',true);
  $('scaleCompact').onclick=()=>openScaleStudy('compact',true);
  $('makeBorder').onclick=()=>{
    if(!isOutside())return;
    const area=current(),cells=traversal.perimeter(area),list=objects();
    const overlaps=(o,x,y)=>o.x<(x+1)*32&&o.x+o.w>x*32&&o.y<(y+1)*32&&o.y+o.h>y*32;
    const kind=$('borderKind').value;
    const conflicts=cells.some(([x,y])=>{
      const key=x+','+y;
      return area.tiles?.[key]||(area.terrain?.[key]&&area.terrain[key]!==kind)||list.some(o=>overlaps(o,x,y));
    });
    if(conflicts&&!confirm('외곽이 기존 바닥 또는 배치물과 겹칩니다. 오브젝트를 보존한 채 경계를 그릴까요?'))return;
    change(()=>{
      const terrain=area.terrain??={};
      for(const [x,y] of cells)terrain[x+','+y]=kind;
    });
    say('맵 외곽을 만들었습니다. 지형 지우개로 수정하거나 실행 취소할 수 있습니다.');
  };
  $('showTraversal').onchange=draw;
  $('pondToggle').onclick=()=>{if(scene==='village')change(()=>{current().hidePond=!current().hidePond;});};
  for(const [id,key] of [['cols','width'],['rows','height']])$(id).onchange=()=>change(()=>{current()[key]=Math.round($(id).valueAsNumber)*32;});
  $('scene').onchange=()=>{scene=$('scene').value;houseId=null;selected.clear();tool('select');refresh();fit();};
  $('room').onclick=()=>{const o=active()[0];if(o?.room){houseId=o.id;selected.clear();tool('select');refresh();fit();say('주택 내부 편집 · 아래쪽 출입구는 자동 연결됩니다.');}};
  $('outside').onclick=()=>{$('scene').onchange();say('마을 외부 편집');};
  $('search').oninput=refresh;$('fit').onclick=fit;
  $('assetSearch').oninput=renderPalette;
  $('tileKind').onchange=renderPalette;
  $('tileTool').onchange=()=>{
    const selected=$('tileTool').value;tool('select');$('tileTool').value=selected;renderPalette();
  };
  $('showHit').onchange=draw;
  $('showZones').onchange=draw;
  $('showGrid').onchange=draw;
  for(const [id,key] of [['mapWidth','width'],['mapHeight','height']])$(id).onchange=()=>change(()=>{current()[key]=$(id).valueAsNumber;});
  document.addEventListener('keydown',e=>{
    if(!draft||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();(e.shiftKey?$('redo'):$('undo')).click();}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();$('redo').click();}
    if(e.key==='Delete')$('delete').click();
    if(e.key==='Escape'){
      if(drag?.previous){draft=drag.previous;drag=null;}
      else if(developerEditor&&parent!==window&&!asset&&!selected.size&&!$('tileTool').value){
        parent.postMessage({type:'fishing-dev-close'},location.origin);
      }
      tool('select');selected.clear();refresh();
    }
  });
  new ResizeObserver(draw).observe(canvas);
  function init(){
    if(baseline)return;
    try{baseline=$('catalog').contentWindow.FishingAquariumMapCatalog;}catch(error){say(error.message);return;}
    if(!baseline){say('기준 맵을 불러오지 못했습니다. 페이지를 새로 고쳐 주세요.');return;}
    draft={version:1,scenes:Object.fromEntries(Object.entries(baseline.scenes).map(([id,s])=>[id,{width:s.width,height:s.height,objects:[]}]))};
    if(developerEditor){
      $('draftName').value=params.get('slot')||'';
      $('tileCoords').hidden=false;
      $('play').textContent='개발 플레이에 적용';
    }
    const raw=localStorage.getItem(developerEditor?slot():map.storageKey);
    try{if(raw)draft=map.validate(JSON.parse(raw));say(raw?'저장한 초안을 열었습니다.':'4.5단계 기준 맵을 열었습니다.');}
    catch(error){say('손상된 초안 대신 기준 맵을 열었습니다.');}
    for(const item of entries){
      if(!item.preview||item.action!=='object'||images.has(item.id))continue;
      const img=new Image();images.set(item.id,img);img.onload=draw;img.src=artUrl(item.preview);
    }
    for(const id of map.renewedAssets){
      const key='renewed-'+id,img=new Image();images.set(key,img);img.onload=draw;img.src=artUrl(key);
    }
    for(const [id,label] of categories){
      const tab=button(label,()=>{category=id;$('assetSearch').value='';renderPalette();});
      tab.type='button';tab.id='category-'+id;tab.dataset.category=id;tab.setAttribute('role','tab');tab.setAttribute('aria-controls','palette');
      $('assetTabs').append(tab);
    }
    $('assetTabs').onkeydown=e=>{
      const tabs=[...$('assetTabs').children], index=tabs.indexOf(e.target);
      const next={ArrowLeft:(index+tabs.length-1)%tabs.length,ArrowRight:(index+1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
      if(index<0||next==null)return;
      e.preventDefault();tabs[next].click();tabs[next].focus();
    };
    Promise.all([map.tilesReady,water.ready,terrainArt.ready]).then(draw);
    refresh();fit();
    const study=params.get('study');
    if(!developerEditor||!raw){
      if(study==='renewed')openRenewal(false);
      if(study==='expanded'||study==='compact')openScaleStudy(study,false);
      if(developerEditor&&study==='river')map.fetchRiverVillage().then(value=>{
        draft=value;refresh();fit();say('굽이물 마을 개발 초안을 열었습니다.');
      }).catch(error=>say(error.message));
    }
    if(developerEditor&&parent!==window)window.addEventListener('message',event=>{
      if(event.source!==parent||event.origin!==location.origin||event.data?.type!=='fishing-dev-tool')return;
      const section=Number(event.data.tool);
      const id=['floor','buildings','nature','terrain'][section];
      if(id)document.getElementById('category-'+id)?.click();
      if(section===3){$('showHit').checked=true;$('showTraversal').checked=true;draw();}
    });
  }
  $('catalog').addEventListener('load',init);
  if($('catalog').contentWindow?.FishingAquariumMapCatalog)init();
})();
