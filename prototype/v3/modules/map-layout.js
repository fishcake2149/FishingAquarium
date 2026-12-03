(() => {
  const collisions=window.FishingAquariumCollision;
  const box = (x,y,w,h) => Object.freeze({x,y,w,h});
  const aquarium = Object.freeze({
    cols:46, rows:27,
    tank:box(7,3,20,10),
    exit:box(4,22,3,2),
    spawn:Object.freeze({x:6,y:22}),
    decorations:Object.freeze([
      Object.freeze({id:'small-tank', bounds:box(2.2,14,1.6,1.25)}),
      Object.freeze({id:'small-tank', bounds:box(42.2,14,1.6,1.25)})
    ])
  });
  const compactAquarium=Object.freeze({
    cols:24,rows:16,tank:box(5,3,12,6),exit:box(3,14,3,2),
    spawn:Object.freeze({x:4.5,y:13}),
    decorations:Object.freeze([])
  });
  // The sprite ends at the ground contact. Canopy size never scales the collision footprint.
  const trees = Object.freeze({scale:1.7, trunkRadius:7, pineWidth:62, pineHeight:91, deciduousWidth:88, deciduousHeight:101});
  const storageKey='fishingAquarium_mapEditor_v1';
  const scenes=['village','aquarium'];
  // Hours and tile destinations used by the original village schedules.
  const npcSchedules=Object.freeze({
    rohan:{hours:[6,19],inside:[45,52],outside:[86,40]},
    yotri:{hours:[4,20],inside:[91,41],outside:[96,57]},
    luka:{hours:[7,18],inside:[10,15],outside:[25,20]},
    bruno:{hours:[6,20],inside:[62,40],outside:[69,41]},
    resident1:{hours:[0,12],inside:[37,41],outside:[28,52]},
    resident2:{hours:[0,16],inside:[96,41],outside:[100,58]},
    resident3:{hours:[0,15],inside:[31,57],outside:[38,64]}
  });
  const traversal=window.FishingAquariumTraversal;
  const houses=['house-small','house-standard','house-large','house-wood','house-scale-study','furniture-shop'];
  const furnishings=['bed','desk','shelf','kitchen','rug','rod','bench','plant','lamp','fence','chair','table'];
  const assets=['tree','tree-scale-study','pine','rock','shop','aquarium','tank','small-tank','flower','grass','dirt','stone','water','wall','floor','exit','bus-stop','bus','shrub','signpost','cabinet','aquatic-plant','driftwood','grass-tuft','planter',...furnishings,...houses,...traversal.passages];
  function prop(id,asset,x,y,w,h,solid=true){
    return{id:'custom:'+id,asset,x,y,w,h,collision:solid?{x:4,y:6,w:w-8,h:h-10}:null};
  }
  const rooms=[
    [352,288,[['bed',40,36,52,74],['rod',116,34,42,52],['shelf',247,37,48,50],['table',228,126,48,45],['chair',286,134,30,36],['rug',126,124,80,46,false]]],
    [384,320,[['shelf',36,33,62,70],['desk',249,36,64,45],['bed',48,141,55,70],['lamp',298,133,25,51],['rug',150,132,86,55,false]]],
    [320,320,[['kitchen',38,36,68,44],['table',188,69,60,46],['chair',248,88,28,36],['bed',37,139,48,67],['plant',245,171,32,38]]],
    [416,320,[['desk',36,38,88,58],['shelf',313,37,55,72],['chair',84,111,36,38],['rod',322,144,48,58],['bench',49,188,78,37],['rug',164,111,112,77,false]]],
    [352,320,[['bed',247,39,55,73],['kitchen',38,39,88,49],['plant',48,169,38,40],['table',236,170,60,48],['rug',122,122,100,52,false]]]
  ];
  function houseRoom(index){
    const [width,height,items]=rooms[index%rooms.length];
    return {width,height,objects:items.map(([asset,x,y,w,h,solid],i)=>prop('furniture-'+i,asset,x,y,w,h,solid))};
  }
  function villagePreset(){
    const tiles={};
    const paint=(x,y,w,h,type)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)tiles[i+','+j]=type;};
    paint(2,10,22,2,'dirt');paint(10,4,2,20,'dirt');paint(8,10,8,6,'stone');
    paint(2,5,8,2,'stone');paint(5,7,2,4,'dirt');
    paint(3,18,20,2,'dirt');paint(19,8,3,13,'dirt');paint(22,13,7,2,'stone');
    paint(28,15,2,6,'sand');
    for(let y=7;y<=23;y++)for(let x=29;x<=38;x++){
      const d=((x-33.5)/5.4)**2+((y-15)/8.6)**2;
      if(d<=1)tiles[x+','+y]=d>.65?'near':d>.28?'mid':'far';
    }
    const objects=[{id:'spawn:player',x:368,y:480,w:24,h:32},
      {...prop('placeholder','aquarium',426,100,236,176),id:'building:aquarium',collisionMode:'auto'},
      {...prop('placeholder','shop',513,500,146,112),id:'building:shop',collisionMode:'auto'},
      {...prop('bus-stop','bus-stop',82,98,94,80,false),collision:{x:9,y:49,w:71,h:25}},
      {...prop('bus','bus',190,126,119,67,false),collision:{x:5,y:29,w:108,h:35}}];
    const homeSpecs=[
      ['rohan','house-small',95,204,113,108],['yotri','house-wood',216,198,104,110],
      ['luka','house-standard',100,465,115,100],['workshop','house-large',254,575,145,119],
      ['resident','house-standard',79,640,131,102]
    ];
    homeSpecs.forEach(([id,asset,x,y,w,h],i)=>objects.push({...prop(id,asset,x,y,w,h),room:houseRoom(i),collisionMode:'auto'}));
    const people=[['rohan',786,459],['yotri',695,400],['luka',265,352],['bruno',341,726],['resident1',368,408],['resident2',475,585],['resident3',188,591]];
    for(const [id,x,y] of people)objects.push({id:'npc:'+id,x,y,w:26,h:36});
    const decor=[
      ['tree',9,106,73,95],['tree',321,95,96,116],['pine',666,42,103,140],['tree',739,197,129,133],
      ['tree',871,87,120,145],['pine',1141,54,101,130],['rock',972,663,54,46],['tree',1139,709,110,130],
      ['tree',613,698,126,130],['tree',12,287,73,90],['pine',15,720,93,131],['pine',735,676,88,113],
      ['bench',409,429,64,37],['bench',844,445,61,37],['lamp',505,351,28,52],['lamp',331,522,28,49],
      ['lamp',831,401,30,50],['plant',408,267,36,42],['plant',658,265,34,42],['plant',506,586,34,41],
      ['fence',51,389,91,40],['fence',684,594,80,34],['fence',789,596,80,34],['plant',297,369,31,42],
      ['plant',490,459,32,42],['rock',251,84,56,39],['tree',1017,739,94,111]
    ];
    decor.forEach(([asset,x,y,w,h],i)=>objects.push(prop('garden-'+i,asset,x,y,w,h,false)));
    return {version:1,scenes:{
      village:{blank:true,width:1280,height:896,objects,tiles},
      aquarium:{width:1472,height:864,objects:[prop('waiting-bench','bench',159,516,85,47),prop('lobby-plant','plant',645,475,44,55),prop('lobby-rug','rug',334,577,181,88,false)]},
      shop:{width:1088,height:768,objects:[prop('shop-rod','rod',301,148,40,69,false),prop('shop-rug','rug',460,435,136,78,false),prop('shop-plant','plant',739,420,36,47)]}
    }};
  }
  function traversalPreset(){
    const map=villagePreset(), village=map.scenes.village;
    village.terrain={};
    for(let x=22;x<=27;x++)village.terrain[x+',9']='cliff';
    for(let y=6;y<=8;y++)village.terrain['22,'+y]='cliff';
    for(let x=21;x<=27;x++)village.terrain[x+',7']='cliff';
    for(let x=23;x<=28;x++)village.terrain[x+',20']='stone-wall';
    for(let y=23;y<=26;y++)village.terrain['28,'+y]='forest-edge';
    for(let x=22;x<=28;x++)village.terrain[x+',26']='forest-edge';
    const add=(asset,direction,x,y)=>{
      const span=traversal.span(village,asset,direction,x,y);
      if(span)village.objects.push({id:'custom:demo-'+asset,asset,...span});
    };
    add('bridge-wood','horizontal',30,14);
    add('bridge-stone','horizontal',32,19);
    add('cliff-stairs','vertical',25,9);
    village.objects.find(o=>o.id==='custom:garden-3').y=110;
    const rohan=village.objects.find(o=>o.id==='npc:rohan');
    Object.assign(rohan,{x:912,y:464,path:[{x:1264,y:464},{x:912,y:464}]});
    return map;
  }

  const riverUrl=new URL('../maps/river-village.json',document.currentScript.src);
  async function fetchRiverVillage(){
    const response=await fetch(riverUrl);
    if(!response.ok)throw new Error('HTTP '+response.status);
    return validate(await response.json());
  }

  const renewedUrl=new URL('../maps/river-renewed.json',document.currentScript.src);
  async function fetchRenewedVillage(){
    const response=await fetch(renewedUrl);
    if(!response.ok)throw new Error('HTTP '+response.status);
    return validate(await response.json());
  }
  const renewedAssets=['house-small','house-standard','house-large','house-wood','shop','aquarium',
    'pine','rock','shrub','flower','planter','plant','grass-tuft','aquatic-plant',
    'bench','fence','lamp','signpost','bus','bus-stop'];
  const villageArt=(asset,theme)=>theme!=='renewed'?asset:
    asset==='tree'?'tree-scale-study':renewedAssets.includes(asset)?'renewed-'+asset:asset;
  const floorArt=(type,theme)=>theme==='renewed'&&['grass','dirt','stone','sand'].includes(type)?
    'renewed-'+type:type;

  async function fetchScaleStudy(layout){
    const map=await fetchRiverVillage(), village=map.scenes.village;
    const expanded=layout==='expanded';
    const house=village.objects.find(o=>o.id==='custom:luka');
    const tree=village.objects.find(o=>o.id==='custom:decor-69');
    const stairs=village.objects.find(o=>o.id==='custom:lookout-stairs');
    const yotri=village.objects.find(o=>o.id==='npc:yotri');
    const doorway=expanded?192:218;
    Object.assign(house,{asset:'house-scale-study',x:doorway-80,y:408,w:160,h:140,
      collision:{x:14,y:70,w:132,h:58},collisionMode:'auto'});
    const trunkX=tree.x+tree.collision.x,trunkY=tree.y+tree.collision.y;
    Object.assign(tree,{asset:'tree-scale-study',x:Math.round(trunkX+tree.collision.w/2)-64,
      y:tree.y+tree.h-128,w:128,h:128,collisionMode:'manual'});
    tree.collision={...tree.collision,x:trunkX-tree.x,y:trunkY-tree.y};
    for(let x=43;x<=57;x++){
      for(let y=7;y<=(expanded?9:8);y++)village.terrain[x+','+y]='lookout-cliff';
    }
    for(let y=4;y<=6;y++)for(const x of [43,57])village.terrain[x+','+y]='lookout-cliff';
    // Approach from west of the stair opening to exercise the shared NPC route.
    yotri.x=1552;
    yotri.path[1].x=1552;
    if(expanded){
      stairs.h=96;
      yotri.y+=32;
      yotri.path[1].y+=32;
    }
    return validate(map);
  }

  const water=window.FishingAquariumWater;
  const tileColors={grass:'#77a267',dirt:'#b88d6c',stone:'#92938a',sand:'#e7bf82',wood:'#bc844e',ceramic:'#dbb69e',near:'#72b9bd',mid:'#4797aa',far:'#32798f'};
  const required=['spawn:player','building:aquarium','building:shop','npc:bruno'];
  const terrainTextures = ['grass','dirt','stone','sand','wood','ceramic','renewed-grass','renewed-dirt','renewed-stone','renewed-sand'];
  const tileImages = new Map();
  const tileRoot = new URL('../assets/pixel/',document.currentScript.src);
  const tilesReady = Promise.all(terrainTextures.map(type=>new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>{tileImages.set(type,image);resolve();};
    image.onerror=resolve;
    image.src=new URL('tile-'+type+'.png',tileRoot);
  })));
  const waterTile=type=>['near','mid','far'].includes(type);
  function paintTexture(ctx,type,tx,ty,x,y){
    const image=tileImages.get(type);
    if(!image){ctx.fillStyle=tileColors[type.replace(/^renewed-/,'')];ctx.fillRect(x,y,32,32);return;}
    // Alternating mirrored blocks preserve their shared outer pixels.
    const offset=n=>((n%8)+8)%8;
    const u=offset(tx),v=offset(ty), flipX=u>=4,flipY=v>=4;
    ctx.save();
    ctx.translate(x+(flipX?32:0),y+(flipY?32:0));
    ctx.scale(flipX?-1:1,flipY?-1:1);
    ctx.drawImage(image,(flipX?7-u:u)*32,(flipY?7-v:v)*32,32,32,0,0,32,32);
    ctx.restore();
  }
  const edgeCache=new Map();
  function pathEdge(mask){
    const key=mask;
    if(edgeCache.has(key))return edgeCache.get(key);
    const sample=document.createElement('canvas');sample.width=sample.height=32;
    const alpha=sample.getContext('2d');
    const bits=alpha.createImageData(32,32);
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      const texture=3+((x*11+y*7+(x*y)%11)%5);
      const side=(mask&1&&y<texture)||(mask&2&&31-x<texture)||(mask&4&&31-y<texture)||(mask&8&&x<texture);
      const corner=(mask&16&&x+y<texture)||(mask&32&&31-x+y<texture)||(mask&64&&62-x-y<texture)||(mask&128&&31-y+x<texture);
      if(side||corner)bits.data[(y*32+x)*4+3]=255;
    }
    alpha.putImageData(bits,0,0);
    edgeCache.set(key,sample);
    return sample;
  }
  const edgeTile=document.createElement('canvas');edgeTile.width=edgeTile.height=32;
  const edgeCtx=edgeTile.getContext('2d');
  function drawTerrainTile(ctx,type,tx,ty,x,y,tiles,base,theme){
    paintTexture(ctx,floorArt(type,theme),tx,ty,x,y);
    if(base!=='grass'||!['dirt','stone','sand'].includes(type))return;
    const grass=(a,b)=>(tiles[a+','+b]||base)==='grass';
    const mask=[[0,-1],[1,0],[0,1],[-1,0],[-1,-1],[1,-1],[1,1],[-1,1]]
      .reduce((bits,[dx,dy],i)=>grass(tx+dx,ty+dy)?bits|(1<<i):bits,0);
    if(!mask)return;
    edgeCtx.clearRect(0,0,32,32);
    paintTexture(edgeCtx,floorArt('grass',theme),tx,ty,0,0);
    edgeCtx.globalCompositeOperation='destination-in';
    edgeCtx.drawImage(pathEdge(mask),0,0);
    edgeCtx.globalCompositeOperation='source-over';
    ctx.drawImage(edgeTile,x,y);
  }
  // The existing alternating 8×8 atlas repeats identically in world space.
  const floorSurfaces=new Map(),floorPatterns=new WeakMap();
  function floorPattern(ctx,type){
    let patterns=floorPatterns.get(ctx);
    if(!patterns){patterns=new Map();floorPatterns.set(ctx,patterns);}
    if(patterns.has(type))return patterns.get(type);
    let atlas=floorSurfaces.get(type);
    if(!atlas){
      atlas=document.createElement('canvas');atlas.width=atlas.height=256;
      const pen=atlas.getContext('2d');pen.imageSmoothingEnabled=false;
      for(let ty=0;ty<8;ty++)for(let tx=0;tx<8;tx++)paintTexture(pen,type,tx,ty,tx*32,ty*32);
      floorSurfaces.set(type,atlas);
    }
    const pattern=ctx.createPattern(atlas,'repeat');
    patterns.set(type,pattern);
    return pattern;
  }
  function drawFloor(ctx,type,rect,cameraX=0,cameraY=0,worldViewport=true){
    const {x,y,w,h}=rect;
    if(worldViewport&&tileImages.has(type)){
      const pattern=floorPattern(ctx,type);
      if(pattern){
        ctx.save();ctx.translate(-cameraX,-cameraY);ctx.fillStyle=pattern;ctx.fillRect(x,y,w,h);ctx.restore();
        return;
      }
    }
    const transform=ctx.getTransform();
    const originX=worldViewport?cameraX:(-transform.e/transform.a);
    const originY=worldViewport?cameraY:(-transform.f/transform.d);
    const width=ctx.canvas.width/(worldViewport?1:transform.a);
    const height=ctx.canvas.height/(worldViewport?1:transform.d);
    const left=Math.max(Math.floor(x/32),Math.floor(originX/32));
    const top=Math.max(Math.floor(y/32),Math.floor(originY/32));
    const right=Math.min(Math.ceil((x+w)/32),Math.ceil((originX+width)/32)+1);
    const bottom=Math.min(Math.ceil((y+h)/32),Math.ceil((originY+height)/32)+1);
    ctx.save();ctx.beginPath();ctx.rect(x-cameraX,y-cameraY,w,h);ctx.clip();
    for(let ty=top;ty<bottom;ty++)for(let tx=left;tx<right;tx++)paintTexture(ctx,type,tx,ty,tx*32-cameraX,ty*32-cameraY);
    ctx.restore();
  }
  function pondBoundaryScale(angle){
    return 1+.075*Math.sin(angle*3+.55)+.048*Math.sin(angle*5-1.15)+
      .032*Math.sin(angle*9+.9)+.018*Math.sin(angle*13-2.2);
  }
  function pondDistance(pond,x,y){
    const nx=(x-pond.cx)/pond.rx,ny=(y-pond.cy)/pond.ry;
    return Math.hypot(nx,ny)/pondBoundaryScale(Math.atan2(ny,nx));
  }
  function pondDepth(pond,x,y){
    const distance=pondDistance(pond,x,y);
    return distance>1?null:distance>=.72?'near':distance>=.42?'mid':'far';
  }
  function drawTiles(ctx,data,x=0,y=0,base,cull=true,waterTime=null,legacyPond=null,waves=true){
    if(!data?.tiles)return;
    const entries=data.tiles;
    const transform=ctx.getTransform();
    const minX=cull?x:-transform.e/transform.a+x,minY=cull?y:-transform.f/transform.d+y;
    const maxX=minX+ctx.canvas.width/(cull?1:transform.a);
    const maxY=minY+ctx.canvas.height/(cull?1:transform.d);
    const depthAt=(tx,ty)=>{
      const type=entries[tx+','+ty];
      if(type)return waterTile(type)?type:null;
      return legacyPond?pondDepth(legacyPond,tx*32+16,ty*32+16):null;
    };
    const paint=(tx,ty,type)=>{
      const px=tx*32-x,py=ty*32-y;
      if(waterTile(type))water.drawTile(ctx,type,tx,ty,px,py,depthAt,waterTime,waves,data.theme==='renewed');
      else drawTerrainTile(ctx,type,tx,ty,px,py,entries,base,data.theme);
    };
    if(!Number.isFinite(data.width)||!Number.isFinite(data.height)){
      for(const [key,type] of Object.entries(entries)){
        const [tx,ty]=key.split(',').map(Number);
        if(tx*32+32>minX&&ty*32+32>minY&&tx*32<maxX&&ty*32<maxY)paint(tx,ty,type);
      }
      return;
    }
    for(let ty=Math.max(0,Math.floor(minY/32));ty<Math.min(Math.ceil(data.height/32),Math.ceil(maxY/32));ty++){
      for(let tx=Math.max(0,Math.floor(minX/32));tx<Math.min(Math.ceil(data.width/32),Math.ceil(maxX/32));tx++){
        const type=entries[tx+','+ty];
        if(type)paint(tx,ty,type);
      }
    }
  }
  const builtIn=/^(building|rock|tree|pine|flower|npc|fixture|spawn):[a-zA-Z0-9-]+$/;
  const finite=(value,min,max)=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
  function validateTiles(data,output,allowWater){
    if(data.tiles==null)return;
    if(typeof data.tiles!=='object'||Array.isArray(data.tiles)||Object.keys(data.tiles).length>65536)throw new Error('타일 목록이 잘못되었습니다.');
    output.tiles={};
    for(const [key,value] of Object.entries(data.tiles)){
      if(!/^\d{1,3},\d{1,3}$/.test(key)||!Object.hasOwn(tileColors,value)||(!allowWater&&waterTile(value)))throw new Error('타일 좌표 또는 종류를 확인하세요.');
      const [x,y]=key.split(',').map(Number);
      if(x*32<data.width&&y*32<data.height)output.tiles[x+','+y]=value;
    }
  }
  function validate(raw) {
    if(raw?.version!==1 || !raw.scenes) throw new Error('지원하지 않는 맵 형식입니다.');
    const result={version:1,scenes:{}};
    for(const scene of [...scenes,...(raw.scenes.shop?['shop']:[])]){
      const data=raw.scenes[scene], ids=new Set();
      if(!data || !finite(data.width,256,8192)||!finite(data.height,256,8192)||!Array.isArray(data.objects)||data.objects.length>2500)throw new Error('맵 크기 또는 오브젝트 목록을 확인하세요.');
      const objects=data.objects.map(o=>{
        if(!o || typeof o.id!=='string'||o.id.length>80||ids.has(o.id)||!(builtIn.test(o.id)||(/^custom:[a-z0-9-]+$/.test(o.id)&&assets.includes(o.asset))))throw new Error('중복되거나 잘못된 오브젝트 ID가 있습니다.');
        ids.add(o.id);
        if(o.removed===true)return{id:o.id,asset:assets.includes(o.asset)?o.asset:null,removed:true};
        if(!finite(o.x,0,data.width)||!finite(o.y,0,data.height)||!finite(o.w,1,8192)||!finite(o.h,1,8192))throw new Error('오브젝트 좌표나 크기가 범위를 벗어났습니다.');
        const clean={id:o.id,asset:assets.includes(o.asset)?o.asset:null,x:o.x,y:o.y,w:o.w,h:o.h,depth:finite(o.depth,-8192,8192)?o.depth:0,collision:null,path:[]};
        if(o.collision!=null){
          const c=o.collision;
          if(!finite(c.x,-8192,8192)||!finite(c.y,-8192,8192)||!finite(c.w,1,8192)||!finite(c.h,1,8192))throw new Error('충돌 사각형이 잘못되었습니다.');
          clean.collision={x:c.x,y:c.y,w:c.w,h:c.h};
        }
        if(!Object.hasOwn(o,'collision')&&clean.id.startsWith('custom:')){
          clean.collision=collisions.footprint(clean.asset,clean.w,clean.h,o.rotation);
          if(clean.collision)clean.collisionMode='auto';
        }
        if(clean.asset==='fence'&&o.rotation===90)clean.rotation=90;
        if(o.collisionMode==='auto'||o.collisionMode==='manual')clean.collisionMode=o.collisionMode;
        if(traversal.passage(clean.asset)){
          if(scene!=='village'||!o.id.startsWith('custom:')||!['horizontal','vertical'].includes(o.direction))throw new Error('통로의 장소 또는 방향이 잘못되었습니다.');
          clean.direction=o.direction;
          clean.collision=null;
        }
        if(o.path!=null){
          if(!Array.isArray(o.path)||o.path.length>100||o.path.some(p=>!p||!finite(p.x,0,data.width)||!finite(p.y,0,data.height)))throw new Error('NPC 경유점을 확인하세요.');
          clean.path=o.path.map(({x,y})=>({x,y}));
        }
        if(scene==='village'&&houses.includes(clean.asset)){
          const room=o.room||{width:384,height:320,objects:[]};
          if(!finite(room.width,256,2048)||!finite(room.height,256,2048)||!Array.isArray(room.objects)||room.objects.length>300)throw new Error('주택 내부 크기 또는 가구 목록을 확인하세요.');
          const roomIds=new Set();
          clean.room={width:room.width,height:room.height,objects:room.objects.map(item=>{
            if(!item||typeof item.id!=='string'||!/^custom:[a-z0-9-]+$/.test(item.id)||roomIds.has(item.id)||!assets.includes(item.asset)||houses.includes(item.asset)||traversal.passage(item.asset))throw new Error('주택 내부 오브젝트가 잘못되었습니다.');
            roomIds.add(item.id);
            if(item.removed)return{id:item.id,asset:item.asset,removed:true};
            if(!finite(item.x,0,room.width)||!finite(item.y,0,room.height)||!finite(item.w,1,2048)||!finite(item.h,1,2048))throw new Error('주택 내부 좌표를 확인하세요.');
            const c=Object.hasOwn(item,'collision')?item.collision:collisions.footprint(item.asset,item.w,item.h,item.rotation);
            if(c&&(!finite(c.x,-2048,2048)||!finite(c.y,-2048,2048)||!finite(c.w,1,2048)||!finite(c.h,1,2048)))throw new Error('주택 내부 충돌을 확인하세요.');
            return{id:item.id,asset:item.asset,...(item.asset==='fence'&&item.rotation===90?{rotation:90}:{}),x:item.x,y:item.y,w:item.w,h:item.h,depth:0,path:[],collision:c?{x:c.x,y:c.y,w:c.w,h:c.h}:null,...(['auto','manual'].includes(item.collisionMode)?{collisionMode:item.collisionMode}:{})};
          })};
          validateTiles(room,clean.room,false);
        }
        return clean;
      });
      result.scenes[scene]={width:data.width,height:data.height,objects};
      if(scene==='village'){
        const output=result.scenes[scene];
        if(data.blank===true)output.blank=true;
        if(data.theme==='renewed')output.theme='renewed';
        if(data.hidePond===true)output.hidePond=true;
        if(data.terrain!=null){
          if(typeof data.terrain!=='object'||Array.isArray(data.terrain)||Object.keys(data.terrain).length>65536)throw new Error('지형 경계 목록이 잘못되었습니다.');
          output.terrain={};
          for(const [key,type] of Object.entries(data.terrain)){
            if(!/^\d{1,3},\d{1,3}$/.test(key)||!traversal.boundary(type))throw new Error('지형 경계 좌표 또는 유형을 확인하세요.');
            const [x,y]=key.split(',').map(Number);
            if(x*32<data.width&&y*32<data.height)output.terrain[x+','+y]=type;
          }
        }

      }
      validateTiles(data,result.scenes[scene],scene==='village');
    }
    return result;
  }
  window.FishingAquariumMap = Object.freeze({aquarium,compactAquarium,trees,npcSchedules,storageKey,assets,houses,tileColors,required,furnishings,houseRoom,villagePreset,traversalPreset,fetchRiverVillage,fetchScaleStudy,fetchRenewedVillage,renewedAssets,villageArt,floorArt,pondBoundaryScale,pondDistance,pondDepth,drawTiles,drawFloor,tilesReady,validate});
})();
