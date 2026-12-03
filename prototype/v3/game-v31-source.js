(async () => {
'use strict';

const {TILE,CONFIG:BASE_CONFIG,BAR_ACCEL,WEATHER,DEPTH,SPECIES,ITEMS,RODS,BOBBERS,BUILD_DEFS}=window.FishingAquariumData;
const VISITORS=window.FishingAquariumVisitors;
const FURNITURE=window.FishingAquariumFurniture;
const MAP=window.FishingAquariumMap;
const WATER=window.FishingAquariumWater;
const TRAVERSAL=window.FishingAquariumTraversal;
const COLLISION=window.FishingAquariumCollision;
const launchOptions=new URLSearchParams(location.search);
const developerMode=launchOptions.get('developer')==='1'&&
  (!matchMedia('(any-pointer: coarse)').matches||matchMedia('(any-pointer: fine)').matches);
const developerSession={paused:false,pausedNpcs:new Set(),collision:false,route:false,npc:'',focus:null,reloading:false};
const collisionDebug=launchOptions.get('collisionDebug')==='1';
const staticShapes={},staticIndex={},homeIndexes=new WeakMap();
const worldCollision=o=>!o.removed&&o.collision&&{...o.collision,x:o.x+o.collision.x,y:o.y+o.collision.y,id:o.id};
const TERRAIN_ART=window.FishingAquariumTerrainArt;
const terrainDebug=new URLSearchParams(location.search).get('terrainDebug')==='1';
const pondBoundaryScale=MAP.pondBoundaryScale;
const animateWater=new URLSearchParams(location.search).get('water')!=='static'&&
  !matchMedia('(prefers-reduced-motion: reduce)').matches;
const mapMode=new URLSearchParams(location.search).get('map');
const scaleStudy=['scale-expanded','scale-compact'].includes(mapMode);
const renewal=mapMode==='river-renewed';
let editedMap=null;
if(mapMode==='village6'||mapMode==='traversal')editedMap=MAP.validate(mapMode==='traversal'?MAP.traversalPreset():MAP.villagePreset());
if(mapMode==='river'||scaleStudy||renewal){
  try{editedMap=scaleStudy?await MAP.fetchScaleStudy(mapMode.slice(6)):renewal?await MAP.fetchRenewedVillage():await MAP.fetchRiverVillage();}
  catch(error){console.warn('굽이물 마을 로드 오류:',error);document.body.textContent='굽이물 마을을 불러오지 못했습니다.';return;}
}
if(mapMode==='draft'||mapMode==='published'){
  try{
    let raw;
    if(mapMode==='draft'){
      const slot=new URLSearchParams(location.search).get('slot');
      raw=localStorage.getItem(MAP.storageKey+(slot?':'+slot:''));
    }
    else{
      const response=await fetch('./map.json');
      if(!response.ok)throw new Error('map.json: '+response.status);
      raw=await response.text();
    }
    if(raw)editedMap=MAP.validate(JSON.parse(raw));
  }catch(error){console.warn('맵 기본값으로 복구:',error);}
}
const developerWorldStorage=MAP.storageKey+':developer82';
const developerDraft=developerMode?launchOptions.get('devDraft'):null;
if(developerDraft!==null){
  try{
    const draft=localStorage.getItem(developerWorldStorage+(developerDraft?':'+developerDraft:''));
    if(draft)editedMap=MAP.validate(JSON.parse(draft));
  }catch(error){console.warn('개발 맵 초안을 읽지 못했습니다.',error);}
}
const editedCollision=new WeakMap();
const villageEdit=editedMap?.scenes.village;
let traversalGrid=null;
const wet=tile=>tile==='near'||tile==='mid'||tile==='far';
const tileAt=(x,y)=>villageEdit?.tiles?.[Math.floor(x/32)+','+Math.floor(y/32)];
const noOriginalPond=()=>villageEdit?.blank||villageEdit?.hidePond||villageEdit?.objects.some(o=>o.id==='fixture:pond'&&o.removed);
function waterBlocks(x,y){
  const tile=tileAt(x,y);
  return tile?wet(tile):!noOriginalPond()&&pondNorm(x,y)<1.018;
}
const editedDepth=new WeakMap();
const customObjects={village:[],aquarium:[],shop:[]};
let activeHome=null,homeReturn=null,sceneTransition=false;
function homeExit(){return activeHome.room.objects.find(o=>!o.removed&&o.asset==='exit')||{x:activeHome.room.width/2-24,y:activeHome.room.height-48,w:48,h:24};}
function enterHome(home){
  if(sceneTransition)return;
  input.keys.clear();input.pointerDown=false;
  homeReturn={...state.player};
  activeHome=home;if(!homeIndexes.has(home.room))homeIndexes.set(home.room,COLLISION.makeIndex(home.room.objects.map(worldCollision)));
  state.scene='home';resetCast();
  const exit=homeExit();
  state.player={x:exit.x+24,y:exit.y-16,dir:'up'};
  if(!isPositionFree(state.player.x,state.player.y,11)){
    outer: for(let y=40;y<home.room.height-40;y+=16)for(let x=40;x<home.room.width-40;x+=16){
      if(isPositionFree(x,y,11)){state.player.x=x;state.player.y=y;break outer;}
    }
  }
  resizeViewport();updateCamera(1);refreshHud(true);
}
function leaveHome(){
  state.scene='village';state.player={...safeVillageExit(homeReturn),dir:'down'};activeHome=null;
  input.keys.clear();input.pointerDown=false;resizeViewport();camera.x=camera.y=0;updateCamera(1);saveGame();refreshHud(true);
}
const isFurnitureShop=()=>state.scene==='home'&&activeHome?.asset==='furniture-shop';
const currentFurnitureStore=()=>activeHome.id.slice('custom:'.length);
const furnitureCounter=()=>activeHome.room.objects.find(o=>o.id==='custom:woodworks-counter'&&!o.removed);
function drawHome(){
  const room=activeHome.room;
  ctx.fillStyle='#634938';ctx.fillRect(0,0,VIEW.w,VIEW.h);
  MAP.drawFloor(ctx,'wood',{x:24,y:24,w:room.width-48,h:room.height-48},camera.x,camera.y);
  MAP.drawTiles(ctx,room,camera.x,camera.y);
  if(isFurnitureShop()){
    const wall=w2s(24,24);
    ctx.fillStyle='#8d624b';ctx.fillRect(wall.x,wall.y,room.width-48,24);
    ctx.fillStyle='#bc8d67';ctx.fillRect(wall.x,wall.y+3,room.width-48,13);
    ctx.fillStyle='#ddb68a';ctx.fillRect(wall.x,wall.y+3,room.width-48,2);
    ctx.fillStyle='#634136';ctx.fillRect(wall.x,wall.y+22,room.width-48,3);
  }
  for(const ground of [true,false]){
    for(const item of room.objects){
      if(!item.removed&&isFloorDecoration(item.asset)===ground)drawEditedObject(item);
    }
  }
  if(isFurnitureShop()){
    const counter=furnitureCounter();
    if(counter){
      const label=w2s(counter.x+counter.w/2,counter.y-5);
      pixelText('원목 가구 · 주문대',label.x,label.y,11,'#fff0bd','center');
    }
  }
  drawEditedObject({...homeExit(),asset:'exit'});
  drawPerson(state.player.x,state.player.y,{hair:'#4b342c',body:'#416a91',accent:'#f1ead4',skin:'#efc29d'},state.player.dir,input.keys.size>0,null,true);
}
const records={village:[],aquarium:[],shop:[]};
function editorSpawn(scene){
  const start=editedMap?.scenes[scene].objects.find(o=>o.id==='spawn:player'&&!o.removed);
  if(start)return start;
  if(scene==='village')return {x:224,y:480};
  const spawn=(compactLayout?MAP.compactAquarium:MAP.aquarium).spawn;
  return {x:Math.min(spawn.x,CONFIG.aquariumCols-3)*TILE,
    y:Math.min(spawn.y,CONFIG.aquariumRows-3)*TILE};
}
function hitsEdited(target,x,y,r,fallback){
  const bounds=editedCollision.has(target)?editedCollision.get(target):fallback;
  return !!bounds&&(r===0?rectContains(bounds,x,y):circleRectHit(x,y,r,bounds));
}
function customSolid(scene,x,y,r){
  return staticIndex[scene].blocked(x,y,r);
}
const compactLayout=editedMap?.scenes.village.theme==='renewed'&&
  editedMap.scenes.aquarium.width===768&&editedMap.scenes.aquarium.height===512;
const PLAYTEST=new URLSearchParams(location.search).get('playtest')==='stage45';
const CONFIG={...BASE_CONFIG,aquariumCols:editedMap?.scenes.aquarium.width/TILE||MAP.aquarium.cols,aquariumRows:editedMap?.scenes.aquarium.height/TILE||MAP.aquarium.rows,
  ...(compactLayout?{compactLayout:true}:{}),
  ...(scaleStudy||renewal?{saveKey:'fishingAquarium_'+mapMode,legacyV3Key:'fishingAquarium_'+mapMode+'_legacy'}:mapMode==='river'?{saveKey:'fishingAquarium_riverVillage',legacyV3Key:'fishingAquarium_riverVillage_legacy'}:mapMode==='traversal'?{saveKey:'fishingAquarium_traversalPreview',legacyV3Key:'fishingAquarium_traversalPreview_legacy'}:mapMode==='village6'?{saveKey:'fishingAquarium_village6',legacyV3Key:'fishingAquarium_village6_legacy'}:mapMode?{saveKey:'fishingAquarium_mapPlay_v1',legacyV3Key:'fishingAquarium_mapPlay_legacy'}:PLAYTEST?{saveKey:'fishingAquarium_playtest_stage45',legacyV3Key:'fishingAquarium_playtest_stage45_legacy'}:{})};
const regularSaveKey=CONFIG.saveKey;
if(developerMode){
  CONFIG.saveKey='fishingAquarium_dev82:'+regularSaveKey;
  CONFIG.legacyV3Key=CONFIG.saveKey+':legacy';
  CONFIG.developerMode=true;
}
if(mapMode==='village6'||mapMode==='traversal')document.title+=' · 새 마을';
if(mapMode==='river')document.title+=' · 굽이물 마을';
if(PLAYTEST)document.title+=' · PC 플레이 테스트';
const ROOMS=window.FishingAquariumRooms;
const ROOM_GEOMETRY=ROOMS.createGeometry(CONFIG.aquariumCols,CONFIG.aquariumRows,TILE);
const roomView=()=>ROOM_GEOMETRY.view(state.aquarium.rooms);
const RULES=window.FishingAquariumRules;
const ART=window.FishingAquariumArt;
function drawExhibitFish(id,x,y,color,direction,scale=1){
  const sprite=id==='shrimp'?'shrimp':'fish';
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(-direction*scale,scale);
  const drawn=ART.draw(ctx,sprite,-14,-7,28,14);
  if(!drawn&&scale!==1)drawTinyFish(0,0,color,-1);
  ctx.restore();
  if(!drawn&&scale===1)drawTinyFish(x,y,color,direction);
}
const FISHING=window.FishingAquariumFishing;
const fishingDebug=new URLSearchParams(location.search).get('debugFishing')==='1';

const shell=document.getElementById('gameShell');
const canvas=document.getElementById('worldCanvas');
const weatherLighting=window.FishingAquariumWeatherLighting;
const weatherOptions=new URLSearchParams(location.search);
let developerWorld=null;
const gradeWeather=weatherOptions.get('worldLighting')!=='0';
const weatherTransition=weatherLighting.createTransition();
let weatherGrade=null, paintedGrade=null, paintedDarkness=null, weatherTint=null;
const visualWeather=()=>developerWorld?.activeWeather(state.weather)??state.weather;
const ctx=canvas.getContext('2d');
const fishingCanvas=document.getElementById('fishingCanvas');
const fctx=fishingCanvas.getContext('2d');
ctx.imageSmoothingEnabled=false;fctx.imageSmoothingEnabled=false;
const hud=document.getElementById('hud');
const hudScaleControl=document.getElementById('hudScale');
const HUD_SCALE_KEY='fishingAquarium_hudScale';
function applyHudScale(value){
  const scale=['1','1.25','1.5'].includes(value)?value:'1';
  hudScaleControl.value=scale;
  hud.style.setProperty('--hud-scale',scale);
}
try{applyHudScale(localStorage.getItem(HUD_SCALE_KEY));}catch{applyHudScale('1');}
hudScaleControl.addEventListener('change',()=>{
  applyHudScale(hudScaleControl.value);
  try{localStorage.setItem(HUD_SCALE_KEY,hudScaleControl.value);}catch{/* The current scale remains active. */}
});
const dom=Object.freeze({dateText:document.getElementById('dateText'),timeText:document.getElementById('timeText'),weatherText:document.getElementById('weatherText'),questTitle:document.getElementById('questTitle'),questText:document.getElementById('questText'),locationText:document.getElementById('locationText'),moneyText:document.getElementById('moneyText'),bagUsage:document.getElementById('bagUsage'),bagGrid:document.getElementById('bagGrid'),interactionHint:document.getElementById('interactionHint'),castGauge:document.getElementById('castGauge'),castFill:document.getElementById('castFill'),castMarker:document.getElementById('castMarker'),castDepthHint:document.getElementById('castDepthHint'),toast:document.getElementById('toast'),resetButton:document.getElementById('resetButton'),buildButton:document.getElementById('buildButton'),buildBar:document.getElementById('buildBar'),buildName:document.getElementById('buildName'),buildStatus:document.getElementById('buildStatus'),rotateBuild:document.getElementById('rotateBuild'),cancelBuild:document.getElementById('cancelBuild'),modalLayer:document.getElementById('modalLayer'),modalBackdrop:document.getElementById('modalBackdrop'),modalClose:document.getElementById('modalClose'),modalContent:document.getElementById('modalContent'),fishingOverlay:document.getElementById('fishingOverlay'),fishingSpecies:document.getElementById('fishingSpecies'),fishingDifficulty:document.getElementById('fishingDifficulty'),catchFill:document.getElementById('catchFill'),catchTrend:document.getElementById('catchTrend'),iceBombButton:document.getElementById('iceBombButton'),iceBombCount:document.getElementById('iceBombCount'),sceneFade:document.getElementById('sceneFade')});
const VIEW={w:1280,h:720},input={keys:new Set(),pointerDown:false,sx:0,sy:0,wx:0,wy:0},camera={x:0,y:0};
const RENDERER=window.FishingAquariumRendering.createCanvasRenderer({ctx,camera});
const w2s=RENDERER.worldToScreen,pixelText=RENDERER.pixelText,drawTinyFish=RENDERER.drawTinyFish;
const visible=(rc,p=120)=>RENDERER.visible(rc,VIEW,p);
let ui={modal:null,toast:0,lastHud:-1},cast={mode:'idle',value:0,dir:1,landing:null,depth:null,biteTimer:0,pulse:0},fishing=null,buildState={active:false,type:null,rot:0,tx:0,ty:0,valid:false},saveClock=0,visitorClock=3,uidCounter=1;

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const dist=(ax,ay,bx,by)=>Math.hypot(ax-bx,ay-by);
const rect=(x,y,w,h)=>({x,y,w,h});
const rectHit=(a,b)=>!(a.x+a.w<=b.x||a.x>=b.x+b.w||a.y+a.h<=b.y||a.y>=b.y+b.h);
const rectContains=(r,x,y,p=0)=>x>=r.x-p&&x<=r.x+r.w+p&&y>=r.y-p&&y<=r.y+r.h+p;
function circleRectHit(x,y,r,rc){const qx=clamp(x,rc.x,rc.x+rc.w),qy=clamp(y,rc.y,rc.y+rc.h);return(x-qx)**2+(y-qy)**2<r*r}
const weightedChoice=entries=>RULES.weightedChoice(entries);
function seeded(seed){let s=seed>>>0;return()=>((s=(s*1664525+1013904223)>>>0)/4294967296)}
function fmtTime(m){m=((Math.floor(m)%1440)+1440)%1440;return`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`}
const gameHour=()=>state.minute/60;
const isNight=()=>state.minute>=1200||state.minute<240;
const currentWeather=()=>WEATHER[state.weather]||WEATHER.sunny;
function sceneSize(){if(state.scene==='home')return{w:activeHome.room.width,h:activeHome.room.height};if(state.scene==='village')return{w:CONFIG.villageCols*TILE,h:CONFIG.villageRows*TILE};if(state.scene==='shop')return{w:CONFIG.shopCols*TILE,h:CONFIG.shopRows*TILE};return roomView().bounds}
function facingVec(){return state.player.dir==='up'?{x:0,y:-1}:state.player.dir==='down'?{x:0,y:1}:state.player.dir==='left'?{x:-1,y:0}:{x:1,y:0}}
const tileRect=o=>rect(o.tx*TILE,o.ty*TILE,o.tw*TILE,o.th*TILE);
function escapeHtml(s){return String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}

function defaultState(){return{version:CONFIG.saveVersion,absoluteMinutes:480,day:1,minute:480,weather:'sunny',money:0,pendingRevenue:0,lastSettlement:null,scene:'village',player:{x:editorSpawn('village').x,y:editorSpawn('village').y,dir:'right'},pendingCatch:null,shopNew:[],inventory:{capacity:9,slots:Array(9).fill(null),fish:{},items:{wideBait:0,curiosityBait:0,iceBomb:0}},equipment:{rod:'basic',bobber:'basic',bait:null,active:'iceBomb',ownedRods:{basic:1,wide:0}},codex:{},codexPage:0,aquarium:{rooms:[ROOMS.ORIGIN],displayed:{},mainTankCapacity:10,ticketPrice:5,isOpen:false,totalVisitors:0,turnedAway:0,todayVisitors:0,todayTicketRevenue:0,todaySatisfactionSum:0,reputation:0},story:{stage:0,firstTankRepaired:false,localReopening:false,busUnlocked:false},buildInventory:compactLayout?{smallTank:0,rug:0,plant:0}:{smallTank:1,rug:1,plant:2},placed:[],stats:{caught:0}}}
let state=defaultState();
const bagCatalog={fish:SPECIES,item:ITEMS,rod:RODS,bobber:BOBBERS};
const BAG=window.FishingAquariumInventory.createInventory({species:SPECIES,items:ITEMS,rods:RODS,bobbers:BOBBERS});
const speciesBagIcons={shrimp:'shrimp',snail:'bag-snail',waterBug:'bag-insect',divingBeetle:'bag-insect',
  frog:'bag-frog',salamander:'bag-newt',softshell:'bag-turtle'};
function inventoryIcon({kind,id}){
  const icon=kind==='fish'?(speciesBagIcons[id]||'fish'):kind==='item'?(id==='iceBomb'?'ice':'bait'):kind;
  return './assets/pixel/'+icon+'.png';
}
const SAVE_SYSTEM=window.FishingAquariumSaveSystem.createSaveSystem({config:CONFIG,species:SPECIES,items:ITEMS,rods:RODS,bobbers:BOBBERS,buildDefs:BUILD_DEFS,defaultState,storage:localStorage,notify:message=>showToast(message,4)});
let lastLoadReport=null;
function normalizeState(source){const normalized=SAVE_SYSTEM.normalize(source);state=normalized.state;return normalized.report}
function loadGame(){
  const loaded=SAVE_SYSTEM.load();state=loaded.state;lastLoadReport=loaded.report;
  recoverPlacements();
  const start=new URLSearchParams(location.search).get('start');
  if(editedMap&&(start==='aquarium'||start==='village'||developerMode&&start==='shop')){
    state.scene=start;
    const spawn=start==='shop'?{x:shopExit.x+shopExit.w/2,y:shopExit.y-TILE}:editorSpawn(start);
    Object.assign(state.player,spawn);
  }
  if(!isPositionFree(state.player.x,state.player.y,11)){
    const spawn=state.scene==='aquarium'?editorSpawn('aquarium'):state.scene==='shop'?{x:17*TILE,y:20*TILE}:editorSpawn('village');
    state.player.x=spawn.x;state.player.y=spawn.y;
    if(state.scene==='aquarium'&&!isPositionFree(spawn.x,spawn.y,11)){
      findSpawn: for(let y=CONFIG.aquariumRows-3;y>=2;y--)for(let x=2;x<CONFIG.aquariumCols-2;x++){
        const px=(x+.5)*TILE,py=(y+.5)*TILE;
        if(isPositionFree(px,py,11)){state.player.x=px;state.player.y=py;break findSpawn;}
      }
    }
    if(state.scene==='village'&&!isPositionFree(spawn.x,spawn.y,11)){
      findLand: for(let y=1;y<CONFIG.villageRows-1;y++)for(let x=1;x<CONFIG.villageCols-1;x++){
        const px=(x+.5)*TILE,py=(y+.5)*TILE;
        if(isPositionFree(px,py,11)){Object.assign(state.player,{x:px,y:py});break findLand;}
      }
    }
    lastLoadReport.recovered=true;lastLoadReport.issues.push('player: blocked position repaired');
  }
}
function saveGame(){return developerSession.reloading||(mapMode!=='catalog'&&SAVE_SYSTEM.save(state.scene==='home'?{...state,scene:'village',player:homeReturn}:state).ok)}

// --- Larger pond village world ------------------------------------------------
const pond={cx:70*TILE,cy:54*TILE,rx:23*TILE,ry:13*TILE};
const UPPER_LAND=[[0,9],[2,5],[8,3],[17,3],[24,2],[34,4],[40,7],[42,11],[41,18],[36,22],[33,22],[33,26],[29,26],[29,23],[22,23],[16,25],[8,23],[3,19]];
const LOWER_LAND=[[28,32],[38,30],[50,32],[62,30],[76,31],[90,29],[102,33],[108,40],[106,49],[109,58],[104,66],[94,70],[82,69],[70,71],[57,68],[44,71],[30,69],[18,66],[11,59],[9,49],[12,40],[19,35]];
function pointInPoly(tx,ty,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1],cross=((yi>ty)!=(yj>ty))&&(tx<(xj-xi)*(ty-yi)/(yj-yi||1e-9)+xi);if(cross)inside=!inside}return inside}
function isVillageLandPoint(x,y){if(villageEdit?.blank)return x>=0&&y>=0&&x<villageEdit.width&&y<villageEdit.height;if(tileAt(x,y))return true;const tx=x/TILE,ty=y/TILE;return pointInPoly(tx,ty,UPPER_LAND)||pointInPoly(tx,ty,LOWER_LAND)||(tx>=29&&tx<=33&&ty>=20&&ty<=35)}
function playerFitsVillageLand(x,y,r=14){const d=r*.7;return [[0,0],[r,0],[-r,0],[0,r],[0,-r],[d,d],[d,-d],[-d,d],[-d,-d]].every(([ox,oy])=>isVillageLandPoint(x+ox,y+oy))}
const buildings=[
{id:'aquarium',tx:17,ty:8,tw:12,th:8,label:'낡은 아쿠아리움',kind:'aquarium',roof:'#66766d',wall:'#d4bf92',sign:'AQUARIUM'},
{id:'shop',tx:39,ty:32,tw:9,th:7,label:'마르코 상점',kind:'shop',roof:'#a85c55',wall:'#e0bd76',sign:'연못 상점'},
{id:'workshop',tx:57,ty:31,tw:10,th:7,label:'브루노 작업장',kind:'workshop',roof:'#765a48',wall:'#c99a65',sign:'수리 작업장'},
{id:'homeA',tx:82,ty:32,tw:8,th:7,label:'로한의 집',kind:'home',roof:'#855d52',wall:'#dfbc7e',sign:''},
{id:'homeB',tx:98,ty:46,tw:8,th:7,label:'연못마을 주택',kind:'home',roof:'#8e625b',wall:'#d9b67b',sign:''},
{id:'homeC',tx:15,ty:47,tw:8,th:7,label:'연못마을 주택',kind:'home',roof:'#796457',wall:'#dec18a',sign:''},
{id:'homeD',tx:27,ty:59,tw:8,th:7,label:'연못마을 주택',kind:'home',roof:'#8a6556',wall:'#d7b67f',sign:''}
];
const busShelter=rect(4*TILE,11*TILE,5*TILE,2.4*TILE);
const rocks=[rect(20*TILE,55*TILE,1.5*TILE,1.3*TILE),rect(96*TILE,60*TILE,1.7*TILE,1.5*TILE),rect(42*TILE,66*TILE,1.3*TILE,1.2*TILE),rect(89*TILE,67*TILE,1.5*TILE,1.2*TILE),rect(103*TILE,39*TILE,1.5*TILE,1.4*TILE)];
const roadTiles=new Set(),pathTiles=new Set();
const addRoadTile=(x,y)=>roadTiles.add(`${x},${y}`),addPathTile=(x,y)=>pathTiles.add(`${x},${y}`);
function addRoadH(x1,x2,y,w=2){for(let x=Math.min(x1,x2);x<=Math.max(x1,x2);x++)for(let o=0;o<w;o++)addRoadTile(x,y+o)}
function addH(x1,x2,y,w=3){for(let x=Math.min(x1,x2);x<=Math.max(x1,x2);x++)for(let o=-Math.floor(w/2);o<=Math.floor(w/2);o++)addPathTile(x,y+o)}
function addV(y1,y2,x,w=3){for(let y=Math.min(y1,y2);y<=Math.max(y1,y2);y++)for(let o=-Math.floor(w/2);o<=Math.floor(w/2);o++)addPathTile(x+o,y)}
// Rural road above the bus stop. It bends by grid cells so it still belongs to the tile map.
addRoadH(0,111,7,2);addRoadH(4,10,9,3);
// Upper walking route: bus stop -> aquarium entrance -> narrow stair descent.
addV(14,18,7,3);addH(7,23,18,3);addV(16,20,23,3);addH(23,31,20,3);addV(20,40,31,3);
// Lower village routes, all aligned to tile coordinates.
addV(35,66,31,5);addH(31,102,40,5);addV(38,40,43,3);addV(38,40,62,3);addV(39,40,86,3);addH(19,31,54,3);addV(52,54,19,3);addV(40,53,102,3);addH(99,102,53,3);addH(92,102,58,3);addV(53,58,99,3);
const conifers=(()=>{
  const out=[];
  const fill=(x1,x2,y1,y2,dx,dy,phase)=>{
    let row=0;
    for(let ty=y1;ty<=y2;ty+=dy,row++){
      const shift=(row%2)*dx*.45;
      for(let tx=x1+shift;tx<=x2;tx+=dx){
        const wobbleX=Math.sin((tx*6.4+ty*3.7+phase))*.08;
        const wobbleY=Math.cos((tx*3.9-ty*5.1+phase))*.08;
        const size=.98+((Math.sin(tx*2.1+ty*1.6+phase)+1)*.5)*.30;
        out.push({tx:tx+wobbleX,ty:ty+wobbleY,s:size});
      }
    }
  };
  fill(21.8,28.4,21.5,36.4,.88,.92,.4);
  fill(34.1,41.8,21.5,36.4,.88,.92,2.2);
  return out;
})();
const darkForest=(()=>{
  const out=[];
  let row=0;
  for(let ty=-1.0;ty<=CONFIG.villageRows+2;ty+=.92,row++){
    const shift=(row%2)*.46;
    for(let tx=-1.2+shift;tx<=CONFIG.villageCols+1.5;tx+=.92){
      const x=tx*TILE,y=ty*TILE;
      if(isVillageLandPoint(x,y))continue;
      const wave=(Math.sin(tx*1.87+ty*2.31)+1)*.5;
      const size=1.38+wave*.30;
      out.push({
        tx:tx+Math.sin(tx*5.1+ty*1.3)*.08,
        ty:ty+Math.cos(ty*4.6-tx*1.1)*.08,
        s:size
      });
    }
  }
  return out;
})();
const decoRand=seeded(2219451);
const grassTufts=Array.from({length:520},()=>({x:decoRand()*CONFIG.villageCols*TILE,y:decoRand()*CONFIG.villageRows*TILE,t:decoRand()}));
const flowerPatches=Array.from({length:120},()=>({x:decoRand()*CONFIG.villageCols*TILE,y:(6+decoRand()*(CONFIG.villageRows-8))*TILE,c:decoRand()>.5?'#f2b7c7':'#d9b1e5'}));
const trees=Array.from({length:62},(_,i)=>({x:(3+decoRand()*(CONFIG.villageCols-6))*TILE,y:(5+decoRand()*(CONFIG.villageRows-7))*TILE,blossom:i%3!==0,s:.85+(i%5)*.05})).filter(t=>pondNormRaw(t.x,t.y)>1.12&&!buildings.some(b=>rectContains(tileRect(b),t.x,t.y,50))&&!pathTiles.has(`${Math.floor(t.x/TILE)},${Math.floor(t.y/TILE)}`)&&!roadTiles.has(`${Math.floor(t.x/TILE)},${Math.floor(t.y/TILE)}`));
function pondNormRaw(x,y){return MAP.pondDistance(pond,x,y)}
const pondNorm=pondNormRaw;
function getWaterDepth(x,y){if(state.scene!=='village')return null;const tile=tileAt(x,y);if(tile)return wet(tile)?tile:null;return noOriginalPond()?null:MAP.pondDepth(pond,x,y)}
const shoreRand=seeded(913731);
const shoreReeds=Array.from({length:58},()=>{const a=shoreRand()*Math.PI*2,sc=pondBoundaryScale(a)*(.94+shoreRand()*.045);return{x:pond.cx+Math.cos(a)*pond.rx*sc,y:pond.cy+Math.sin(a)*pond.ry*sc,h:8+shoreRand()*12}});
const shoreStones=Array.from({length:31},()=>{const a=shoreRand()*Math.PI*2,sc=pondBoundaryScale(a)*(1.005+shoreRand()*.035);return{x:pond.cx+Math.cos(a)*pond.rx*sc,y:pond.cy+Math.sin(a)*pond.ry*sc,s:5+shoreRand()*9}});
const lilyPads=Array.from({length:23},()=>{const a=shoreRand()*Math.PI*2,rr=.15+shoreRand()*.78,sc=pondBoundaryScale(a)*rr;return{x:pond.cx+Math.cos(a)*pond.rx*sc,y:pond.cy+Math.sin(a)*pond.ry*sc,s:5+shoreRand()*7,flower:shoreRand()>.72}});
function sampleBlocked(x,y,r,blocked){
  const d=r*.72;
  return [[0,0],[r,0],[-r,0],[0,r],[0,-r],[d,d],[d,-d],[-d,d],[-d,-d]].some(([ox,oy])=>blocked(x+ox,y+oy));
}
function crossingAt(x,y){return traversalGrid?.crossings.has(Math.floor(x/TILE)+','+Math.floor(y/TILE));}
function villageObstacle(x,y,r){return customSolid('village',x,y,r);}
function isSolidVillage(x,y,r=10){
  const z=sceneSize();
  if(x-r<0||y-r<0||x+r>z.w||y+r>z.h||!playerFitsVillageLand(x,y,Math.max(12,r)))return true;
  const waterRadius=traversalGrid?.nearPassage(x,y)?Math.max(11,r):Math.max(17,r);
  if(sampleBlocked(x,y,waterRadius,(a,b)=>waterBlocks(a,b)&&!crossingAt(a,b)))return true;
  if(traversalGrid&&sampleBlocked(x,y,r,(a,b)=>TRAVERSAL.boundary(villageEdit.terrain?.[Math.floor(a/TILE)+','+Math.floor(b/TILE)])&&!crossingAt(a,b)))return true;
  return villageObstacle(x,y,r);
}
function passageStep(x,y,tx,ty){
  return !traversalGrid||traversalGrid.canStep(Math.floor(x/TILE),Math.floor(y/TILE),Math.floor(tx/TILE),Math.floor(ty/TILE));
}


// --- Aquarium interior --------------------------------------------------------
const worldBox=b=>rect(b.x*TILE,b.y*TILE,b.w*TILE,b.h*TILE);
const layout=compactLayout?MAP.compactAquarium:MAP.aquarium;
const aquariumTank=worldBox(layout.tank),aquariumExit=worldBox(layout.exit);
// The compact doorway is painted on the wall band. Its walkable threshold
// starts on the last strip of floor before the player meets the wall.
const aquariumExitTrigger=compactLayout?{...aquariumExit,y:aquariumExit.y-TILE/2,h:aquariumExit.h+TILE/2}:aquariumExit;
const entrance=compactLayout?worldBox({x:3,y:12,w:3,h:4}):rect(4*TILE,21*TILE,4*TILE,3*TILE);
const aquariumReserved=[aquariumTank,aquariumExit,entrance];
if(compactLayout)aquariumReserved.push(worldBox({x:4,y:10,w:13,h:3}));
let placementRevision=0;
const activePlacements=()=>state.placed.filter(p=>!p.stored);
function aquariumFixtures(){
  return customObjects.aquarium.map(worldCollision).filter(Boolean);
}
function placementFits(rc,ground=false){
  const {wall,w,h,locate}=ROOM_GEOMETRY;
  const room=locate(rc.x,rc.y),x=room.x*w,y=room.y*h,view=roomView();
  const home=!room.x&&!room.y;
  if((!compactLayout&&!home)||!view.owns(room.x,room.y))return false;
  return rc.x>=x+wall&&rc.y>=y+wall&&rc.x+rc.w<=x+w-wall&&rc.y+rc.h<=y+h-wall&&
    (!home||!(ground?[aquariumTank,...aquariumFixtures()]:[...aquariumReserved,...aquariumFixtures()])
      .some(box=>rectHit(rc,box)))&&
    (ground||!view.doors(room,3*TILE).some(box=>rectHit(rc,box)));
}
function roomDoorBlocked(room){
  const before=roomView();
  const view=ROOM_GEOMETRY.view([...state.aquarium.rooms,room]);
  const obstacles=[...activePlacements().filter(item=>BUILD_DEFS[item.type].solid).map(placedRect),
    aquariumTank,...staticShapes.aquarium];
  return view.doors(room).some(door=>{
    if(!before.owns(room.x+door.dx,room.y+door.dy))return false;
    // Only the existing neighbor can already contain objects.
    const neighbor={x:room.x+door.dx,y:room.y+door.dy};
    const opening=view.doors(neighbor,3*TILE).find(side=>side.dx===-door.dx&&side.dy===-door.dy);
    return opening&&obstacles.some(box=>rectHit(opening,box));
  });
}
function recoverPlacements(){
  const preferredRooms=new Map();
  const savedSize=state.aquarium.layoutSize;
  const migrated=compactLayout&&(savedSize?.[0]!==layout.cols||savedSize?.[1]!==layout.rows);
  if(migrated){
    state.aquarium.layoutSize=[layout.cols,layout.rows];
    lastLoadReport.migrated=lastLoadReport.source!=='default';
    const old=ROOMS.createGeometry(...(savedSize||[46,27]));
    for(const item of state.placed){
      if(item.stored)continue;
      const room=old.locate(item.tx*TILE,item.ty*TILE);
      item.tx+=room.x*(CONFIG.aquariumCols-old.w/TILE);
      item.ty+=room.y*(CONFIG.aquariumRows-old.h/TILE);
      preferredRooms.set(item,room);
    }
    if(state.scene==='aquarium'){
      const room=old.locate(state.player.x,state.player.y);
      if(roomView().owns(room.x,room.y)){
        state.player.x=room.x*ROOM_GEOMETRY.w+(state.player.x-room.x*old.w)*ROOM_GEOMETRY.w/old.w;
        state.player.y=room.y*ROOM_GEOMETRY.h+(state.player.y-room.y*old.h)*ROOM_GEOMETRY.h/old.h;
        if(!isPositionFree(state.player.x,state.player.y,11)){
          const point=findRoomLanding(room);
          if(point)Object.assign(state.player,point);
        }
      }
    }
  }
  const occupied=[], needsSpace=[];
  for(const item of state.placed){
    if(item.stored)continue;
    const box=placedRect(item);
    const expected=preferredRooms.get(item),actual=ROOM_GEOMETRY.locate(box.x,box.y);
    const sameRoom=!expected||(expected.x===actual.x&&expected.y===actual.y);
    if(sameRoom&&placementFits(box,BUILD_DEFS[item.type].ground)&&
      !occupied.some(other=>placementOverlap(item.type,box,other.type,other.box)))occupied.push({type:item.type,box});
    else needsSpace.push(item);
  }
  for(const item of needsSpace){
    let target=null;
    const preferred=preferredRooms.get(item)||ROOM_GEOMETRY.locate(item.tx*TILE,item.ty*TILE);
    const rooms=compactLayout?state.aquarium.rooms:[ROOMS.ORIGIN];
    const priority=preferred?rooms.find(room=>room.x===preferred.x&&room.y===preferred.y):null;
    findSpot: for(const room of priority?[priority,...rooms.filter(room=>room!==priority)]:rooms){
      for(let ty=2;ty<CONFIG.aquariumRows-2;ty++)for(let tx=2;tx<CONFIG.aquariumCols-2;tx++){
        const point={tx:tx+room.x*CONFIG.aquariumCols,ty:ty+room.y*CONFIG.aquariumRows};
        const box=placedRect({...item,...point});
        if(placementFits(box,BUILD_DEFS[item.type].ground)&&
          !occupied.some(other=>placementOverlap(item.type,box,other.type,other.box))){
          target=point;occupied.push({type:item.type,box});break findSpot;
        }
      }
    }
    if(target)Object.assign(item,target);
    else item.stored=true;
    lastLoadReport.recovered=true;
    lastLoadReport.issues.push(target?'aquarium: placement relocated':'aquarium: placement stored');
  }
  if(compactLayout&&state.scene==='aquarium'&&!isPositionFree(state.player.x,state.player.y,11)){
    const point=findRoomLanding(ROOM_GEOMETRY.locate(state.player.x,state.player.y));
    if(point)Object.assign(state.player,point);
  }
}
function findRoomLanding(room){
  if(!roomView().owns(room.x,room.y))return null;
  const {w,h}=ROOM_GEOMETRY;
  for(let ty=CONFIG.aquariumRows-3;ty>=2;ty--)for(let tx=2;tx<CONFIG.aquariumCols-2;tx++){
    const x=room.x*w+(tx+.5)*TILE,y=room.y*h+(ty+.5)*TILE;
    if(isPositionFree(x,y,11))return {x,y};
  }
  return null;
}
function placedRect(p){const d=BUILD_DEFS[p.type];if(!d)return rect(0,0,0,0);const swap=(p.rot||0)%2===1;return rect(p.tx*TILE,p.ty*TILE,(swap?d.th:d.tw)*TILE,(swap?d.tw:d.th)*TILE)}
function isSolidAquarium(x,y,r=10){
  if(!roomView().permits(x,y,r))return true;
  if(customSolid('aquarium',x,y,r)||hitsEdited(aquariumTank,x,y,r,aquariumTank))return true;
  return state.placed.some(item=>!item.stored&&BUILD_DEFS[item.type]?.solid&&circleRectHit(x,y,r,placedRect(item)));
}
function placementOverlap(type, box, otherType, otherBox){
  const d=BUILD_DEFS[type],other=BUILD_DEFS[otherType];
  if(d.ground!==other.ground&&!d.capacity&&!other.capacity)return false;
  return rectHit(box,otherBox);
}
const tilePoint=(x,y)=>({x:Math.floor(x/TILE),y:Math.floor(y/TILE)});
const tileCenter=({x,y})=>({x:(x+.5)*TILE,y:(y+.5)*TILE});
function aquariumPathMap(room, source, candidate){
  const {w,h}=ROOM_GEOMETRY,view=roomView();
  const x=room.x*w/TILE,y=room.y*h/TILE;
  const bounds={minX:x,minY:y,maxX:x+w/TILE-1,maxY:y+h/TILE-1};
  const solids=activePlacements().filter(item=>item!==source&&BUILD_DEFS[item.type].solid).map(placedRect);
  if(candidate)solids.push(candidate);
  const open=(tx,ty)=>{
    const point=tileCenter({x:tx,y:ty});
    return view.permits(point.x,point.y,11)&&!customSolid('aquarium',point.x,point.y,11)&&
      !hitsEdited(aquariumTank,point.x,point.y,11,aquariumTank)&&
      !solids.some(box=>circleRectHit(point.x,point.y,11,box));
  };
  return {bounds,view,open};
}
function keepsAquariumRoutes(box,source){
  const room=ROOM_GEOMETRY.locate(box.x,box.y);
  const {bounds,view,open}=aquariumPathMap(room,source,box);
  const anchors=view.doors(room,3*TILE).map(door=>tilePoint(door.x+door.w/2,door.y+door.h/2));
  if(!room.x&&!room.y){
    anchors.push(tilePoint(layout.spawn.x*TILE,layout.spawn.y*TILE),
      tilePoint(aquariumTank.x+aquariumTank.w/2,aquariumTank.y+aquariumTank.h+TILE));
  }
  const here=ROOM_GEOMETRY.locate(state.player.x,state.player.y);
  if(here.x===room.x&&here.y===room.y){
    const playerTile=tilePoint(state.player.x,state.player.y);
    if(open(playerTile.x,playerTile.y))anchors.push(playerTile);
  }
  if(anchors.length<2)return true;
  const reached=FURNITURE.paths(anchors[0],bounds,open);
  return anchors.every(({x,y})=>reached.has(x+','+y));
}
function canPlace(type,tx,ty,rot=0,source){
  const d=BUILD_DEFS[type];
  if(state.scene!=='aquarium'||!d)return false;
  const box=placedRect({type,tx,ty,rot});
  if(!placementFits(box,d.ground)||activePlacements().some(item=>item!==source&&
    placementOverlap(type,box,item.type,placedRect(item))))return false;
  if(!d.solid)return true;
  if(circleRectHit(state.player.x,state.player.y,11,box)||
    visualVisitors.some(visitor=>circleRectHit(visitor.x,visitor.y,9,box)))return false;
  return !compactLayout||keepsAquariumRoutes(box,source);
}

// --- Marco's actual shop interior --------------------------------------------
const shopCounter=rect(8*TILE,7*TILE,18*TILE,2*TILE),shopServiceZone=rect(9*TILE,9*TILE,16*TILE,2.35*TILE),shopExit=rect(15*TILE,21*TILE,4*TILE,2*TILE);
const shopShelves=[rect(4*TILE,4*TILE,3*TILE,9*TILE),rect(27*TILE,4*TILE,3*TILE,9*TILE),rect(5*TILE,15*TILE,7*TILE,2*TILE),rect(22*TILE,15*TILE,7*TILE,2*TILE)];
const shopMarco={id:'marco',name:'마르코',x:17*TILE,y:6*TILE,dir:'down',style:{hair:'#4a392c',body:'#4f7568',accent:'#d4b865',skin:'#d5a374'}};
function isSolidShop(x,y,r=10){const s=sceneSize();if(x-r<2*TILE||y-r<2*TILE||x+r>s.w-2*TILE||y+r>s.h-2*TILE)return true;if(customSolid('shop',x,y,r)||hitsEdited(shopCounter,x,y,r,shopCounter))return true;if(shopShelves.some(a=>hitsEdited(a,x,y,r,a)))return true;return false}
function isPositionFree(x,y,r=10){if(state.scene==='home'){const {width,height}=activeHome.room;return x-r>=24&&y-r>=24&&x+r<=width-24&&y+r<=height-24&&!homeIndexes.get(activeHome.room).blocked(x,y,r);}return state.scene==='village'?!isSolidVillage(x,y,r):state.scene==='shop'?!isSolidShop(x,y,r):!isSolidAquarium(x,y,r)}

// --- Village NPCs (Marco is intentionally NOT outside anymore) ----------------
const npcDefs=[
{id:'rohan',name:'로한',x:45*TILE,y:52*TILE,style:{hair:'#3a332e',body:'#315863',accent:'#31444b',skin:'#d5a37b'},speed:46},
{id:'yotri',name:'요트리',x:96*TILE,y:55*TILE,style:{hair:'#453553',body:'#7b638e',accent:'#d8a8c4',skin:'#e1b08e'},speed:50},
{id:'luka',name:'루카',x:10*TILE,y:15*TILE,style:{hair:'#6b4a2f',body:'#4d78a3',accent:'#efd185',skin:'#e3ad80'},speed:53},
{id:'bruno',name:'브루노',x:62*TILE,y:40*TILE,style:{hair:'#57443a',body:'#846541',accent:'#9ca29d',skin:'#d1a078'},speed:44},
{id:'resident1',name:'주민',x:37*TILE,y:41*TILE,style:{hair:'#503a35',body:'#6c8872',accent:'#d6bd75',skin:'#daa87c'},speed:42},
{id:'resident2',name:'주민',x:96*TILE,y:41*TILE,style:{hair:'#3c3b45',body:'#9b715e',accent:'#d7a8a2',skin:'#dba67d'},speed:46},
{id:'resident3',name:'주민',x:31*TILE,y:57*TILE,style:{hair:'#5d4939',body:'#7891a5',accent:'#c7b56d',skin:'#d9a57d'},speed:44}
],npcs=npcDefs.map(d=>({...d,path:[],pathIndex:0,repath:Math.random()*2,dir:'down',moving:false}));
const tileKey=(x,y)=>`${x},${y}`;
const npcCellCache=new Map(),npcEdgeCache=new Map();
function npcBlocked(tx,ty){
  if(tx<0||ty<0||tx>=CONFIG.villageCols||ty>=CONFIG.villageRows)return true;
  const key=tileKey(tx,ty);
  if(!npcCellCache.has(key))npcCellCache.set(key,isSolidVillage((tx+.5)*TILE,(ty+.5)*TILE,6));
  return npcCellCache.get(key);
}
function npcEdgeOpen(x,y,nx,ny){
  if(!passageStep((x+.5)*TILE,(y+.5)*TILE,(nx+.5)*TILE,(ny+.5)*TILE))return false;
  const first=tileKey(x,y),second=tileKey(nx,ny),key=first<second?first+';'+second:second+';'+first;
  if(!npcEdgeCache.has(key)){
    npcEdgeCache.set(key,[.25,.5,.75].every(t=>!isSolidVillage((x+.5+(nx-x)*t)*TILE,(y+.5+(ny-y)*t)*TILE,6)));
  }
  return npcEdgeCache.get(key);
}
function nearbyNpcCell(tx,ty){
  for(let r=0;r<=3;r++)for(let y=ty-r;y<=ty+r;y++)for(let x=tx-r;x<=tx+r;x++){
    if(Math.max(Math.abs(x-tx),Math.abs(y-ty))===r&&!npcBlocked(x,y))return {x,y};
  }
  return null;
}
function findPath(sx,sy,ex,ey,max=2600){const start={x:Math.floor(sx/TILE),y:Math.floor(sy/TILE)},end=nearbyNpcCell(Math.floor(ex/TILE),Math.floor(ey/TILE));if(!end)return[];const open=[{...start,g:0,f:Math.abs(end.x-start.x)+Math.abs(end.y-start.y)}],came=new Map(),score=new Map([[tileKey(start.x,start.y),0]]);let visited=0;while(open.length&&visited++<max){open.sort((a,b)=>a.f-b.f);const c=open.shift();if(c.x===end.x&&c.y===end.y){const out=[];let n={x:end.x,y:end.y};while(n.x!==start.x||n.y!==start.y){out.push({x:(n.x+.5)*TILE,y:(n.y+.5)*TILE});const p=came.get(tileKey(n.x,n.y));if(!p)break;n=p}return out.reverse()}for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=c.x+dx,ny=c.y+dy;if(npcBlocked(nx,ny)||!npcEdgeOpen(c.x,c.y,nx,ny))continue;const ng=c.g+1,k=tileKey(nx,ny);if(ng>=(score.get(k)??Infinity))continue;score.set(k,ng);came.set(k,{x:c.x,y:c.y});open.push({x:nx,y:ny,g:ng,f:ng+Math.abs(end.x-nx)+Math.abs(end.y-ny)})}}return[]}
function npcTarget(n){
  if(villageEdit?.blank&&!n.editorPath?.length)return{x:n.x,y:n.y};
  if(n.editorPath?.length){
    let i=n.editorWaypoint||0;
    if(dist(n.x,n.y,n.editorPath[i].x,n.editorPath[i].y)<24)i=(i+1)%n.editorPath.length;
    n.editorWaypoint=i;
    return n.editorPath[i];
  }
  const schedule=MAP.npcSchedules[n.id];
  if(!schedule)return{x:n.x,y:n.y};
  const hour=gameHour();
  const [x,y]=hour>=schedule.hours[0]&&hour<schedule.hours[1]?schedule.inside:schedule.outside;
  return{x:x*TILE,y:y*TILE};
}
function updateNpcs(dt){if(state.scene!=='village'||ui.modal||fishing)return;for(const n of npcs){if(developerSession.pausedNpcs.has(n.id))continue;n.repath-=dt;if(n.repath<=0){n.repath=4+Math.random()*2;const t=npcTarget(n);if(t&&Number.isFinite(t.x)&&Number.isFinite(t.y)&&dist(n.x,n.y,t.x,t.y)>22){n.path=findPath(n.x,n.y,t.x,t.y);
      const cx=(Math.floor(n.x/TILE)+.5)*TILE,cy=(Math.floor(n.y/TILE)+.5)*TILE;
      if(n.path.length&&!isSolidVillage(cx,cy,6)&&[.25,.5,.75].every(f=>!isSolidVillage(n.x+(cx-n.x)*f,n.y+(cy-n.y)*f,6)))n.path.unshift({x:cx,y:cy});
      n.pathIndex=0}}const p=n.path[n.pathIndex];if(!p){n.moving=false;continue}const dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy);if(d<3){n.pathIndex++;n.moving=false;continue}n.moving=true;if(Math.abs(dx)>Math.abs(dy))n.dir=dx<0?'left':'right';else n.dir=dy<0?'up':'down';const sp=Math.min(d,n.speed*dt),nx=n.x+dx/d*sp,ny=n.y+dy/d*sp;if(!passageStep(n.x,n.y,nx,ny)||isSolidVillage(nx,ny,6)){n.path=[];n.repath=Math.min(n.repath,.35);n.moving=false;continue}n.x=nx;n.y=ny}}

// --- Economy / inventory / time ----------------------------------------------
const itemCount=id=>BAG.count(state,'item',id);
const uniqueStacks=()=>state.inventory.slots.filter(Boolean).length;
const addFish=(id,q=1)=>BAG.add(state,'fish',id,q);
const removeItem=(id,q=1)=>BAG.remove(state,'item',id,q);
const fishSize=id=>RULES.fishSize(id);
function recordCatch(id,size){
  const result=window.FishingAquariumCodex.recordCatch(state.codex[id],size,state.day);
  state.codex[id]=result.entry;
  state.stats.caught++;
  return result.record;
}
const displayedTotal=RULES.displayedTotal;
const reputation=()=>RULES.reputation(state.aquarium.displayed,state.placed);
const chooseWeather=()=>RULES.chooseWeather();
const recommendedTicket=()=>RULES.recommendedTicket(reputation());
const acceptance=()=>RULES.acceptance(state.aquarium.ticketPrice,reputation());
let settlementRetry=0;
function setClockCoordinates(newAbs){
  state.absoluteMinutes=newAbs;
  state.day=Math.floor(newAbs/1440)+1;
  state.minute=newAbs%1440;
}
function setAbsoluteMinutes(newAbs){
  const oldIndex=Math.floor((state.absoluteMinutes-240)/1440),newIndex=Math.floor((newAbs-240)/1440);
  if(newIndex<=oldIndex||newIndex<=Math.max(state.settlementIndex??-1,state.developerSettlementIndex??-1)){
    setClockCoordinates(newAbs);return true;
  }
  if(performance.now()<settlementRetry)return false;
  const a=state.aquarium,base=a.todayTicketRevenue,vis=a.todayVisitors;
  const {average,rate,net}=VISITORS.revenue(base,a.visitStats);
  const day=Math.floor(newAbs/1440)+1;
  const result={day:Math.max(1,day-1),visitors:vis,ticketPrice:a.ticketPrice,revenue:base,
    expenses:0,net,avgSatisfaction:average??(vis?Math.round(a.todaySatisfactionSum/vis):0),
    completed:a.visitStats?.count||0,rate};
  const next={...state,absoluteMinutes:newAbs,day,minute:newAbs%1440,weather:chooseWeather(),
    settlementIndex:newIndex,...(developerMode?{developerSettlementIndex:newIndex}:{}),
    money:state.money+net,pendingRevenue:Math.max(0,state.pendingRevenue-base),lastSettlement:result,
    aquarium:{...a,todayVisitors:0,todayTicketRevenue:0,todaySatisfactionSum:0,visitStats:VISITORS.empty()}};
  const snapshot=state.scene==='home'?{...next,scene:'village',player:homeReturn}:next;
  if(mapMode!=='catalog'&&!SAVE_SYSTEM.save(snapshot).ok){settlementRetry=performance.now()+1500;return false;}
  state=next;
  if(vis||base)openSettlement(result);
  showToast(`새로운 아침 · ${currentWeather().icon} ${currentWeather().name}`);
  return true;
}

const advanceTime=realSec=>setAbsoluteMinutes(state.absoluteMinutes+realSec*CONFIG.gameMinutesPerRealSecond);
function skipToHour(hour){const cur=state.absoluteMinutes;let target=Math.floor(cur/1440)*1440+hour*60;if(target<=cur)target+=1440;setAbsoluteMinutes(target);saveGame()}
const aquariumOpenHours=()=>state.minute>=420&&state.minute<1140;
const visualVisitors=[];
let visitorConversation=null;
const visitorLimit=10, visitorSpeed=82;
let visitorSerial=0, visitorNavigation=null;
const visitorFailures=[];
const visitorKey=({x,y})=>x+','+y;
const visitorExit=()=>tilePoint(layout.spawn.x*TILE,layout.spawn.y*TILE);

function visitNavigation(){
  if(visitorNavigation?.revision===placementRevision&&visitorNavigation.rooms===state.aquarium.rooms)return visitorNavigation;
  const view=roomView(), bounds=view.bounds, memo=new Map();
  const solids=activePlacements().filter(item=>BUILD_DEFS[item.type].solid).map(placedRect);
  const free=(x,y)=>view.permits(x,y,8)&&!customSolid('aquarium',x,y,8)&&
    !hitsEdited(aquariumTank,x,y,8,aquariumTank)&&!solids.some(box=>circleRectHit(x,y,8,box));
  const open=(x,y)=>{
    const key=x+','+y;
    if(!memo.has(key))memo.set(key,free((x+.5)*TILE,(y+.5)*TILE));
    return memo.get(key);
  };
  const edge=(x,y,nx,ny)=>free((x+nx+1)*TILE/2,(y+ny+1)*TILE/2);
  visitorNavigation={revision:placementRevision,rooms:state.aquarium.rooms,open,edge,
    viewpoints:new Map(),bounds:{minX:bounds.x/TILE,minY:bounds.y/TILE,maxX:(bounds.x+bounds.w)/TILE-1,maxY:(bounds.y+bounds.h)/TILE-1}};
  return visitorNavigation;
}

function visitorExhibits(){
  const decor=new Map(), exhibits=[];
  for(const item of activePlacements()){
    const box=placedRect(item), room=visitorKey(ROOM_GEOMETRY.locate(box.x,box.y));
    if(BUILD_DEFS[item.type].capacity)exhibits.push({id:item.uid,box,room,fish:item.fish});
    else{
      if(!decor.has(room))decor.set(room,new Set());
      decor.get(room).add(item.type);
    }
  }
  return [{id:'main',box:aquariumTank,room:'0,0',fish:state.aquarium.displayed},...exhibits].map(exhibit=>({
    ...exhibit,species:Object.keys(exhibit.fish||{}).filter(id=>exhibit.fish[id]>0&&Object.hasOwn(SPECIES,id)),
    decor:decor.get(exhibit.room)?.size||0
  }));
}

function viewingPositions(exhibit){
  const {box,room}=exhibit, {open,viewpoints}=visitNavigation();
  if(viewpoints.has(exhibit.id))return viewpoints.get(exhibit.id);
  const start=tilePoint(box.x,box.y),end=tilePoint(box.x+box.w-1,box.y+box.h-1);
  const doors=roomView().doors(ROOM_GEOMETRY.locate(box.x,box.y),2*TILE);
  const points=[];
  const consider=(x,y)=>{
    const point=tileCenter({x,y});
    if(visitorKey(ROOM_GEOMETRY.locate(point.x,point.y))===room&&open(x,y)&&
      visitorKey(visitorExit())!==visitorKey({x,y})&&
      !doors.some(door=>rectContains(door,point.x,point.y)))points.push({x,y});
  };
  for(let x=start.x;x<=end.x;x++){consider(x,end.y+1);consider(x,start.y-1);}
  for(let y=start.y;y<=end.y;y++){consider(start.x-1,y);consider(end.x+1,y);}
  viewpoints.set(exhibit.id,points);
  return points;
}

function visitorPath(trace,point){
  const path=[];
  for(let step=point;step;step=trace.get(visitorKey(step)))path.push(tileCenter(step));
  return path.reverse();
}
function visitorLog(visitor, reason){
  visitorFailures.push(visitor.id+' · '+reason);
  if(visitorFailures.length>12)visitorFailures.shift();
}

function finishVisitor(visitor){
  if(visitor.score!=null)return;
  visitor.score=VISITORS.satisfaction(visitor.memory);
  if(visitor.period!==Math.floor((state.absoluteMinutes-240)/1440))return;
  const stats=state.aquarium.visitStats??VISITORS.empty();
  state.aquarium.visitStats={count:stats.count+1,sum:stats.sum+visitor.score,
    tickets:stats.tickets+visitor.ticket,comment:VISITORS.comment(visitor.score)};
}
function planVisitor(visitor, leaving=false){
  const nav=visitNavigation(), tile=tilePoint(visitor.x,visitor.y);
  const exit=visitorExit();
  const trace=FURNITURE.paths(tile,nav.bounds,nav.open,leaving?exit:undefined,nav.edge,12000);
  visitor.nav=nav;
  if(leaving){
    visitor.phase='leaving';visitor.goal=null;
    if(trace.has(visitorKey(exit)))visitor.path=visitorPath(trace,exit);
    else{visitorLog(visitor,'출입구 경로를 찾을 수 없음');visitor.phase='exiting';}
    return;
  }
  const occupied=new Set(visualVisitors.filter(other=>other!==visitor&&other.goal).map(other=>visitorKey(other.goal.point)));
  const profile=visitor.profile;
  let best=-Infinity, goal=null;
  const exhibits=visitorExhibits();
  for(const exhibit of exhibits){
    if(!exhibit.species.length||visitor.memory.exhibits.has(exhibit.id))continue;
    for(const point of viewingPositions(exhibit)){
      const key=visitorKey(point);
      if(!trace.has(key)||occupied.has(key))continue;
      const diversity=exhibit.species.filter(id=>!visitor.memory.species.has(id)).length;
      const score=diversity*profile.diversity+exhibit.species.filter(id=>SPECIES[id].rarity==='고급').length*profile.rare+
        Math.min(4,exhibit.decor)*profile.decor+(exhibit.room==='0,0'?0:profile.expansion)+
        (exhibit.species.includes(visitor.preferred)?4:0)+
        (exhibit.id==='main'&&point.y*TILE>=exhibit.box.y+exhibit.box.h?
          18-Math.abs(point.x-(exhibit.box.x+exhibit.box.w*.40)/TILE)*2:0)-.75*(Math.abs(point.x-tile.x)+Math.abs(point.y-tile.y));
      if(score>best){best=score;goal={exhibit,point};}
    }
  }
  if(!goal){
    if(exhibits.some(exhibit=>exhibit.species.length&&!visitor.memory.exhibits.has(exhibit.id))){
      visitor.memory.misses++;visitorLog(visitor,'비어 있는 관람 위치나 경로를 찾을 수 없음');
    }
    finishVisitor(visitor);planVisitor(visitor,true);return;
  }
  visitor.goal=goal;visitor.path=visitorPath(trace,goal.point);visitor.phase='moving';
}

function spawnVisitor(ticket){
  if(visualVisitors.length>=visitorLimit)return false;
  const profile=VISITORS.profiles[Math.floor(Math.random()*VISITORS.profiles.length)];
  const choices=Object.keys(SPECIES).filter(id=>!profile.rare||SPECIES[id].rarity==='고급');
  visualVisitors.push({id:++visitorSerial,x:layout.spawn.x*TILE,y:layout.spawn.y*TILE,dir:'up',
    profile,preferred:choices[Math.floor(Math.random()*choices.length)],phase:'entering',timer:.65,
    ticket,period:Math.floor((state.absoluteMinutes-240)/1440),memory:VISITORS.experience(),talks:0,age:0,
    shirt:['#d98b70','#6e9dbc','#8e78a4','#75a07e'][Math.floor(Math.random()*4)]});
  return true;
}
function updateVisitors(dt){
  if(state.aquarium.isOpen&&reputation()>0&&aquariumOpenHours()){
    visitorClock-=dt;
    if(visitorClock<=0){
      visitorClock=clamp(8-reputation()*.14,2.7,8)+Math.random()*3;
      const a=state.aquarium;
      if(Math.random()<acceptance()){
        a.totalVisitors++;a.todayVisitors++;a.todayTicketRevenue+=a.ticketPrice;
        state.pendingRevenue+=a.ticketPrice;
        if(state.scene==='aquarium')spawnVisitor(a.ticketPrice);
      }else a.turnedAway++;
    }
  }
  if(state.scene!=='aquarium')return;
  for(let i=visualVisitors.length-1;i>=0;i--){
    const visitor=visualVisitors[i];
    visitor.age+=dt;
    visitor.timer-=dt;
    const {phase}=visitor;
    if(phase==='exiting'||visitor.age>150){if(phase!=='exiting'){visitorLog(visitor,'체류 시간 초과');finishVisitor(visitor);}visualVisitors.splice(i,1);continue;}
    if(phase==='entering'&&visitor.timer<=0){planVisitor(visitor);continue;}
    if(phase==='viewing'&&visitor.timer<=0){
      visitor.phase='reacting';visitor.timer=.8;continue;
    }
    if(phase==='reacting'&&visitor.timer<=0){planVisitor(visitor);continue;}
    if(phase!=='moving'&&phase!=='leaving')continue;
    if(visitor.nav!==visitNavigation()){planVisitor(visitor,phase==='leaving');continue;}
    const target=visitor.path[0];
    if(!target){
      if(phase==='leaving'){visitor.phase='exiting';continue;}
      const exhibit=visitorExhibits().find(item=>item.id===visitor.goal.exhibit.id&&item.species.length);
      if(!exhibit){planVisitor(visitor);continue;}
      VISITORS.observe(visitor.memory,exhibit,visitor.preferred);
      visitor.goal.exhibit=exhibit;visitor.dir=visitor.y>=exhibit.box.y+exhibit.box.h?'up':
        visitor.y<exhibit.box.y?'down':visitor.x<exhibit.box.x?'right':'left';
      visitor.phase='viewing';visitor.timer=visitor.profile.dwell+(exhibit.species.includes(visitor.preferred)?1.5:0);
      continue;
    }
    const dx=target.x-visitor.x,dy=target.y-visitor.y,distance=Math.hypot(dx,dy);
    if(distance<1){visitor.path.shift();continue;}
    visitor.dir=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down';
    const step=Math.min(distance,visitorSpeed*dt);
    const x=visitor.x+dx/distance*step,y=visitor.y+dy/distance*step;
    if(isSolidAquarium(x,y,8)){
      visitorLog(visitor,'이동 경로 중 충돌');
      if(phase==='leaving')visitor.phase='exiting';
      else{visitor.memory.misses++;finishVisitor(visitor);planVisitor(visitor,true);}
      continue;
    }
    visitor.x=x;visitor.y=y;
    const room=visitorKey(ROOM_GEOMETRY.locate(x,y));
    if(room!=='0,0')visitor.memory.rooms.add(room);
  }
}

// --- Fishing -----------------------------------------------------------------
function castWaterDepth(x,y){return crossingAt(x,y)?null:getWaterDepth(x,y);}
function canStartCast(){if(state.scene!=='village'||!state.equipment.rod||ui.modal||fishing||buildState.active)return false;const f=facingVec();for(let d=22;d<=126;d+=6)if(castWaterDepth(state.player.x+f.x*d,state.player.y+f.y*d))return true;return false}
function startCast(){if(!canStartCast())return false;cast={mode:'charging',value:0,dir:1,landing:null,depth:null,biteTimer:0,pulse:0};dom.castGauge.classList.remove('hidden');return true}
function updateCast(dt){if(cast.mode==='charging'){cast.value+=cast.dir*92*dt;if(cast.value>=100){cast.value=100;cast.dir=-1}else if(cast.value<=0){cast.value=0;cast.dir=1}const f=facingVec(),d=lerp(CONFIG.castMinDistance,CONFIG.castMaxDistance,cast.value/100);cast.landing={x:state.player.x+f.x*d,y:state.player.y+f.y*d};cast.depth=castWaterDepth(cast.landing.x,cast.landing.y);dom.castFill.style.width=`${cast.value}%`;dom.castMarker.style.left=`calc(${cast.value}% - 2px)`;dom.castDepthHint.textContent=cast.depth?`${DEPTH[cast.depth].label} · ${DEPTH[cast.depth].name}`:'이 거리에는 물이 없음'}else if(cast.mode==='waiting'){cast.pulse+=dt*4;cast.biteTimer-=dt;if(cast.biteTimer<=0){const s=chooseBite(cast.depth);if(!s){showToast('지금 이 수심에는 입질이 거의 없네요.');resetCast();return}startFishing(s)}}}
function releaseCast(){if(cast.mode!=='charging')return;dom.castGauge.classList.add('hidden');if(!cast.landing||!cast.depth){showToast('찌가 물에 닿지 않았어요.');resetCast();return}cast.mode='waiting';cast.biteTimer=lerp(CONFIG.biteMin,CONFIG.biteMax,Math.random())/(BOBBERS[state.equipment.bobber]?.biteMult||1);if(state.equipment.bait&&itemCount(state.equipment.bait)>0){removeItem(state.equipment.bait,1);if(itemCount(state.equipment.bait)<=0)state.equipment.bait=null}showToast(`${DEPTH[cast.depth].label}에 찌가 떨어졌습니다.`);saveGame()}
function resetCast(){cast={mode:'idle',value:0,dir:1,landing:null,depth:null,biteTimer:0,pulse:0};dom.castGauge.classList.add('hidden')}
const speciesEligible=(species,depth)=>RULES.speciesEligible(species,depth,state.weather,state.minute);
const chooseBite=depth=>RULES.chooseBite({depth,weather:state.weather,minute:state.minute,bait:state.equipment.bait});
function startFishing(s){
  const rod=RODS[state.equipment.rod]?.barMult||1,bait=state.equipment.bait==='wideBait'?1.2:1;
  fishing=FISHING.createSession({species:s,rodMultiplier:rod,baitMultiplier:bait,barAcceleration:BAR_ACCEL});
  cast.mode='bite';dom.fishingSpecies.textContent=s.name;dom.fishingDifficulty.textContent=`난이도 ${s.difficulty}`;dom.iceBombCount.textContent=`×${itemCount('iceBomb')}`;canvas.style.filter='blur(5px) brightness(.72)';dom.fishingOverlay.classList.remove('hidden')
}
function updateFishing(dt){
  if(!fishing)return;if(fishing.result){fishing.resultTimer-=dt;if(fishing.resultTimer<=0)finishFishing();return}
  const outcome=FISHING.updateSession(fishing,{dt,hold:input.pointerDown,barAcceleration:BAR_ACCEL,catchGaugeAfter:RULES.catchGaugeAfter});
  if(outcome==='success')resolveFishing(true);else if(outcome==='failure')resolveFishing(false)
}
function useIceBomb(){
  if(!fishing||fishing.ice>0||!removeItem('iceBomb'))return;
  fishing.ice=3;dom.iceBombCount.textContent=`×${itemCount('iceBomb')}`;saveGame();
}
function acceptCatch(id,size){
  if(!addFish(id))return null;
  const record=recordCatch(id,size);
  if(state.story.stage===1)state.story.stage=2;
  return {ok:true,size,record};
}
function announceCatch(name,{size,record}){
  showToast(record?`★ 신기록! ${name} ${size.toFixed(1)}cm`:`잡았다! ${name} ${size.toFixed(1)}cm`);
}
function resolveFishing(ok){
  if(!fishing||fishing.result)return;
  const {id,name}=fishing.species;
  if(ok){
    const size=fishSize(id);
    const accepted=acceptCatch(id,size);
    if(!accepted){
      state.pendingCatch={id,size};
      finishFishing();input.keys.clear();
      saveGame();refreshHud(true);inventoryUI.open('pendingCatch');
      return;
    }
    fishing.result=accepted;
    announceCatch(name,accepted);
  }else{
    fishing.result={ok:false};
    showToast('놓쳤다!');
  }
  fishing.resultTimer=1.15;saveGame();refreshHud(true);
}
function finishFishing(){dom.fishingOverlay.classList.add('hidden');canvas.style.filter='';fishing=null;input.pointerDown=false;resetCast()}

// --- Movement & interactions --------------------------------------------------
function exitOnFoot(previousX,previousY){
  const scene=state.scene;
  if(scene==='village')return;
  const exit=scene==='home'?homeExit():scene==='shop'?shopExit:aquariumExitTrigger;
  const {x,y}=state.player;
  if((x===previousX&&y===previousY)||rectContains(exit,previousX,previousY)||!rectContains(exit,x,y))return;
  if(scene==='home')leaveHome();
  else transitionScene('village',scene);
}
function updatePlayer(dt){
  if(sceneTransition||ui.modal||fishing||cast.mode==='charging'||cast.mode==='waiting'||buildState.active)return;
  const dx=Number(input.keys.has('KeyD'))-Number(input.keys.has('KeyA'));
  const dy=Number(input.keys.has('KeyS'))-Number(input.keys.has('KeyW'));
  if(!dx&&!dy)return;
  const {x,y}=state.player;
  if(Math.abs(dx)>Math.abs(dy))state.player.dir=dx<0?'left':'right';
  else state.player.dir=dy<0?'up':'down';
  const step=CONFIG.playerSpeed*dt/Math.hypot(dx,dy),nx=x+dx*step,ny=y+dy*step;
  if(isPositionFree(nx,y,11)&&(state.scene!=='village'||passageStep(x,y,nx,y)))state.player.x=nx;
  if(isPositionFree(state.player.x,ny,11)&&(state.scene!=='village'||passageStep(state.player.x,y,state.player.x,ny)))state.player.y=ny;
  exitOnFoot(x,y);
}
function pointerWorld(e){const r=canvas.getBoundingClientRect();input.sx=(e.clientX-r.left)*(canvas.width/r.width);input.sy=(e.clientY-r.top)*(canvas.height/r.height);input.wx=input.sx+camera.x;input.wy=input.sy+camera.y;if(buildState.active){buildState.tx=Math.floor(input.wx/TILE);buildState.ty=Math.floor(input.wy/TILE);updateBuildBar()}}
function nearestVillageNpc(x,y){if(state.scene!=='village')return null;let best=null,bd=CONFIG.interactDistance;for(const n of npcs){const dp=dist(state.player.x,state.player.y,n.x,n.y),dc=dist(x,y,n.x,n.y);if(dp<bd&&dc<72){best=n;bd=dp}}return best}
function atVillageDoor(bounds, x, y){
  const doorX=bounds.x+bounds.w/2,doorY=bounds.y+bounds.h;
  return state.player.y>=doorY-22&&dist(state.player.x,state.player.y,doorX,doorY)<CONFIG.interactDistance&&
    Math.abs(x-doorX)<=Math.max(24,Math.min(68,bounds.w*.28))&&y>=bounds.y+bounds.h*.54&&y<=doorY+14;
}
function buildingAt(x,y){
  if(state.scene!=='village')return null;
  return buildings.find(b=>atVillageDoor(tileRect(b),x,y))||null;
}
function shopObjectAt(x,y){if(state.scene!=='shop')return null;const customerSide=rectContains(editedCollision.has(shopCounter)?{x:shopCounter.x,y:shopCounter.y+shopCounter.h,w:shopCounter.w,h:75}:shopServiceZone,state.player.x,state.player.y,18);const clickedCounter=rectContains(shopCounter,x,y,24);const clickedMarco=dist(x,y,shopMarco.x,shopMarco.y)<92;if(customerSide&&(clickedCounter||clickedMarco))return{id:'shopService'};if(rectContains(shopExit,x,y,12)&&dist(state.player.x,state.player.y,shopExit.x+shopExit.w/2,shopExit.y)<130)return{id:'shopExit'};return null}
function aquariumObjectAt(x,y){if(state.scene!=='aquarium')return null;
  const visitor=visualVisitors.find(v=>v.phase!=='exiting'&&dist(x,y,v.x,v.y)<21&&
    dist(state.player.x,state.player.y,v.x,v.y)<CONFIG.interactDistance);
  if(visitor)return {id:'visitor',visitor};if(rectContains(aquariumExit,x,y,12)&&dist(state.player.x,state.player.y,aquariumExit.x+aquariumExit.w/2,aquariumExit.y+aquariumExit.h/2)<150)return{id:'exit'};if(rectContains(aquariumTank,x,y,12)){const qx=clamp(state.player.x,aquariumTank.x,aquariumTank.x+aquariumTank.w),qy=clamp(state.player.y,aquariumTank.y,aquariumTank.y+aquariumTank.h);if(dist(state.player.x,state.player.y,qx,qy)<CONFIG.interactDistance)return{id:'mainTank'}}let selected=null,bestDepth=-Infinity;for(const p of activePlacements()){const rc=placedRect(p),qx=clamp(state.player.x,rc.x,rc.x+rc.w),qy=clamp(state.player.y,rc.y,rc.y+rc.h);const depth=BUILD_DEFS[p.type].ground?-1e9:rc.y+rc.h;
  if(depth>=bestDepth&&rectContains(furnitureBounds(p,rc),x,y,8)&&
    dist(state.player.x,state.player.y,qx,qy)<CONFIG.interactDistance){selected=p;bestDepth=depth;}
  }return selected?{id:'placed',p:selected}:null}
function nearbyBusStop(){
  if(state.scene!=='village')return null;
  return customObjects.village.find(o=>o.asset==='bus-stop'&&dist(state.player.x,state.player.y,o.x+o.w/2,o.y+o.h)<CONFIG.interactDistance);
}
function furnitureEntranceNearby(building){
  const doorX=building.x+building.w/2,doorY=building.y+building.h;
  return state.player.y>=doorY-8&&dist(state.player.x,state.player.y,doorX,doorY)<66;
}
function targetAtPointer(){
  if(state.scene==='home'){
    const exit=homeExit(),counter=isFurnitureShop()?furnitureCounter():null;
    if(rectContains(exit,input.wx,input.wy,8)&&dist(state.player.x,state.player.y,exit.x+exit.w/2,exit.y)<100)return {id:'homeExit'};
    if(counter&&rectContains(counter,input.wx,input.wy,12)&&
      rectContains(counter,state.player.x,state.player.y,86))return {id:'furnitureService'};
    return null;
  }
  return customObjects.village.find(o=>state.scene==='village'&&o.room&&atVillageDoor(o,input.wx,input.wy))||nearestVillageNpc(input.wx,input.wy)||busStopAtPointer()||buildingAt(input.wx,input.wy)||shopObjectAt(input.wx,input.wy)||aquariumObjectAt(input.wx,input.wy)}
function busStopAtPointer(){
  const stop=nearbyBusStop();
  if(stop&&rectContains(stop,input.wx,input.wy,8))return {id:'busStop'};
  if(state.scene!=='village')return null;
  const bus=customObjects.village.find(o=>o.asset==='bus'&&rectContains(o,input.wx,input.wy,6)&&
    dist(state.player.x,state.player.y,o.x+o.w/2,o.y+o.h)<CONFIG.interactDistance);
  return bus?{id:'busStop'}:null;
}
function handleWorldClick(){if(sceneTransition)return;const t=targetAtPointer();if(!t){showToast('조금 더 가까이 가서 좌클릭해보세요.');return}if(t.room){enterHome(t);return}if(t.id==='homeExit'){leaveHome();return}if(t.id==='furnitureService'){openFurnitureShop();return}if(t.id==='busStop'){showToast('연못 마을 정류장 · 현재 운행하는 노선이 없습니다.');return}if(t.name&&t.style){interactNpc(t);return}if(t.kind){interactBuilding(t);return}if(t.id==='shopService'){openShop();return}if(t.id==='shopExit'){transitionScene('village','shop');return}if(t.id==='exit'){transitionScene('village','aquarium');return}if(t.id==='mainTank'){openMainTank();return}if(t.id==='visitor'){talkToVisitor(t.visitor);return}if(t.id==='placed'){if(BUILD_DEFS[t.p.type]?.capacity)openPlacedTank(t.p.uid);else openFurniturePlacement(t.p)}}
function interactBuilding(b){if(b.kind==='aquarium')transitionScene('aquarium','village');else if(b.kind==='shop')transitionScene('shop','village');else enterHome({room:MAP.houseRoom(Math.max(0,buildings.indexOf(b)-2))});}
function interactNpc(n){switch(n.id){case'bruno':if(!state.story.firstTankRepaired){state.story.firstTankRepaired=true;state.story.stage=Math.max(state.story.stage,1);showDialogue('브루노','낡긴 했지만 메인 수조 하나는 다시 살릴 수 있겠어. 여과장치는 손봤다. 이제 연못에서 뭔가 잡아 와봐.','🔧');saveGame()}else showDialogue('브루노','수조는 내가 살려놨다. 안에 뭘 넣을지는 네 몫이야.','🔧');break;case'rohan':showDialogue('로한','연못은 물색부터 봐. 가장자리는 얕고, 짙은 쪽으로 갈수록 깊다. 어느 수심에 찌를 넣느냐에 따라 사는 녀석이 달라.','🎣');break;case'yotri':showDialogue('요트리',isNight()?'밤 연못은 낮이랑 달라. 조용히 보면 밤에만 움직이는 애들이 보여.':'난 밤에 연못 보는 걸 좋아해. 낮에는 안 보이던 애들이 나오거든.','🌙');break;case'luka':showDialogue('루카','저 버스, 오늘도 그냥 지나가네. 언젠가는 여기에도 다시 멈추겠지?','🚌');break;default:showDialogue('마을 주민','아쿠아리움 다시 연다며? 마을이 조금 활기차겠네.','🙂')}}
function villageExitPosition(kind){
  const building=buildings.find(o=>o.kind===kind);
  if(!building)return editorSpawn('village');
  const {x,y,w,h}=tileRect(building);
  const door={x:x+w/2,y:y+h+1.2*TILE};
  return safeVillageExit(door);
}
function safeVillageExit(door){
  if(!isSolidVillage(door.x,door.y,11))return door;
  for(const dy of [0,16,32,48,-16,-32]){
    for(const dx of [0,-16,16,-32,32,-48,48]){
      const check={x:door.x+dx,y:door.y+dy};
      if(!isSolidVillage(check.x,check.y,11))return check;
    }
  }
  return editorSpawn('village');
}
function transitionScene(scene,from){if(sceneTransition)return;sceneTransition=true;input.keys.clear();dom.sceneFade.classList.add('active');setTimeout(()=>{state.scene=scene;resetCast();input.keys.clear();input.pointerDown=false;buildState.active=false;dom.buildBar.classList.add('hidden');if(scene==='aquarium'){state.player.x=editorSpawn('aquarium').x;state.player.y=editorSpawn('aquarium').y;
  if(rectContains(aquariumExitTrigger,state.player.x,state.player.y))state.player.y=aquariumExitTrigger.y-TILE;
  state.player.dir='up'}else if(scene==='shop'){state.player.x=shopExit.x+shopExit.w/2;state.player.y=shopExit.y-TILE;state.player.dir='up'}else{const p=villageExitPosition(from==='shop'?'shop':'aquarium');state.player.x=p.x;state.player.y=p.y;state.player.dir='down'}camera.x=camera.y=0;saveGame();refreshHud(true);setTimeout(()=>{dom.sceneFade.classList.remove('active');sceneTransition=false;},70)},170)}

// --- Build system -------------------------------------------------------------
const furnitureArtPath=definition=>`./assets/pixel/interior-${definition.asset}.png`;
const ownedFurniture=type=>FURNITURE.stock(state,type);
function furniturePreview(definition){
  return `<img src="${furnitureArtPath(definition)}" alt="" width="${definition.artWidth}" height="${definition.artHeight}">`;
}
function openFurnitureShop(message=''){
  if(!isFurnitureShop()||buildState.active||fishing)return;
  const cards=Object.values(BUILD_DEFS).filter(d=>d.store===currentFurnitureStore()).map(d=>{
    const stock=ownedFurniture(d.id);
    const reason=state.money<d.price?'골드 부족':stock.packed>=FURNITURE.limit?'보관 한도 도달':'';
    return `<article class="build-item furniture-card">
      ${furniturePreview(d)}<div><b>${d.name}</b><p>${d.theme} · ${stock.total}개 보유</p></div>
      <button class="panel-action gold" data-action="buyFurniture" data-id="${d.id}" ${reason?'disabled':''}>${d.price}G · ${reason||'구매'}</button>
    </article>`;
  }).join('');
  openModal('furnitureShop',`<h2 class="panel-title">굽이물 원목 가구점</h2>
    <div class="furniture-summary"><span>보유 골드</span> <strong>${state.money}G</strong></div>
    <p role="status" class="furniture-message">${message||'구매한 가구는 아쿠아리움 보관함으로 보냅니다.'}</p>
    <div class="build-list furniture-list">${cards}</div>`);
}
function commitFurniture(next){
  const snapshot=state.scene==='home'?{...next,scene:'village',player:homeReturn}:next;
  if(!SAVE_SYSTEM.save(snapshot).ok)return false;
  state=next;
  refreshHud(true);
  return true;
}
function buyFurniture(type){
  if(ui.modal!=='furnitureShop'||!isFurnitureShop())return;
  const definition=BUILD_DEFS[type];
  const {next,error}=FURNITURE.purchase(state,definition,currentFurnitureStore());
  if(error){openFurnitureShop(error);return;}
  if(commitFurniture(next))openFurnitureShop(`${definition.name} 1개를 보관함에 넣었습니다.`);
}
function openBuildMenu(){
  if(state.scene!=='aquarium'||buildState.active){showToast('아쿠아리움 안에서 배치 작업을 마친 뒤 보관함을 열어 주세요.');return;}
  const cards=Object.values(BUILD_DEFS).map(d=>{
    const stock=ownedFurniture(d.id);
    return `<article class="build-item furniture-card">${furniturePreview(d)}
      <div><b>${d.name}</b><p>${d.tw}×${d.th} 타일${d.rotatable?' · 회전 가능':''}</p></div>
      <p>전체 ${stock.total} · 설치 ${stock.installed} · 보관 ${stock.stored}</p>
      <button class="panel-action" data-action="place" data-id="${d.id}" ${stock.packed?'':'disabled'}>배치 시작</button>
    </article>`;
  }).join('');
  const installed=activePlacements().filter(item=>!BUILD_DEFS[item.type].capacity);
  const stored=state.placed.filter(item=>item.stored&&!BUILD_DEFS[item.type].capacity);
  openModal('build',`<h2 class="panel-title">가구 보관함 및 아쿠아리움 배치</h2>
    <div class="build-list furniture-list">${cards}</div>
    ${installed.length?'<h3>설치된 가구</h3>':''}
    ${installed.map(item=>`<button class="panel-action" data-action="inspectFurniture" data-id="${escapeHtml(item.uid)}">${BUILD_DEFS[item.type].name} · 타일 (${item.tx}, ${item.ty})</button>`).join('')}
    ${stored.map(item=>`<button class="panel-action" data-action="restorePlacement" data-id="${escapeHtml(item.uid)}">${BUILD_DEFS[item.type].name} 다시 배치</button>`).join('')}`);
}
function openFurniturePlacement(item){
  if(state.scene!=='aquarium'||item.stored||BUILD_DEFS[item.type].capacity)return;
  const uid=escapeHtml(item.uid),d=BUILD_DEFS[item.type];
  openModal('furniturePlacement',`<h2 class="panel-title">${d.name}</h2>
    ${furniturePreview(d)}<p>타일 (${item.tx}, ${item.ty})</p>
    <button class="panel-action" data-action="moveFurniture" data-id="${uid}">이동</button>
    <button class="panel-action alt" data-action="storeFurniture" data-id="${uid}">보관함으로 회수</button>`);
}
function furnitureAction(action,id){
  if(action==='buyFurniture'){buyFurniture(id);return;}
  const item=state.placed.find(entry=>entry.uid===id&&!entry.stored);
  if(!item||state.scene!=='aquarium'||BUILD_DEFS[item.type].capacity)return;
  if(action==='inspectFurniture'){openFurniturePlacement(item);return;}
  if(ui.modal!=='furniturePlacement')return;
  if(action==='moveFurniture'){startPlacement(item.type,item);return;}
  const next=FURNITURE.storePlacement(state,item,BUILD_DEFS[item.type]);
  if(!next){showToast('보관함의 가구 수량 한도에 도달했습니다.');return;}
  if(commitFurniture(next)){placementRevision++;closeModal(false);showToast('가구를 보관함으로 옮겼습니다.');}
}
function startPlacement(type,source){
  if(state.scene!=='aquarium'||!Object.hasOwn(BUILD_DEFS,type))return;
  closeModal(false);
  buildState={active:true,type,source,rot:source?.rot??0,
    tx:source&&!source.stored?source.tx:Math.floor(state.player.x/TILE)+2,
    ty:source&&!source.stored?source.ty:Math.floor(state.player.y/TILE),valid:false};
  dom.buildBar.classList.remove('hidden');
  touchWalk.hidden=true;
  updateBuildBar();
}
function updateBuildBar(){
  if(!buildState.active)return;
  const current=buildState;
  const signature=[current.tx,current.ty,current.rot,placementRevision].join(',');
  if(current.signature===signature)return;
  current.signature=signature;
  const d=BUILD_DEFS[current.type];
  dom.buildName.textContent=`${d.name} ${current.source&&!current.source.stored?'이동':'배치'}`;
  current.valid=canPlace(current.type,current.tx,current.ty,current.rot,current.source);
  dom.buildStatus.textContent=current.valid?'선택한 위치에 놓을 수 있음':'충돌하거나 통로를 막는 위치';
  dom.buildStatus.style.color=current.valid?'#bfe7ba':'#ffb0a2';
}
function confirmPlacement(){
  const {active,type,tx,ty,rot,source}=buildState;
  if(!active||!canPlace(type,tx,ty,rot,source))return;
  const next=FURNITURE.place(state,buildState,source,`p${Date.now().toString(36)}${uidCounter++}`);
  if(!next){cancelPlacement();return;}
  if(!commitFurniture(next))return;
  placementRevision++;
  showToast(`${BUILD_DEFS[type].name} ${source&&!source.stored?'이동':'설치'} 완료`);
  cancelPlacement();
}

function cancelPlacement(){touchWalk.hidden=false;buildState.active=false;buildState.type=null;dom.buildBar.classList.add('hidden')}
function rotatePlacement(){if(!buildState.active)return;const d=BUILD_DEFS[buildState.type];if(!d.rotatable)return;buildState.rot=(buildState.rot+1)%2;updateBuildBar()}

// --- Modal UI ----------------------------------------------------------------
function showToast(text,d=2.2){dom.toast.textContent=text;dom.toast.classList.remove('hidden');ui.toast=d}
function updateToast(dt){if(ui.toast>0){ui.toast-=dt;if(ui.toast<=0)dom.toast.classList.add('hidden')}}
function openModal(kind,html){if(state.pendingCatch&&kind!=='pendingCatch')return;endVisitorConversation();if(ui.modal==='codex'&&kind!=='codex')codexUI.close();ui.modal=kind;input.keys.clear();dom.modalClose.classList.toggle('hidden',kind==='pendingCatch');dom.modalContent.innerHTML=html;dom.modalLayer.classList.remove('hidden');canvas.style.filter='blur(4px) brightness(.76)';bindModalActions();if(kind!=='pendingCatch'&&developerWorld?.isEditing(document.activeElement))dom.modalClose.focus()}
function closeModal(save=true){if(state.pendingCatch)return;endVisitorConversation();if(ui.modal==='shop'&&shopUI.cancel())return;inventoryUI.cancelDrag();if(ui.modal==='codex')codexUI.close();ui.modal=null;dom.modalLayer.classList.add('hidden');dom.modalContent.innerHTML='';canvas.style.filter='';if(save)saveGame();refreshHud(true)}
function talkToVisitor(visitor){
  if(ui.modal||state.pendingCatch)return;
  const line=VISITORS.dialogue(visitor,SPECIES);
  showDialogue(visitor.profile.name,line);
  visitorConversation={visitor,phase:visitor.phase};
  visitor.phase='talking';
}
function endVisitorConversation(){
  if(!visitorConversation)return;
  visitorConversation.visitor.phase=visitorConversation.phase;
  visitorConversation=null;
}
function showDialogue(name,text,emoji='🙂'){openModal('dialogue',`<div class="dialogue-portrait">${emoji}</div><div class="dialogue-name">${escapeHtml(name)}</div><div class="dialogue-text">${escapeHtml(text)}</div>`)}
const inventoryUI=window.FishingAquariumInventoryUI.createInventoryUI({
  container:dom.modalContent,getState:()=>state,show:openModal,
  change:changeBag,resolve:resolvePendingCatch,catalog:bagCatalog,iconPath:inventoryIcon,escape:escapeHtml,
  showShop:(kind,html)=>shopUI.present(kind,html),
  offerSale:index=>shopUI.pickFromBag(index),isSellable:entry=>SHOP.eligible(entry),
  showTank:(kind,html,selected)=>tankUI.present(kind,html,selected),tankDrag:()=>tankUI
});
function openBag(kind){
  if(state.pendingCatch)return;
  if(fishing||cast.mode!=='idle'){showToast('낚시가 끝난 뒤 가방을 열 수 있습니다.');return;}
  inventoryUI.open(kind);
}
function changeBag(action,from,to){
  if(state.pendingCatch||fishing||cast.mode!=='idle')return '낚시가 끝난 뒤 조작할 수 있습니다.';
  const before=structuredClone(state);
  let applied=false;
  if(action==='transfer'){
    if(Number.isInteger(from)&&Number.isInteger(to))applied=BAG.move(state,from,to);
    else if(Number.isInteger(from))applied=BAG.equip(state,from,to);
    else if(Number.isInteger(to))applied=BAG.unequip(state,from,to);
    if(!applied)return '빈 슬롯 또는 장착할 수 있는 슬롯을 선택하세요. 잠긴 장비는 장착할 수 없습니다.';
  }else if(action==='unequip'){
    applied=BAG.unequip(state,from);
    if(!applied)return '장비를 돌려놓으려면 가방에 빈 슬롯이 필요합니다.';
  }else if(action==='split'){
    applied=BAG.split(state,from);
    if(!applied)return '스택을 나누려면 가방에 빈 슬롯이 필요합니다.';
  }else if(action==='sort'){
    BAG.sort(state);applied=true;
  }else if(action==='lock'){
    const entry=state.inventory.slots[from];
    if(entry){entry.locked=!entry.locked;BAG.sync(state);applied=true;}
  }else if(action==='seen'){
    const id=Number.isInteger(from)?state.inventory.slots[from]?.id:state.equipment[from];
    if(id){state.shopNew=state.shopNew.filter(item=>item!==id);applied=true;}
  }else if(action==='bait'){
    const choices=[null,...['wideBait','curiosityBait'].filter(id=>BAG.count(state,'item',id,true))];
    state.equipment.bait=choices[(choices.indexOf(state.equipment.bait)+1)%choices.length];
    applied=true;
  }
  if(!applied)return '슬롯을 선택하세요.';
  if(!saveGame()){state=before;return '저장에 실패했습니다. 가방 변경을 되돌렸습니다.';}
  if(ui.modal==='shop')shopUI.invalidateSelection();
  refreshHud(true);
  return '';
}
function resolvePendingCatch(action,index){
  const pending=state.pendingCatch;
  if(!pending)return '보류한 생물이 없습니다.';
  const taking=action==='discard';
  if(taking){
    const entry=state.inventory.slots[index];
    if(!entry||entry.locked)return '잠기지 않은 가방 스택을 선택하세요.';
    const data=bagCatalog[entry.kind][entry.id];
    if(!confirm(`${data.name} ×${entry.q}을(를) 버리고 잡은 생물을 보관할까요?`))return '버리기를 취소했습니다.';
    if((entry.kind==='rod'||entry.kind==='bobber'||(entry.kind==='fish'&&data.rarity!=='일반'))&&
       !confirm(`귀한 생물 또는 장비입니다. ${data.name} ×${entry.q}을(를) 정말 버릴까요?`))return '버리기를 취소했습니다.';
  }
  const before=structuredClone(state);
  let accepted;
  if(taking){
    BAG.discard(state,index);
    accepted=acceptCatch(pending.id,pending.size);
    if(!accepted){state=before;return '가방에 공간을 확보하지 못했습니다.';}
  }
  state.pendingCatch=null;
  if(!saveGame()){state=before;return '저장에 실패했습니다. 잡은 생물은 보류 상태에 남아 있습니다.';}
  closeModal(false);
  if(accepted)announceCatch(SPECIES[pending.id].name,accepted);
  else showToast('잡은 생물을 물에 놓아주었습니다.');
  return '';
}
function openInventory(){openBag('inventory')}
const codexUI=window.FishingAquariumCodexUI.createCodexUI({
  container:dom.modalContent,show:openModal,getState:()=>state,update:updateCodexView,
  model:window.FishingAquariumCodex,species:SPECIES,depth:DEPTH,weather:WEATHER,escape:escapeHtml
});
function updateCodexView({page,seen}){
  const before=state;
  if(seen&&Object.hasOwn(state.codex,seen)){
    state={...state,codex:{...state.codex,[seen]:{...state.codex[seen],unread:false}}};
  }else if(page!==undefined)state={...state,codexPage:page};
  if(saveGame())return true;
  state=before;
  return false;
}
function openCodex(){
  if(!state.pendingCatch&&!fishing&&cast.mode==='idle'&&!buildState.active)codexUI.open();
}
function openEquipment(){openBag('equipment')}
function displayedAllTotal(){let t=displayedTotal(state.aquarium.displayed);for(const p of activePlacements())t+=displayedTotal(p.fish||{});return t}
function openAquariumStatus(){
  const a=state.aquarium,last=state.lastSettlement;
  const stats=a.visitStats, average=VISITORS.summary(stats), rate=VISITORS.multiplier(average)-100;
  const tanks=state.placed.filter(p=>BUILD_DEFS[p.type]?.capacity);
  const stored=state.placed.filter(p=>p.stored&&BUILD_DEFS[p.type].capacity);
  const count=(fish,capacity)=>`${displayedTotal(fish||{})}/${capacity}마리`;
  openModal('aquarium',`<h2 class="panel-title">🐠 아쿠아리움 상태 및 관리</h2>
    <div class="panel-grid">
      <section class="panel-card"><b>전시 및 수조 관리</b>
        ${state.scene==='aquarium'?'<button data-action="furnitureBag">가구 보관함</button>':''}
        <p>메인 수조 · ${count(a.displayed,a.mainTankCapacity)}</p>
        <button data-action="manageMain">메인 수조 관리</button>
        ${tanks.map((p,i)=>`<p>소형 수조 ${i+1} · ${count(p.fish,BUILD_DEFS[p.type].capacity)}${p.stored?' · 보관 중':''}
          <button data-action="manageTank" data-id="${escapeHtml(p.uid)}">수조 관리</button></p>`).join('')}
        ${stored.map(p=>`<p>${BUILD_DEFS[p.type].name} 보관 중
          ${state.scene==='aquarium'?`<button data-action="restorePlacement" data-id="${escapeHtml(p.uid)}">다시 배치</button>`:''}</p>`).join('')}
      </section>
      <section class="panel-card"><b>운영 정보</b>
        <p>${a.isOpen?'운영 중':'준비 중'} · 전시 ${displayedAllTotal()}마리 · 평판 ${reputation()}</p>
        <p>오늘 방문 ${a.todayVisitors}명 · 정산 대기 ${a.todayTicketRevenue}G</p>
        <p>관람 완료 ${stats?.count||0}명 · ${average===null?'집계된 관람이 없습니다':`평균 만족도 ${average}점`}</p>
        ${average===null?'':`<p>완료 입장료 예상 보정 ${rate>0?'+':''}${rate}%</p><p>“${escapeHtml(stats.comment)}”</p>`}
        <p>누적 입장 ${a.totalVisitors}명 · 입장 포기 ${a.turnedAway}명</p>
        ${last?`<p>최근 정산 ${last.day}일 · ${last.visitors}명 · 순수익 ${last.net}G</p>`:''}
        <div class="manager-row"><button aria-label="입장료 내리기" data-action="ticketMinus">−</button>
          <strong>입장료 ${a.ticketPrice}G</strong><button aria-label="입장료 올리기" data-action="ticketPlus">＋</button></div>
        <p>추천 ${recommendedTicket()}G · 예상 입장 확률 ${Math.round(acceptance()*100)}%</p>
        <button data-action="sleep6">다음 06:00까지 쉬기</button>
        <button data-action="skipNoon">다음 12:00까지 쉬기</button>
      </section>
      <section class="panel-card"><b>방 확장</b>
        <p>보유 ${a.rooms.length}개</p><button data-action="expandRooms">확장 관리</button>
      </section>
    </div>`);
}

const roomUI=window.FishingAquariumRoomUI.createRoomUI({
  container:dom.modalContent,show:openModal,getState:()=>state,geometry:ROOM_GEOMETRY,rooms:ROOMS,
  blocked:roomDoorBlocked,commit:commitRoomPurchase,escape:escapeHtml
});
function commitRoomPurchase(room){
  if(!['aquarium','village'].includes(state.scene)||ui.modal!=='rooms'||state.pendingCatch)return {error:'아쿠아리움에서 확장 화면을 열어 주세요.'};
  const result=ROOM_GEOMETRY.purchase(state,room,next=>SAVE_SYSTEM.save(next).ok,roomDoorBlocked);
  if(result.state){state=result.state;refreshHud(true);}
  return result;
}

const TANKS=window.FishingAquariumTankTransfer.createTankTransfer({species:SPECIES,buildDefs:BUILD_DEFS,bag:BAG,displayedTotal});
const tankUI=window.FishingAquariumTankUI.createTankUI({
  container:dom.modalContent,getState:()=>state,show:openModal,transfer:TANKS,commit:commitTankTransfer,
  species:SPECIES,iconPath:inventoryIcon,escape:escapeHtml,refreshBag:focus=>inventoryUI.refresh(focus),clearSelection:()=>inventoryUI.clearSelection(),total:displayedTotal
});
function openTank(id){
  if(!['aquarium','village'].includes(state.scene)||(ui.modal&&ui.modal!=='aquarium')||state.pendingCatch||!TANKS.tank(state,id))return;
  tankUI.open(id);inventoryUI.open('tank');
}
function openMainTank(){
  if(!state.story.firstTankRepaired){
    showDialogue('메인 수조','여과 장치가 멈춰 있다. 브루노에게 먼저 보여주는 게 좋겠다.','🛠');
    return;
  }
  openTank('main');
}
function openPlacedTank(uid){openTank('placed:'+uid)}
function commitTankTransfer(order){
  if(!['aquarium','village'].includes(state.scene)||ui.modal!=='tank'||fishing||cast.mode!=='idle')return {error:'수조 화면에서만 옮길 수 있습니다.'};
  const result=TANKS.transact(state,order,next=>SAVE_SYSTEM.save(next).ok);
  if(result.state){
    state=result.state;placementRevision++;
    if(result.reopened)showToast('작은 재개장! 마을 주민들이 찾아오기 시작합니다.');
    refreshHud(true);
  }
  return result;
}
function updateTankTooltip(){
  const object=state.scene==='aquarium'&&!ui.modal&&!buildState.active?aquariumObjectAt(input.wx,input.wy):null;
  const id=object?.id==='mainTank'?'main':object?.id==='placed'?'placed:'+object.p.uid:null;
  const tank=id&&TANKS.tank(state,id);
  canvas.title=tank?`${tank.name} · ${displayedTotal(tank.fish)}/${tank.capacity}마리
`+
    (Object.entries(tank.fish).map(([fish,count])=>`${SPECIES[fish].name} ×${count}`).join(', ')||'전시 중인 생물이 없습니다.'):'';
}
const SHOP=window.FishingAquariumShop.createShop({species:SPECIES,items:ITEMS,rods:RODS,bag:BAG});
const shopUI=window.FishingAquariumShopUI.createShopUI({
  container:dom.modalContent,getState:()=>state,show:openModal,shop:SHOP,catalog:bagCatalog,iconPath:inventoryIcon,
  escape:escapeHtml,commit:commitTrade,refreshBag:()=>inventoryUI.refresh()
});
function openShop(){
  if(state.pendingCatch||state.scene!=='shop'||ui.modal||fishing||cast.mode!=='idle')return;
  shopUI.reset();inventoryUI.open('shop');
}
function commitTrade(order){
  if(state.scene!=='shop'||ui.modal!=='shop'||state.pendingCatch||fishing||cast.mode!=='idle'){
    return {error:'상점에서만 거래할 수 있습니다.'};
  }
  const result=SHOP.transact(state,order,next=>SAVE_SYSTEM.save(next).ok);
  if(result.state){state=result.state;refreshHud(true);}
  return result;
}
function openSettlement(s){openModal('settlement',`<h2 class="panel-title">🌅 ${s.day}일 영업 정산</h2><div class="panel-card">방문객 ${s.visitors}명<br>입장료 수익 ${s.revenue}G<br>${s.completed?`완료 ${s.completed}명 · 평균 만족도 ${s.avgSatisfaction}점 · 보정 ${s.rate}%`:'완료 관람 보정 없음'}<hr><b>순수익 ${s.net}G</b></div>`)}
function bindModalActions(){dom.modalContent.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',event=>{if(btn.dataset.action!=='buyFurniture'||event.detail<=1)handleModalAction(btn.dataset.action,btn.dataset.id,btn.dataset.kind,btn.dataset.uid);}))}
function handleModalAction(action,id,kind,uid){
  if(['buyFurniture','inspectFurniture','moveFurniture','storeFurniture'].includes(action)){furnitureAction(action,id);return;}
  if(action==='furnitureBag'){openBuildMenu();return;}
  if(action==='expandRooms'){if(['village','aquarium'].includes(state.scene))roomUI.open();return}if(action==='manageMain'){openMainTank();return}if(action==='manageTank'){openPlacedTank(id);return}if(action==='restorePlacement'&&state.scene==='aquarium'){const item=state.placed.find(p=>p.stored&&p.uid===id);if(item)startPlacement(item.type,item);return}if(action==='ticketMinus'){state.aquarium.ticketPrice=clamp(state.aquarium.ticketPrice-1,0,50);saveGame();openAquariumStatus();return}if(action==='ticketPlus'){state.aquarium.ticketPrice=clamp(state.aquarium.ticketPrice+1,0,50);saveGame();openAquariumStatus();return}if(action==='sleep6'){closeModal();skipToHour(6);return}if(action==='skipNoon'){closeModal();skipToHour(12);return}if(action==='place'){startPlacement(id);return}}

// --- HUD ---------------------------------------------------------------------
function questInfo(){if(!state.story.firstTankRepaired)return{title:'다시 물이 흐르도록',text:'브루노에게 말을 걸어 첫 수조를 확인하세요.'};if(state.story.stage<=1)return{title:'첫 번째 생명',text:'연못 물가에서 수심 색을 보고 낚시해 생물을 한 마리 잡아보세요.'};if(state.story.stage===2)return{title:'첫 번째 전시',text:'아쿠아리움 메인 수조에 잡은 생물을 한 마리 전시하세요.'};return{title:'작은 재개장',text:'낚시·전시·판매를 이어가며 아쿠아리움을 키워보세요.'}}
function locationName(){if(state.scene==='home')return isFurnitureShop()?'굽이물 마을 · 원목 가구점':'연못 마을 · 주택';if(state.scene==='shop')return'연못 마을 · 마르코 상점';if(state.scene==='aquarium'){const room=ROOM_GEOMETRY.locate(state.player.x,state.player.y);if(room.x||room.y)return `아쿠아리움 · 방 (${room.x}, ${room.y})`;return'연못 마을 · 낡은 아쿠아리움'}const p=state.player;if(villageEdit?.blank){
  const stop=customObjects.village.find(o=>o.asset==='bus-stop');
  if(stop&&dist(p.x,p.y,stop.x+stop.w/2,stop.y+stop.h)<170)return'연못 마을 · 버스정류장';
  if(renewal)return '굽이물 마을 · 리뉴얼';
  if(scaleStudy)return mapMode==='scale-expanded'?'굽이물 마을 · 공간 확장':'굽이물 마을 · 압축 배치';
  if(mapMode==='river')return '굽이물 마을';
  if(mapMode==='village6'&&p.x>=8*TILE&&p.x<16*TILE&&p.y>=10*TILE&&p.y<16*TILE)return'연못 마을 · 중앙 광장';
  return'연못 마을';
}if(p.y<27*TILE)return p.x<14*TILE?'연못 마을 · 버스정류장':'연못 마을 · 아쿠아리움 언덕';if(p.y<38*TILE&&p.x>27*TILE&&p.x<36*TILE)return'연못 마을 · 내리막 계단길';if(pondNorm(p.x,p.y)<1.35)return'연못 마을 · 중앙 연못';if(p.y<46*TILE)return'연못 마을 · 윗마을';if(p.x<40*TILE)return'연못 마을 · 서쪽 주택가';if(p.x>92*TILE)return'연못 마을 · 동쪽 주택가';return'연못 마을'}
let visibleBagSignature='';
function refreshHud(force=false){
  const bucket=Math.floor(performance.now()/250);
  if(!force&&bucket===ui.lastHud)return;
  ui.lastHud=bucket;
  const text=(element,value)=>{if(element.textContent!==value)element.textContent=value;};
  const weather=currentWeather(),quest=questInfo();
  text(dom.dateText,`${state.day}일`);
  text(dom.timeText,fmtTime(state.minute));
  text(dom.weatherText,`${weather.icon} ${weather.name}`);
  text(dom.locationText,locationName());
  text(dom.moneyText,`${state.money}G`);
  text(dom.questTitle,quest.title);
  text(dom.questText,quest.text);
  text(dom.bagUsage,`${uniqueStacks()}/${state.inventory.capacity}`);
  const slots=state.inventory.slots.slice(0,9);
  const signature=slots.map(entry=>entry?`${entry.kind}:${entry.id}:${entry.q}`:'').join('|');
  if(signature!==visibleBagSignature){
    visibleBagSignature=signature;
    dom.bagGrid.innerHTML=slots.map(entry=>{
      if(!entry)return '<div class="bag-slot empty"></div>';
      const name=escapeHtml(bagCatalog[entry.kind][entry.id].name);
      return `<div class="bag-slot" title="${name}"><img class="hud-item-icon" src="${inventoryIcon(entry)}" alt=""><span class="name">${name}</span><span class="qty">×${entry.q}</span></div>`;
    }).join('');
  }
  dom.buildButton.classList.toggle('hidden',state.scene!=='aquarium');
  text(dom.iceBombCount,`×${itemCount('iceBomb')}`);
  updateInteractionHint();
}
function updateInteractionHint(){if(ui.modal||fishing||buildState.active||cast.mode!=='idle'){dom.interactionHint.classList.add('hidden');return}let text='';if(state.scene==='home')text=isFurnitureShop()?'주문대를 선택해 가구 구매 · 출구까지 걸으면 퇴장':'출구까지 걸으면 퇴장';else if(state.scene==='village'){let best=null,bd=76;for(const n of npcs){const d=dist(state.player.x,state.player.y,n.x,n.y);if(d<bd){best=n;bd=d}}const woodworks=customObjects.village.find(o=>o.asset==='furniture-shop'&&furnitureEntranceNearby(o));
  if(woodworks)text='출입문 선택 · 원목 가구점';
  else if(best)text=`좌클릭 · ${best.name}와 대화`;else{for(const b of buildings){const r=tileRect(b),qx=clamp(state.player.x,r.x,r.x+r.w),qy=clamp(state.player.y,r.y,r.y+r.h);if(dist(state.player.x,state.player.y,qx,qy)<78){text=`좌클릭 · ${b.label}`;break}}if(!text&&nearbyBusStop())text='좌클릭 · 버스정류장 확인';if(!text&&canStartCast())text='좌클릭 홀드 · 캐스팅'}}else if(state.scene==='shop'){if(rectContains(shopServiceZone,state.player.x,state.player.y,22))text='좌클릭 · 계산대에서 상점 이용';else if(rectContains(shopExit,state.player.x,state.player.y,90))text='출구까지 걸으면 퇴장'}else{if(dist(state.player.x,state.player.y,aquariumTank.x,aquariumTank.y)<190)text='수조 가까이에서 좌클릭'}if(text){const markup=`<b>●</b> ${text}`;if(dom.interactionHint.innerHTML!==markup)dom.interactionHint.innerHTML=markup;dom.interactionHint.classList.remove('hidden')}else dom.interactionHint.classList.add('hidden')}

// --- Rendering ---------------------------------------------------------------
function lighting(){const h=gameHour();let dark=0,tint=null,shadowLen=7;if(h>=7&&h<16){shadowLen=8}else if(h>=16&&h<20){const t=(h-16)/4;dark=.03+t*.18;tint=`rgba(224,126,70,${.04+t*.12})`;shadowLen=8+18*t}else if(h>=4&&h<7){const t=(h-4)/3;dark=.32*(1-t);tint=`rgba(88,108,151,${.13*(1-t)})`;shadowLen=25-17*t}else{dark=.47;tint='rgba(32,52,96,.22)';shadowLen=5}return{dark:clamp(dark,0,.62),tint,shadowLen}}
const shadowAlpha=()=>(weatherGrade?.shadow??.24)*(1-lighting().dark*.55);
function updateWeatherLighting(now){
  if(!gradeWeather||state.scene!=='village'){
    if(weatherGrade){
      weatherTransition.clear();
      weatherGrade=paintedGrade=weatherTint=null;
      canvas.style.filter='';
    }
    return;
  }
  const weather=visualWeather();
  const profile=developerWorld?.profile(weather)??weatherLighting.DEFAULTS[weather];
  weatherGrade=weatherTransition.update(profile,now);
  const darkness=Math.round(lighting().dark*100)/100;
  // The transition reuses its working object. Recompute during the blend,
  // and after that only when the preset or time-of-day step has changed.
  if(weatherGrade===profile&&paintedGrade===profile&&paintedDarkness===darkness)return;
  paintedGrade=weatherGrade;
  paintedDarkness=darkness;
  const filter=weatherLighting.filter(weatherGrade,darkness);
  if(canvas.style.filter!==filter)canvas.style.filter=filter;
  weatherTint=weatherLighting.tint(weatherGrade,darkness);
}


function traceTilePoly(points,ox=0,oy=0){ctx.beginPath();points.forEach(([x,y],i)=>{const sx=x*TILE-camera.x+ox,sy=y*TILE-camera.y+oy;i?ctx.lineTo(sx,sy):ctx.moveTo(sx,sy)});ctx.closePath()}
function drawLandMass(poly,top,cliff='#4e6749',depth=20){traceTilePoly(poly,0,depth);ctx.fillStyle=cliff;ctx.fill();traceTilePoly(poly);ctx.fillStyle=top;ctx.fill();ctx.strokeStyle='rgba(49,72,48,.6)';ctx.lineWidth=3;ctx.stroke()}
function drawNarrowStairs(){const x=29.55*TILE-camera.x,y=22.2*TILE-camera.y,w=3.9*TILE,h=12.5*TILE;ctx.fillStyle='#52694b';ctx.fillRect(x-18,y,w+36,h);ctx.fillStyle='#bda06d';ctx.fillRect(x,y,w,h);for(let i=0;i<19;i++){const sy=y+i*(h/19);ctx.fillStyle=i%2?'#aa8d5e':'#c7ab76';ctx.fillRect(x,sy,w,5);ctx.fillStyle='rgba(70,53,35,.22)';ctx.fillRect(x,sy+5,w,2)}ctx.fillStyle='#5c774f';for(let i=0;i<9;i++){ctx.fillRect(x-14,y+9+i*42,10,18);ctx.fillRect(x+w+4,y+28+i*42,10,18)}}
const legacyPathData={tiles:Object.fromEntries([...pathTiles.keys()].map(key=>[key,'dirt']))};
function drawRoadTiles(){
  ctx.save();
  const x0=-camera.x,y0=7*TILE-camera.y,w=CONFIG.villageCols*TILE,h=2*TILE;
  ctx.fillStyle='#a89473';ctx.fillRect(x0-4,y0-5,w+8,h+10);
  MAP.drawFloor(ctx,'stone',{x:0,y:7*TILE,w,h},camera.x,camera.y);
  ctx.fillStyle='rgba(220,225,218,.12)';ctx.fillRect(x0,y0+4,w,3);
  ctx.fillStyle='#d9ca83';
  for(let x=10;x<w-10;x+=46)ctx.fillRect(x0+x,y0+h/2-2,28,4);
  const px=4*TILE-camera.x,py=9*TILE-camera.y,pw=6*TILE,ph=3*TILE;
  ctx.fillStyle='#a89473';ctx.fillRect(px-4,py-3,pw+8,ph+6);
  MAP.drawFloor(ctx,'stone',{x:4*TILE,y:9*TILE,w:pw,h:ph},camera.x,camera.y);
  ctx.restore();
}
function drawConifer(t){
  if(t.editorArt){drawEditedObject(t.editorArt);return;}
  const x=t.tx*TILE-camera.x,y=t.ty*TILE-camera.y,s=t.s||1;if(x<-180||x>VIEW.w+180||y<-30||y>VIEW.h+300)return;
  const height=MAP.trees.pineHeight*s*MAP.trees.scale,width=MAP.trees.pineWidth*s*MAP.trees.scale;
  if(ART.draw(ctx,'pine',x-width/2,y-height,width,height))return;
  ctx.save();ctx.fillStyle='rgba(20,29,25,.30)';ctx.beginPath();ctx.ellipse(x+8*s,y+27*s,20*s,7*s,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#5a3f2e';ctx.fillRect(x-3*s,y+2*s,6*s,30*s);
  for(const [dy,w,c] of [[-42,18,'#35684f'],[-29,24,'#2e5d47'],[-14,30,'#274f3c']]){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x,y+dy*s);ctx.lineTo(x-w*s,y+(dy+34)*s);ctx.lineTo(x+w*s,y+(dy+34)*s);ctx.closePath();ctx.fill()}
  ctx.fillStyle='rgba(136,166,132,.23)';ctx.fillRect(x-5*s,y-26*s,3*s,25*s);ctx.restore();
}
let villageLayers=null;
function prepareVillageLayers(){
  const {width,height}=villageEdit;
  function surface(){
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    return canvas;
  }
  const base=surface(),pen=base.getContext('2d');
  pen.imageSmoothingEnabled=false;
  MAP.drawFloor(pen,MAP.floorArt('grass',villageEdit.theme),{x:0,y:0,w:width,h:height});
  MAP.drawTiles(pen,villageEdit,0,0,'grass',true,null,null,false);
  const waves=[];
  for(const [key,depth] of Object.entries(villageEdit.tiles||{})){
    if(!wet(depth))continue;
    const [tx,ty]=key.split(',').map(Number),seed=WATER.hash(tx,ty);
    if((seed>>>4)%5===0)waves.push({x:tx*TILE,y:ty*TILE,seed,depth});
  }
  let terrain=null;
  if(traversalGrid&&!terrainDebug){
    terrain=surface();
    const context=terrain.getContext('2d');
    context.imageSmoothingEnabled=false;
    TERRAIN_ART.draw(context,villageEdit,customObjects.village,traversalGrid);
  }
  villageLayers={base,terrain,waves};
}
function drawVillageGround(){
  const waterTime=animateWater?performance.now():null;
  if(villageLayers){
    ctx.drawImage(villageLayers.base,-camera.x,-camera.y);
    for(const wave of villageLayers.waves){
      const x=wave.x-camera.x,y=wave.y-camera.y;
      if(x>=-TILE&&x<=VIEW.w&&y>=-TILE&&y<=VIEW.h)WATER.drawRipple(ctx,wave.depth,wave.seed,x,y,waterTime);
    }
    return;
  }
  if(villageEdit?.blank){MAP.drawFloor(ctx,MAP.floorArt('grass',villageEdit.theme),{x:0,y:0,w:villageEdit.width,h:villageEdit.height},camera.x,camera.y);MAP.drawTiles(ctx,villageEdit,camera.x,camera.y,'grass',true,waterTime);return;}
  ctx.fillStyle='#3f5f49';ctx.fillRect(0,0,VIEW.w,VIEW.h);
  ctx.save();ctx.translate(-camera.x,-camera.y);ctx.fillStyle='#304c3d';for(let x=-180;x<CONFIG.villageCols*TILE+260;x+=320){ctx.beginPath();ctx.moveTo(x,270);ctx.lineTo(x+95,90+(Math.abs(x/320)%3)*34);ctx.lineTo(x+190,150);ctx.lineTo(x+340,270);ctx.closePath();ctx.fill()}ctx.restore();
  for(const t of darkForest)drawConifer(t);
  drawLandMass(UPPER_LAND,'#77a56b','#4c6548',26);
  drawLandMass(LOWER_LAND,'#86b474','#577451',16);
  drawRoadTiles();
  drawNarrowStairs();
  MAP.drawTiles(ctx,legacyPathData,camera.x,camera.y);
  ctx.save();ctx.translate(-camera.x,-camera.y);
  for(const g of grassTufts){if(!isVillageLandPoint(g.x,g.y)||pondNorm(g.x,g.y)<1.12)continue;if(pathTiles.has(`${Math.floor(g.x/TILE)},${Math.floor(g.y/TILE)}`))continue;ctx.fillStyle=g.t>.65?'#628f58':'#70a063';ctx.fillRect(Math.round(g.x),Math.round(g.y),2,5);ctx.fillRect(Math.round(g.x+4),Math.round(g.y+2),2,4)}
  for(const f of flowerPatches){if(f.editorArt){const o=f.editorArt;ctx.fillStyle=f.c;ctx.fillRect(o.x,o.y,o.w,o.h);continue;}if(!isVillageLandPoint(f.x,f.y)||pondNorm(f.x,f.y)<1.1)continue;if(pathTiles.has(`${Math.floor(f.x/TILE)},${Math.floor(f.y/TILE)}`))continue;ctx.fillStyle='#4e7d4e';ctx.fillRect(Math.round(f.x),Math.round(f.y),2,7);ctx.fillStyle=f.c;ctx.fillRect(Math.round(f.x-2),Math.round(f.y-2),6,4)}
  ctx.restore();
  const original=noOriginalPond()?null:pond;
  if(original)drawPond(waterTime);
  MAP.drawTiles(ctx,villageEdit,camera.x,camera.y,undefined,true,waterTime,original);drawBusStop();
}
function drawPond(waterTime){
  WATER.drawLegacy(ctx,pond,camera.x,camera.y,waterTime);
  for(const st of shoreStones){const q=w2s(st.x,st.y);ctx.fillStyle='#43534d';ctx.beginPath();ctx.ellipse(q.x,q.y,st.s,st.s*.56,-.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#67756d';ctx.fillRect(q.x-st.s*.45,q.y-st.s*.3,st.s*.8,2)}
  for(const r of shoreReeds){const q=w2s(r.x,r.y);ctx.strokeStyle='#537d4d';ctx.lineWidth=2;for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(q.x+i*3,q.y+4);ctx.lineTo(q.x+i*4-2,q.y-r.h+i*2);ctx.stroke()}ctx.fillStyle='#6e8b50';ctx.fillRect(q.x+2,q.y-r.h-4,3,7)}
  for(const l of lilyPads){const q=w2s(l.x,l.y);ctx.fillStyle='#4e9569';ctx.beginPath();ctx.ellipse(q.x,q.y,l.s,l.s*.55,-.15,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(34,91,70,.55)';ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(q.x+l.s*.8,q.y-1);ctx.stroke();if(l.flower){ctx.fillStyle='#f0bfd1';ctx.fillRect(q.x-2,q.y-3,5,5)}}
}
function drawBusStop(){const s=w2s(busShelter.x,busShelter.y),L=lighting();if(ART.draw(ctx,'bus-stop',s.x,s.y-20,busShelter.w,100))return;ctx.fillStyle=`rgba(40,42,31,${shadowAlpha()})`;ctx.fillRect(s.x+L.shadowLen,s.y+48,busShelter.w,36);ctx.fillStyle='#6b4a30';ctx.fillRect(s.x,s.y+31,busShelter.w,8);ctx.fillRect(s.x+8,s.y+39,7,56);ctx.fillRect(s.x+busShelter.w-15,s.y+39,7,56);ctx.fillStyle='#d6bd82';ctx.fillRect(s.x+30,s.y+66,80,9);ctx.fillStyle='#294d63';ctx.fillRect(s.x+busShelter.w+12,s.y+2,7,94);ctx.fillStyle='#f3e3a9';ctx.fillRect(s.x+busShelter.w-3,s.y+2,37,28);pixelText('BUS',s.x+busShelter.w+15,s.y+21,9,'#294d63','center');pixelText('버스정류장',s.x+busShelter.w*.5,s.y+116,9,'#fff0bd','center')}
function drawBuilding(b){
  const r=tileRect(b);if(!visible(rect(r.x-28,r.y-48,r.w+56,r.h+75)))return;const s=w2s(r.x,r.y),L=lighting();
  const legacyHouseArt={workshop:'house-wood',homeA:'house-small',homeB:'house-standard',homeC:'house-large',homeD:'house-wood'};
  if(ART.draw(ctx,MAP.villageArt(legacyHouseArt[b.id]||b.kind,villageEdit?.theme),s.x,s.y-12,r.w,r.h+12)){
    if(b.kind==='workshop')pixelText(b.label,s.x+r.w/2,s.y+r.h+14,9,'#fff0bd','center');
    return;
  }
  ctx.fillStyle=`rgba(38,43,31,${shadowAlpha()})`;ctx.beginPath();ctx.ellipse(s.x+r.w*.52+L.shadowLen,s.y+r.h+8,r.w*.48,18,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#73644f';ctx.fillRect(s.x+8,s.y+r.h-25,r.w-16,22);for(let x=15;x<r.w-25;x+=34){ctx.fillStyle=(x/34)%2?'#665947':'#80705a';ctx.fillRect(s.x+x,s.y+r.h-20,24,7)}
  ctx.fillStyle=b.wall;ctx.fillRect(s.x+7,s.y+68,r.w-14,r.h-88);ctx.fillStyle='#67472f';ctx.fillRect(s.x+8,s.y+66,8,r.h-67);ctx.fillRect(s.x+r.w-16,s.y+66,8,r.h-67);for(let x=55;x<r.w-55;x+=76)ctx.fillRect(s.x+x,s.y+70,6,r.h-96);
  ctx.fillStyle='#46352d';ctx.beginPath();ctx.moveTo(s.x-17,s.y+72);ctx.lineTo(s.x+r.w*.5,s.y-13);ctx.lineTo(s.x+r.w+17,s.y+72);ctx.lineTo(s.x+r.w+12,s.y+82);ctx.lineTo(s.x-12,s.y+82);ctx.closePath();ctx.fill();
  ctx.fillStyle=b.roof;ctx.beginPath();ctx.moveTo(s.x-13,s.y+68);ctx.lineTo(s.x+r.w*.5,s.y-9);ctx.lineTo(s.x+r.w+13,s.y+68);ctx.lineTo(s.x+r.w+8,s.y+76);ctx.lineTo(s.x-8,s.y+76);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(70,48,39,.24)';ctx.lineWidth=2;for(let yy=19;yy<68;yy+=12){const half=(r.w*.5+13)*(yy/77);ctx.beginPath();ctx.moveTo(s.x+r.w*.5-half,s.y-9+yy);ctx.lineTo(s.x+r.w*.5+half,s.y-9+yy);ctx.stroke()}
  ctx.fillStyle='#503b2e';ctx.fillRect(s.x-10,s.y+73,r.w+20,9);
  for(let x=42;x<r.w-58;x+=84){ctx.fillStyle='#584133';ctx.fillRect(s.x+x-5,s.y+98,41,37);ctx.fillStyle=isNight()?'#f0d17f':'#abd6d4';ctx.fillRect(s.x+x,s.y+103,31,25);ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(s.x+x+4,s.y+106,4,17);ctx.fillStyle='#8a5543';ctx.fillRect(s.x+x-3,s.y+132,37,7);ctx.fillStyle='#629451';ctx.fillRect(s.x+x+6,s.y+125,5,8);ctx.fillRect(s.x+x+21,s.y+124,5,9)}
  const doorX=s.x+r.w*.5-19;ctx.fillStyle='#4e3525';ctx.fillRect(doorX,s.y+r.h-84,38,64);ctx.fillStyle='#795239';ctx.fillRect(doorX+4,s.y+r.h-79,30,59);ctx.fillStyle='#e1ba61';ctx.fillRect(doorX+28,s.y+r.h-51,4,4);ctx.fillStyle='#7a5a3c';ctx.fillRect(doorX-14,s.y+r.h-21,66,9);ctx.fillStyle='#a48258';ctx.fillRect(doorX-21,s.y+r.h-12,80,9);
  if(b.kind!=='shop'){ctx.fillStyle='#68544a';ctx.fillRect(s.x+r.w*.72,s.y+8,21,43);ctx.fillStyle='#453731';ctx.fillRect(s.x+r.w*.72-3,s.y+4,27,7)}
  if(b.sign){ctx.fillStyle='#523b2a';ctx.fillRect(s.x+r.w*.5-65,s.y+69,130,27);pixelText(b.sign,s.x+r.w*.5,s.y+88,10,'#ffe6a5','center')}
  if(b.kind==='shop'){ctx.fillStyle='#7d5132';ctx.fillRect(s.x+16,s.y+r.h-42,60,34);ctx.fillStyle='#caa661';ctx.fillRect(s.x+13,s.y+r.h-48,66,7);for(let i=0;i<3;i++){ctx.fillStyle=['#d8bb61','#86aa63','#d98b78'][i];ctx.fillRect(s.x+23+i*16,s.y+r.h-34,11,12)}}
  if(b.kind==='workshop'){ctx.fillStyle='#69482f';ctx.fillRect(s.x+r.w-78,s.y+r.h-48,60,37);ctx.fillStyle='#a5aca8';ctx.fillRect(s.x+r.w-57,s.y+r.h-72,8,29);ctx.fillRect(s.x+r.w-65,s.y+r.h-70,25,7)}
  if(b.kind==='aquarium'){ctx.fillStyle='#718278';ctx.fillRect(s.x+15,s.y+r.h-51,27,49);ctx.fillStyle='#9d8d75';ctx.fillRect(s.x+r.w-40,s.y+r.h-62,22,61);ctx.fillStyle='#b8c8bd';ctx.fillRect(s.x+r.w*.5-66,s.y+38,132,22);pixelText('낚시 아쿠아리움',s.x+r.w*.5,s.y+54,9,'#405149','center')}
}
function drawTree(t){if(t.editorArt){drawEditedObject(t.editorArt);return;}const s=w2s(t.x,t.y);if(s.x<-165||s.y<-30||s.x>VIEW.w+165||s.y>VIEW.h+220)return;if(ART.draw(ctx,t.blossom?'tree':'pine',s.x-MAP.trees.deciduousWidth*t.s*MAP.trees.scale/2,s.y-MAP.trees.deciduousHeight*t.s*MAP.trees.scale,MAP.trees.deciduousWidth*t.s*MAP.trees.scale,MAP.trees.deciduousHeight*t.s*MAP.trees.scale))return;const L=lighting();ctx.fillStyle=`rgba(42,47,33,${shadowAlpha()})`;ctx.beginPath();ctx.ellipse(s.x+L.shadowLen,s.y+30,31*t.s,10*t.s,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#68472d';ctx.fillRect(s.x-6*t.s,s.y,12*t.s,40*t.s);const c1=t.blossom?'#dca3b8':'#4f8559',c2=t.blossom?'#efbdca':'#66a064';for(const[dx,dy,r]of[[-18,-12,19],[12,-20,22],[0,-39,21],[24,-4,16],[-27,-31,16]]){ctx.fillStyle=((dx+dy)%3)?c1:c2;ctx.beginPath();ctx.arc(s.x+dx*t.s,s.y+dy*t.s,r*t.s,0,Math.PI*2);ctx.fill()}}
function drawRock(rc){const s=w2s(rc.x,rc.y);if(ART.draw(ctx,'rock',s.x,s.y,rc.w,rc.h))return;ctx.fillStyle=`rgba(32,38,30,${shadowAlpha()})`;ctx.beginPath();ctx.ellipse(s.x+rc.w*.55,s.y+rc.h*.9,rc.w*.5,rc.h*.25,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#4e5a53';ctx.beginPath();ctx.moveTo(s.x+3,s.y+rc.h);ctx.lineTo(s.x+rc.w*.2,s.y+rc.h*.28);ctx.lineTo(s.x+rc.w*.62,s.y+2);ctx.lineTo(s.x+rc.w,s.y+rc.h*.45);ctx.lineTo(s.x+rc.w*.9,s.y+rc.h);ctx.closePath();ctx.fill()}

function drawPerson(x,y,style,dir,moving,name,isPlayer=false,npcId=null){
  const s=w2s(x,y);if(s.x<-55||s.y<-75||s.x>VIEW.w+55||s.y>VIEW.h+75)return;
  if(isPlayer&&ART.character(ctx,s.x,s.y,dir,moving,performance.now()))return;
  if(npcId&&ART.character(ctx,s.x,s.y,dir,moving,performance.now(),'npc-'+npcId)){
    if(name)pixelText(name,s.x,s.y-36,9,'#fff0bd','center');
    return;
  }
  const frame=moving?Math.floor(performance.now()/140)%2:0,bob=moving?(frame?1:-1):0,step=moving?(frame?3:-3):0,skin=style.skin||'#e2b18c',hair=style.hair||'#49352f',body=style.body||'#416a91',accent=style.accent||'#fff';
  ART.characterShadow(ctx,s.x,s.y);
  ctx.save();
  ctx.translate(Math.round(s.x),Math.round(s.y)+ART.groundOffset);
  ctx.scale(ART.characterScale,ART.characterScale);
  ctx.translate(0,-29+bob);
  if(isPlayer){ctx.fillStyle='#4c3729';if(dir==='up')ctx.fillRect(-11,-7,22,20);else if(dir==='left')ctx.fillRect(7,-6,8,18);else if(dir==='right')ctx.fillRect(-15,-6,8,18);else{ctx.fillRect(-12,-3,5,14);ctx.fillRect(7,-3,5,14)}}
  ctx.fillStyle='#342820';ctx.fillRect(-10,-24,20,21);ctx.fillStyle=skin;ctx.fillRect(-8,-21,16,15);ctx.fillStyle=hair;ctx.fillRect(-10,-26,20,8);ctx.fillRect(-10,-21,4,9);ctx.fillRect(6,-21,4,9);ctx.fillRect(-6,-28,12,3);
  ctx.fillStyle='#33271f';ctx.fillRect(-11,-5,22,23);ctx.fillStyle=body;ctx.fillRect(-9,-3,18,19);
  if(isPlayer){ctx.fillStyle='#f1ead4';ctx.fillRect(-9,-3,18,7);ctx.fillRect(-12,0,4,11);ctx.fillRect(8,0,4,11);ctx.fillStyle='#416a91';ctx.fillRect(-6,3,12,14);ctx.fillRect(-8,1,3,15);ctx.fillRect(5,1,3,15);ctx.fillStyle='#d8c06d';ctx.fillRect(-5,5,2,2);ctx.fillRect(3,5,2,2);ctx.fillStyle='#315678';ctx.fillRect(-5,9,10,2)}else{ctx.fillStyle=accent;ctx.fillRect(-8,0,16,5);ctx.fillStyle=skin;ctx.fillRect(-12,1,3,10);ctx.fillRect(9,1,3,10)}
  ctx.fillStyle='#3a2b23';ctx.fillRect(-8+step,16,6,10);ctx.fillRect(2-step,16,6,10);ctx.fillStyle=isPlayer?'#5d3f2a':'#4a3528';ctx.fillRect(-9+step,24,7,5);ctx.fillRect(2-step,24,7,5);
  if(dir!=='up'){const eyeShift=dir==='left'?-2:dir==='right'?2:0;ctx.fillStyle='#f7f1df';if(isPlayer){ctx.fillRect(-5+eyeShift,-16,4,3);ctx.fillRect(2+eyeShift,-16,4,3)}ctx.fillStyle='#26231f';ctx.fillRect(-4+eyeShift,-15,2,2);ctx.fillRect(3+eyeShift,-15,2,2);ctx.fillStyle='#b86f61';ctx.fillRect(-1+eyeShift,-10,3,1)}
  ctx.restore();if(name)pixelText(name,s.x,s.y-31,9,'#fff0bd','center')
}
function drawVisitor(v){
  drawPerson(v.x,v.y,{hair:'#514038',body:v.shirt,accent:'#e4d39e',skin:'#dca67c'},v.dir,
    v.phase==='moving'||v.phase==='leaving',null,false);
  const marker=v.phase==='reacting'?(VISITORS.satisfaction(v.memory)>=80?'♥':'♪'):
    v.phase==='viewing'&&v.timer>v.profile.dwell-.6?'!':'';
  if(marker){const point=w2s(v.x,v.y);pixelText(marker,point.x,point.y-36,13,'#fff0ad','center');}
}
function drawEntities(originVisible=true,aquarium=false){const list=[];
  if(aquarium)for(const item of state.placed){
    if(item.stored||BUILD_DEFS[item.type].ground)continue;
    const box=placedRect(item);
    if(visible(furnitureBounds(item,box),0))list.push({y:box.y+box.h,fn:()=>drawFurniture(item,box,false)});
  }
  if(state.scene==='village'){for(const n of npcs)list.push({y:n.y,fn:()=>drawPerson(n.x,n.y,n.style,n.dir,n.moving,n.id.startsWith('resident')?null:n.name,false,n.id)})}else if(state.scene==='shop'){list.push({y:shopMarco.y,fn:()=>drawPerson(shopMarco.x,shopMarco.y,shopMarco.style,shopMarco.dir,false,'마르코',false)})}else if(originVisible){for(const o of customObjects.aquarium)if(!isGroundObject(o.asset))list.push({y:o.y+o.h+o.depth,fn:()=>drawEditedObject(o)});}if(aquarium)for(const v of visualVisitors){if(visible(rect(v.x,v.y,1,1),45))list.push({y:v.y,fn:()=>drawVisitor(v)});}list.push({y:state.player.y,fn:()=>drawPerson(state.player.x,state.player.y,{hair:'#4b342c',body:'#416a91',accent:'#f1ead4',skin:'#efc29d'},state.player.dir,input.keys.size>0&&!ui.modal&&!buildState.active,null,true)});list.sort((a,b)=>a.y-b.y);if(measuringPerformance)drawnObjects+=list.length;for(const e of list)e.fn()}
function drawCastStuff(){if(state.scene!=='village')return;if(cast.mode==='charging'&&cast.landing){const a=w2s(state.player.x,state.player.y),b=w2s(cast.landing.x,cast.landing.y);ctx.save();ctx.setLineDash([7,7]);ctx.strokeStyle='#fff0a8d9';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a.x,a.y-10);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=cast.depth?DEPTH[cast.depth].color:'#cf6b64';ctx.beginPath();ctx.arc(b.x,b.y,9,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff5cf';ctx.stroke();ctx.restore()}if(['waiting','bite'].includes(cast.mode)&&cast.landing){const b=w2s(cast.landing.x,cast.landing.y);ctx.save();ctx.translate(b.x,b.y+Math.sin(cast.pulse)*2);ctx.fillStyle='#f6f0de';ctx.fillRect(-3,-8,6,8);ctx.fillStyle='#d95b4e';ctx.fillRect(-3,-12,6,5);ctx.fillStyle='#283d47';ctx.fillRect(-1,-17,2,5);ctx.restore()}}
const villageDrawList=[];
function drawVillage(){
  drawVillageGround();drawEditorObjects(true);
  if(villageLayers?.terrain)ctx.drawImage(villageLayers.terrain,-camera.x,-camera.y);
  else if(traversalGrid)TERRAIN_ART.draw(ctx,villageEdit,customObjects.village,traversalGrid,camera.x,camera.y,false,terrainDebug);
  drawCastStuff();
  const list=villageDrawList;
  list.length=0;
  for(const entry of villageStaticDrawables)if(visible(entry.bounds,0))list.push(entry);
  for(const n of npcs){
    if(!visible({x:n.x-42,y:n.y-60,w:84,h:70},0))continue;
    if(!n.drawEntry)n.drawEntry={y:0,fn:()=>drawPerson(n.x,n.y,n.style,n.dir,n.moving,n.id.startsWith('resident')?null:n.name,false,n.id)};
    n.drawEntry.y=n.y+ART.groundOffset;
    list.push(n.drawEntry);
  }
  playerDrawEntry.y=state.player.y+ART.groundOffset;
  list.push(playerDrawEntry);
  list.sort(compareDepth);
  if(measuringPerformance)drawnObjects=list.length;
  for(const entry of list)entry.fn();
}
const compareDepth=(a,b)=>a.y-b.y;
const playerDrawEntry={y:0,fn:()=>drawPerson(state.player.x,state.player.y,playerStyle,state.player.dir,
  input.keys.size>0&&!ui.modal&&!buildState.active,null,true)};
const playerStyle={hair:'#4b342c',body:'#416a91',accent:'#f1ead4',skin:'#efc29d'};
function prepareVillageDrawables(){
  const entries=[];
  for(const b of buildings){
    const r=tileRect(b);
    entries.push({bounds:rect(r.x-28,r.y-48,r.w+56,r.h+75),y:(editedCollision.get(b)?editedCollision.get(b).y+editedCollision.get(b).h:r.y+r.h)+(editedDepth.get(b)||0),fn:()=>drawBuilding(b)});
  }
  for(const r of rocks)entries.push({bounds:rect(r.x-32,r.y-32,r.w+64,r.h+64),y:r.y+r.h+(editedDepth.get(r)||0),fn:()=>drawRock(r)});
  for(const t of trees)entries.push({bounds:t.editorArt||rect(t.x-165,t.y-220,330,250),y:t.y+(editedDepth.get(t)||0),fn:()=>drawTree(t)});
  for(const t of conifers)entries.push({bounds:t.editorArt||rect(t.tx*TILE-165,t.ty*TILE-220,330,300),y:t.ty*TILE+(editedDepth.get(t)||0),fn:()=>drawConifer(t)});
  for(const o of customObjects.village)if(!isVillageGroundDecoration(o)&&!TRAVERSAL.passage(o.asset)){
    const foot=o.collision?o.collision.y+o.collision.h:o.h;
    entries.push({bounds:o,y:o.y+foot+o.depth,fn:()=>drawEditedObject(o)});
  }
  return entries;
}

function visibleAquariumRooms(){return roomView().visible(camera.x,camera.y,VIEW.w,VIEW.h)}
function drawAquariumRoom(room,view){
  const {w,h,wall}=ROOM_GEOMETRY;
  const x=room.x*w,y=room.y*h,screen=w2s(x,y);
  const home=room.x===0&&room.y===0;
  ctx.fillStyle=home?'#795240':'#694634';
  ctx.fillRect(screen.x,screen.y,w,h);
  MAP.drawFloor(ctx,'ceramic',{x:x+wall,y:y+wall,w:w-wall*2,h:h-wall*2},camera.x,camera.y);
  if(home){
    MAP.drawTiles(ctx,editedMap?.scenes.aquarium,camera.x,camera.y);
    drawEditorObjects(true);
  }
  if(!home||compactLayout){
    // Interior trim belongs to the wall band. Passage floor is drawn over it.
    ctx.fillStyle='#a77356';
    ctx.fillRect(screen.x+wall,screen.y+wall-10,w-wall*2,10);
    ctx.fillRect(screen.x+wall-8,screen.y+wall,8,h-wall*2);
    ctx.fillRect(screen.x+w-wall,screen.y+wall,8,h-wall*2);
    ctx.fillRect(screen.x+wall,screen.y+h-wall,w-wall*2,8);
    ctx.fillStyle='#543626';
    ctx.fillRect(screen.x+wall,screen.y+wall-14,w-wall*2,4);
  }
  for(const door of view.doors(room)){
    MAP.drawFloor(ctx,'ceramic',door,camera.x,camera.y);
    const point=w2s(door.x,door.y);
    ctx.fillStyle='#b88764';
    if(door.dx){
      ctx.fillRect(point.x,point.y-4,door.w,4);
      ctx.fillRect(point.x,point.y+door.h,door.w,4);
    }else{
      ctx.fillRect(point.x-4,point.y,4,door.h);
      ctx.fillRect(point.x+door.w,point.y,4,door.h);
    }
  }
}
function drawAquarium(){
  const view=roomView(),visible=visibleAquariumRooms();
  ctx.fillStyle=!compactLayout&&state.aquarium.rooms.length===1?'#795240':'#392c27';
  ctx.fillRect(0,0,VIEW.w,VIEW.h);
  for(const room of visible)drawAquariumRoom(room,view);
  const originVisible=visible.some(room=>room.x===0&&room.y===0);
  for(const item of state.placed){
    if(!item.stored&&BUILD_DEFS[item.type].ground)drawFurniture(item);
  }
  if(originVisible){
    drawInteriorTank();
    for(const decoration of layout.decorations){
      const bounds=decorationEdits.has(decoration)?decorationEdits.get(decoration):worldBox(decoration.bounds);
      if(!bounds)continue;
      const screen=w2s(bounds.x,bounds.y);
      ART.draw(ctx,decoration.id,screen.x,screen.y,bounds.w,bounds.h);
    }
  }
  drawEntities(originVisible,true);
  if(originVisible){
    const exit=w2s(aquariumExit.x,aquariumExit.y);
    ctx.fillStyle='#6a4830';ctx.fillRect(exit.x,exit.y,aquariumExit.w,aquariumExit.h);
    pixelText('마을로',exit.x+aquariumExit.w/2,exit.y+aquariumExit.h/2+4,9,'#ffe9ad','center');
  }
}
function drawInteriorTank(){if(!visible(aquariumTank,34))return;if(measuringPerformance)drawnObjects++;const s=w2s(aquariumTank.x,aquariumTank.y),L=lighting();ctx.fillStyle=`rgba(40,40,30,${shadowAlpha()})`;ctx.fillRect(s.x+L.shadowLen,s.y+L.shadowLen*.5,aquariumTank.w,aquariumTank.h);ctx.fillStyle=state.story.firstTankRepaired?'rgba(39,109,126,.84)':'rgba(66,84,84,.72)';ctx.fillRect(s.x,s.y,aquariumTank.w,aquariumTank.h);ctx.strokeStyle='#49382a';ctx.lineWidth=10;ctx.strokeRect(s.x,s.y,aquariumTank.w,aquariumTank.h);if(state.story.firstTankRepaired){ART.draw(ctx,'tank',s.x,s.y,aquariumTank.w,aquariumTank.h);let i=0;for(const[id,q]of Object.entries(state.aquarium.displayed))for(let k=0;k<q&&i<20;k++,i++)drawExhibitFish(id,s.x+45+(i*67%(aquariumTank.w-90)),s.y+42+((i*43)%(aquariumTank.h-75)),SPECIES[id].rarity==='고급'?'#e6c268':'#d4ddbb',i%2?1:-1)}pixelText('메인 수조',s.x+aquariumTank.w*.5,s.y-10,10,'#fff0bd','center')}
function furnitureBounds(item,box){
  const d=BUILD_DEFS[item.type];
  const height=d.ground?box.h:box.h+d.artHeight-d.th*TILE;
  return rect(box.x,box.y+box.h-height,box.w,height);
}
function drawFurniture(item,box=placedRect(item),count=true){
  const d=BUILD_DEFS[item.type],bounds=furnitureBounds(item,box);
  if(!visible(bounds,0))return;
  if(count&&measuringPerformance)drawnObjects++;
  const at=w2s(bounds.x,bounds.y),asset='interior-'+d.asset;
  if(d.ground&&item.rot%2){
    ctx.save();ctx.translate(at.x+bounds.w,at.y);ctx.rotate(Math.PI/2);
    if(!ART.draw(ctx,asset,0,0,bounds.h,bounds.w))ART.draw(ctx,d.asset,0,0,bounds.h,bounds.w);
    ctx.restore();
  }else if(!ART.draw(ctx,asset,at.x,at.y,bounds.w,bounds.h))ART.draw(ctx,d.asset,at.x,at.y,bounds.w,bounds.h);
  if(!d.capacity||!Object.keys(item.fish||{}).length)return;
  const glass={x:at.x+bounds.w*3/32,y:at.y+bounds.h*6/24,
    w:bounds.w*26/32,h:bounds.h*11/24};
  const scale=Math.min(.5,glass.w/60);
  ctx.save();
  ctx.beginPath();
  ctx.rect(glass.x,glass.y,glass.w,glass.h);
  ctx.clip();
  let i=0;
  for(const [id,quantity] of Object.entries(item.fish)){
    for(let j=0;j<quantity&&i<d.capacity;j++,i++){
      drawExhibitFish(id,glass.x+glass.w*(i%2?3:1)/4,
        glass.y+glass.h*(i<2?1:3)/4,SPECIES[id].rarity==='고급'?'#e5c266':'#d8e2c2',i%2?1:-1,scale);
    }
  }
  ctx.restore();
}
function drawShop(){ctx.fillStyle='#6b5139';ctx.fillRect(0,0,VIEW.w,VIEW.h);const W=CONFIG.shopCols*TILE,H=CONFIG.shopRows*TILE;MAP.drawFloor(ctx,'wood',{x:2*TILE,y:2*TILE,w:W-4*TILE,h:H-4*TILE},camera.x,camera.y);MAP.drawTiles(ctx,editedMap?.scenes.shop,camera.x,camera.y);drawEditorObjects(true);const c=w2s(shopCounter.x,shopCounter.y);ctx.fillStyle='#6c472d';ctx.fillRect(c.x,c.y,shopCounter.w,shopCounter.h);ctx.fillStyle='#a77746';ctx.fillRect(c.x,c.y,shopCounter.w,12);pixelText('마르코의 계산대',c.x+shopCounter.w/2,c.y-10,10,'#ffe4a2','center');for(const sh of shopShelves){const s=w2s(sh.x,sh.y);ctx.fillStyle='#6f4a31';ctx.fillRect(s.x,s.y,sh.w,sh.h);ctx.fillStyle='#b3814d';for(let y=10;y<sh.h-8;y+=28){ctx.fillRect(s.x+5,s.y+y,sh.w-10,5);for(let x=10;x<sh.w-12;x+=21){ctx.fillStyle=((x+y)/7)%2?'#d2b35e':'#6f9b5c';ctx.fillRect(s.x+x,s.y+y-12,9,10)}}}const e=w2s(shopExit.x,shopExit.y);ctx.fillStyle='#65432b';ctx.fillRect(e.x,e.y,shopExit.w,shopExit.h);pixelText('마을로 나가기',e.x+shopExit.w/2,e.y+shopExit.h/2+4,9,'#ffe9ad','center');ctx.fillStyle='#b76558';ctx.fillRect(w2s(14*TILE,11*TILE).x,w2s(14*TILE,11*TILE).y,6*TILE,2*TILE);pixelText('미끼 · 낚시용품',w2s(17*TILE,12*TILE).x,w2s(17*TILE,12*TILE).y,10,'#fff0bd','center');drawEditorObjects(false);drawEntities()}

function drawBuildGhost(){if(!buildState.active)return;const d=BUILD_DEFS[buildState.type],swap=buildState.rot%2===1,rc=rect(buildState.tx*TILE,buildState.ty*TILE,(swap?d.th:d.tw)*TILE,(swap?d.tw:d.th)*TILE),s=w2s(rc.x,rc.y);ctx.save();ctx.globalAlpha=.68;
  drawFurniture({...buildState,fish:buildState.source?.fish},rc,false);
  ctx.globalAlpha=.38;ctx.fillStyle=buildState.valid?'#9fe0b3':'#e28d82';ctx.fillRect(s.x,s.y,rc.w,rc.h);ctx.strokeStyle='#fff6d5';for(let x=0;x<=rc.w;x+=TILE){ctx.beginPath();ctx.moveTo(s.x+x,s.y);ctx.lineTo(s.x+x,s.y+rc.h);ctx.stroke()}for(let y=0;y<=rc.h;y+=TILE){ctx.beginPath();ctx.moveTo(s.x,s.y+y);ctx.lineTo(s.x+rc.w,s.y+y);ctx.stroke()}ctx.restore()}
const lightTextures=new Map();
const lightColors={amber:'255,199,114',cream:'255,222,163',aqua:'127,227,219'};
function lightTexture(color){
  if(lightTextures.has(color))return lightTextures.get(color);
  const surface=document.createElement('canvas');
  surface.width=64;surface.height=64;
  const pen=surface.getContext('2d');
  const gradient=pen.createRadialGradient(32,32,0,32,32,32);
  const rgb=lightColors[color];
  gradient.addColorStop(0,`rgba(${rgb},.82)`);
  gradient.addColorStop(.28,`rgba(${rgb},.54)`);
  gradient.addColorStop(.68,`rgba(${rgb},.18)`);
  gradient.addColorStop(1,`rgba(${rgb},0)`);
  pen.fillStyle=gradient;pen.fillRect(0,0,64,64);
  lightTextures.set(color,surface);
  return surface;
}
const villageLights=[];
function buildingLights(box,strong){
  const {x,y,w,h}=box;
  const power=strong?1:.67;
  return [[x+w*.27,y+h*.72,Math.min(80,w*.48),35,'amber',power*.61,true],
    [x+w*.73,y+h*.72,Math.min(80,w*.48),35,'amber',power*.61,true],
    [x+w*.5,y+h*.87,Math.min(66,w*.4),49,'cream',power*.82,true],
    [x+w*.5,y+h+7,Math.min(110,w*.65),46,'amber',power*.65,false]];
}
function prepareVillageLights(){
  for(const building of buildings)villageLights.push(...buildingLights(tileRect(building),building.kind!=='house'));
  for(const o of customObjects.village){
    if(o.room)villageLights.push(...buildingLights(o,o.asset==='furniture-shop'));
    if(o.asset==='lamp')villageLights.push([o.x+o.w*.48,o.y+o.h*.24,81,82,'cream',.70,true],
      [o.x+o.w*.48,o.y+o.h,95,45,'amber',.66,false]);
  }
}
function drawLight(x,y,rx,ry,color,weight,fixture=false){
  const sx=x-camera.x,sy=y-camera.y;
  if(sx+rx<0||sy+ry<0||sx-rx>VIEW.w||sy-ry>VIEW.h)return;
  ctx.globalAlpha=clamp(weight,0,1);
  ctx.drawImage(lightTexture(color),Math.round(sx-rx),Math.round(sy-ry),rx*2,ry*2);
  if(fixture){
    ctx.globalAlpha*=.65;
    ctx.fillStyle='#f9d995';
    ctx.fillRect(Math.round(sx)-2,Math.round(sy)-2,4,4);
  }
}
function drawLighting(){
  const light=lighting(),outside=state.scene==='village';
  if(outside&&light.tint){ctx.fillStyle=light.tint;ctx.fillRect(0,0,VIEW.w,VIEW.h);}
  const dark=light.dark*(outside?1:.42);
  if(dark){
    ctx.fillStyle=`rgba(13,24,43,${dark})`;
    ctx.fillRect(0,0,VIEW.w,VIEW.h);
  }
  if(outside&&weatherTint){ctx.fillStyle=weatherTint;ctx.fillRect(0,0,VIEW.w,VIEW.h);}
  const intensity=clamp(light.dark/.47,0,1);
  if(intensity<.01)return;
  ctx.save();ctx.globalCompositeOperation='screen';
  if(outside){
    for(const [x,y,rx,ry,color,power,fixture] of villageLights)drawLight(x,y,rx,ry,color,power*intensity,fixture);
  }else if(state.scene==='home'){
    const room=activeHome.room,shop=isFurnitureShop();
    drawLight(room.width*.30,room.height*.28,110,91,'amber',intensity*.56);
    drawLight(room.width*.70,room.height*.31,102,95,'cream',intensity*.56);
    if(shop&&furnitureCounter()){
      const counter=furnitureCounter();
      drawLight(counter.x+counter.w/2,counter.y+counter.h*.55,91,64,'amber',intensity*.57);
    }
    for(const item of room.objects)if(!item.removed&&item.asset==='lamp')
      drawLight(item.x+item.w*.5,item.y+item.h*.22,61,62,'cream',intensity*.62,true);
  }else if(state.scene==='shop'){
    drawLight(shopCounter.x+shopCounter.w/2,shopCounter.y+30,205,95,'amber',intensity*.61);
    for(const shelf of shopShelves)drawLight(shelf.x+shelf.w/2,shelf.y+shelf.h*.45,100,102,'cream',intensity*.48);
  }else if(state.scene==='aquarium'){
    const {w,h}=ROOM_GEOMETRY;
    for(const room of visibleAquariumRooms()){
      const x=room.x*w,y=room.y*h;
      drawLight(x+w*.28,y+h*.62,136,108,'cream',intensity*.36);
      drawLight(x+w*.72,y+h*.62,136,108,'cream',intensity*.36);
      for(const door of roomView().doors(room))drawLight(door.x+door.w/2,door.y+door.h/2,67,52,'amber',intensity*.38);
    }
    drawLight(aquariumTank.x+aquariumTank.w/2,aquariumTank.y+aquariumTank.h*.62,204,110,'aqua',intensity*.48);
    for(const item of state.placed)if(!item.stored&&(item.type==='lamp'||item.type==='smallTank')){
      const box=furnitureBounds(item,placedRect(item)),lamp=item.type==='lamp';
      drawLight(box.x+box.w/2,box.y+box.h*(lamp?.20:.52),lamp?81:60,lamp?82:47,
        lamp?'cream':'aqua',intensity*(lamp?.63:.42),lamp);
    }
  }
  ctx.restore();
}

const rain=Array.from({length:130},()=>({x:Math.random()*1600,y:Math.random()*900,s:300+Math.random()*260,l:6+Math.random()*9}));
const showsRain=()=>state.scene==='village'&&visualWeather()==='rain';
function updateRain(dt){if(!showsRain())return;for(const r of rain){r.y+=r.s*dt;r.x-=r.s*.22*dt;if(r.y>VIEW.h+20||r.x<-20){r.y=-20;r.x=Math.random()*VIEW.w+80}}}
function drawWeather(){if(showsRain()){ctx.save();ctx.strokeStyle='rgba(202,225,232,.55)';for(const r of rain){ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.x-r.l*.3,r.y+r.l);ctx.stroke()}ctx.restore()}}
function drawFishingOverlay(){
  if(!fishing)return;
  const {width,height}=fishingCanvas,cx=width/2,cy=height/2;
  const {radius,strokeWidth,start,end,fishAngle,inside}=fishing.geometry;
  const x=cx+Math.cos(fishAngle)*radius,y=cy+Math.sin(fishAngle)*radius;
  const active=!fishing.result;
  const trend=!active?'result':fishing.scoreRate>0?'gain':fishing.scoreRate<0?'loss':'ready';
  const trendText={gain:'▲ 포획 점수 상승',loss:'▼ 포획 점수 감소',ready:'포획 판정 시작',result:'포획 종료'}[trend];
  dom.catchFill.style.width=`${fishing.gauge}%`;
  if(dom.fishingOverlay.dataset.trend!==trend){
    dom.fishingOverlay.dataset.trend=trend;
    dom.catchTrend.textContent=trendText;
  }
  fctx.clearRect(0,0,width,height);
  fctx.fillStyle='#10282ee8';
  fctx.beginPath();fctx.arc(cx,cy,radius+62,0,Math.PI*2);fctx.fill();
  fctx.strokeStyle='#d9bd73';fctx.lineWidth=5;fctx.stroke();
  fctx.strokeStyle='#365960';fctx.lineWidth=27;
  fctx.beginPath();fctx.arc(cx,cy,radius,0,Math.PI*2);fctx.stroke();
  fctx.strokeStyle=inside&&active?'#abf2b4':'#f0cf70';
  fctx.lineWidth=strokeWidth;fctx.lineCap='round';
  fctx.beginPath();fctx.arc(cx,cy,radius,start,end);fctx.stroke();

  fctx.save();fctx.translate(x,y);fctx.rotate(fishAngle+Math.PI/2);
  fctx.fillStyle=fishing.species.rarity==='고급'?'#76ccd7':'#e5b75f';
  fctx.fillRect(-13,-7,26,14);
  fctx.beginPath();fctx.moveTo(-13,0);fctx.lineTo(-23,-11);fctx.lineTo(-23,11);fctx.closePath();fctx.fill();fctx.restore();
  fctx.fillStyle='#fff0c7';fctx.font='18px monospace';fctx.textAlign='center';
  fctx.fillText(fishing.result?(fishing.result.ok?'CATCH!':'MISS!'):'360° CATCH',cx,cy+6);
  fctx.font='11px monospace';fctx.fillStyle='#c3ddd7';
  fctx.fillText(`${DEPTH[cast.depth]?.label||''} · ${currentWeather().name} · ${isNight()?'밤':'낮'}`,cx,cy+31);
  if(fishingDebug)drawFishingDebug(cx,cy,x,y);
}
function drawFishingDebug(cx,cy,x,y){
  const {radius,hitStart,hitEnd,fishAngle,inside}=fishing.geometry;
  const degrees=angle=>(FISHING.normalizeAngle(angle)*180/Math.PI).toFixed(1)+'°';
  const rate=fishing.result?0:fishing.scoreRate;
  fctx.save();
  fctx.lineWidth=2;fctx.lineCap='butt';fctx.strokeStyle='#f6feff';fctx.setLineDash([4,4]);
  fctx.beginPath();fctx.arc(cx,cy,radius,hitStart,hitEnd);fctx.stroke();
  fctx.setLineDash([]);
  for(const angle of [hitStart,hitEnd]){
    fctx.beginPath();
    fctx.moveTo(cx+Math.cos(angle)*(radius-8),cy+Math.sin(angle)*(radius-8));
    fctx.lineTo(cx+Math.cos(angle)*(radius+8),cy+Math.sin(angle)*(radius+8));
    fctx.stroke();
  }
  fctx.fillStyle='#142734';fctx.beginPath();fctx.arc(x,y,5,0,Math.PI*2);fctx.fill();fctx.stroke();
  fctx.fillStyle='#e3f4ff';fctx.font='13px monospace';
  fctx.fillText(`바 ${degrees(fishing.barAngle)} · 물고기 ${degrees(fishAngle)}`,cx,cy-69);
  fctx.fillText(`판정 범위 ${degrees(hitStart)} → ${degrees(hitEnd)}`,cx,cy-47);
  fctx.fillText(`${inside?'범위 안':'범위 밖'} · ${rate>=0?'+':''}${rate.toFixed(1)}점/초`,cx,cy-25);
  fctx.restore();
}
const VILLAGE_RENDERER=window.FishingAquariumScenes.createVillageRenderer(drawVillage);
const SHOP_RENDERER=window.FishingAquariumScenes.createShopRenderer(drawShop);
const AQUARIUM_RENDERER=window.FishingAquariumScenes.createAquariumRenderer(drawAquarium);
const SCENE_RENDERERS=window.FishingAquariumScenes.createSceneRendererRegistry({home:drawHome,village:VILLAGE_RENDERER.render,shop:SHOP_RENDERER.render,aquarium:AQUARIUM_RENDERER.render});
function drawCollisionDebug(){
  const shapes=staticShapes[state.scene]||[];
  const objectShapes=state.scene==='aquarium'?[...shapes,...activePlacements().filter(o=>BUILD_DEFS[o.type]?.solid).map(placedRect),
    ...[aquariumTank].map(o=>editedCollision.has(o)?editedCollision.get(o):o).filter(Boolean)]:shapes;
  ctx.save();
  ctx.strokeStyle='#ffe092';ctx.fillStyle='#f0644c66';ctx.lineWidth=2;
  for(const {x,y,w,h,radius} of objectShapes){
    const point=w2s(x,y);
    if(point.x+w<0||point.y+h<0||point.x>VIEW.w||point.y>VIEW.h)continue;
    if(radius){ctx.beginPath();ctx.arc(point.x+radius,point.y+radius,radius,0,Math.PI*2);ctx.fill();ctx.stroke();}
    else{ctx.fillRect(point.x,point.y,w,h);ctx.strokeRect(point.x,point.y,w,h);}
  }
  ctx.restore();
}
function render(){ctx.clearRect(0,0,VIEW.w,VIEW.h);SCENE_RENDERERS.render(state.scene);drawBuildGhost();drawLighting();drawWeather();if(collisionDebug||developerSession.collision)drawCollisionDebug();if(developerSession.route)drawDeveloperPath();
  if(developerSession.visitorRoute&&state.scene==='aquarium'){
    ctx.save();ctx.strokeStyle='#fff5a0';ctx.lineWidth=2;
    for(const v of visualVisitors){
      const start=w2s(v.x,v.y);ctx.beginPath();ctx.moveTo(start.x,start.y);
      for(const point of v.path||[]){const s=w2s(point.x,point.y);ctx.lineTo(s.x,s.y);}ctx.stroke();
    }
    ctx.restore();
  }drawFishingOverlay()}

function resizeViewport(){const r=shell.getBoundingClientRect(),aspect=clamp(r.width/Math.max(1,r.height),CONFIG.minAspect,CONFIG.maxAspect);VIEW.h=state.scene==='home'?Math.max(activeHome.room.height+112,Math.ceil((activeHome.room.width+64)/aspect)):CONFIG.baseH;VIEW.w=Math.round(VIEW.h*aspect);canvas.width=VIEW.w;canvas.height=VIEW.h;ctx.imageSmoothingEnabled=false}
function updateCamera(dt){
  const size=sceneSize();
  if(state.scene==='home'){camera.x=(size.w-VIEW.w)/2;camera.y=(size.h-VIEW.h)/2;return;}
  const x=size.x||0,y=size.y||0;
  const centered=compactLayout&&state.scene==='aquarium';
  const tracked=state.scene==='aquarium'&&developerSession.visitorFocus&&visualVisitors.at(-1);
  const focus=tracked||(developerSession.focus?.until>performance.now()&&state.scene==='village'?developerSession.focus.npc:state.player);
  const tx=centered&&size.w<VIEW.w?x+(size.w-VIEW.w)/2:clamp(focus.x-VIEW.w/2,x,x+Math.max(0,size.w-VIEW.w));
  const ty=centered&&size.h<VIEW.h?y+(size.h-VIEW.h)/2:clamp(focus.y-VIEW.h/2,y,y+Math.max(0,size.h-VIEW.h));
  const t=1-Math.exp(-7*dt);
  camera.x=lerp(camera.x,tx,t);camera.y=lerp(camera.y,ty,t);
}
function fixedUpdate(dt){if(!fishing&&!ui.modal){if(!developerSession.paused)advanceTime(dt);updatePlayer(dt);updateNpcs(dt);updateVisitors(dt);updateCast(dt)}updateFishing(dt);updateCamera(dt);updateRain(dt);updateToast(dt);saveClock+=dt;if(saveClock>=6){saveClock=0;saveGame()}refreshHud()}

function keyCode(e){if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code))return e.code;const k=String(e.key||'').toLowerCase();return k==='w'?'KeyW':k==='a'?'KeyA':k==='s'?'KeyS':k==='d'?'KeyD':null}
document.addEventListener('keydown',e=>{if(developerWorld?.isEditing(e.target))return;const c=keyCode(e);if(c){if(ui.modal)return;developerSession.focus=null;developerSession.visitorFocus=false;input.keys.add(c);e.preventDefault();return}if(e.code==='Escape'){if(buildState.active)cancelPlacement();else if(ui.modal)closeModal();else if(cast.mode==='charging')resetCast();e.preventDefault()}},true);
document.addEventListener('keyup',e=>{const c=keyCode(e);if(c){input.keys.delete(c);if(!developerWorld?.isEditing(e.target))e.preventDefault()}},true);
window.addEventListener('blur',()=>{input.keys.clear();input.pointerDown=false});
const touchWalk=document.getElementById('touchWalk');
for(const button of touchWalk.querySelectorAll('button')){
  button.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'||ui.modal||buildState.active)return;
    button.setPointerCapture(event.pointerId);
    input.keys.add(button.dataset.walk);
  });
  for(const eventName of ['pointerup','pointercancel','lostpointercapture']){
    button.addEventListener(eventName,()=>input.keys.delete(button.dataset.walk));
  }
}
canvas.tabIndex=0;
canvas.addEventListener('pointermove',e=>{pointerWorld(e);updateTankTooltip()});
canvas.addEventListener('pointerleave',()=>{canvas.title=''});
let placementClick=false,touchWorldClick=false;
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;touchWorldClick=false;placementClick=buildState.active;pointerWorld(e);input.pointerDown=true;canvas.focus({preventScroll:true});if(buildState.active){
  const target=buildState.tx+','+buildState.ty+','+buildState.rot;
  if(e.pointerType==='touch'&&buildState.touchTarget!==target){
    buildState.touchTarget=target;
    if(buildState.valid)dom.buildStatus.textContent='같은 칸을 한 번 더 눌러 확정';
  }else confirmPlacement();
  e.preventDefault();return;
}if(fishing||ui.modal)return;if(targetAtPointer())return;if(cast.mode==='idle'&&startCast())e.preventDefault()});
canvas.addEventListener('pointerup',e=>{if(e.button!==0)return;pointerWorld(e);input.pointerDown=false;if(placementClick){placementClick=false;return;}if(fishing||ui.modal)return;if(buildState.active)return;if(cast.mode==='charging'){releaseCast();return}if(cast.mode==='waiting'){resetCast();showToast('찌를 회수했습니다.');return}
  // A touch produces a compatibility click after pointerup. Open any dialog
  // from that click so it cannot end up clicking its newly opened backdrop.
  if(e.pointerType==='touch'){touchWorldClick=true;return;}
  handleWorldClick();
});
canvas.addEventListener('click',()=>{if(touchWorldClick){touchWorldClick=false;handleWorldClick();}});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
dom.fishingOverlay.addEventListener('pointerdown',e=>{if(e.button===0)input.pointerDown=true});dom.fishingOverlay.addEventListener('pointerup',e=>{if(e.button===0)input.pointerDown=false});dom.iceBombButton.addEventListener('pointerdown',e=>{e.stopPropagation();input.pointerDown=false;useIceBomb()});dom.modalClose.addEventListener('click',()=>closeModal());dom.modalBackdrop.addEventListener('click',()=>closeModal());
document.querySelectorAll('[data-panel]').forEach(btn=>btn.addEventListener('click',()=>{if(buildState.active||ui.modal==='tank'||ui.modal==='codex'||ui.modal==='rooms')return;const p=btn.dataset.panel;if(p==='inventory')openInventory();else if(p==='codex')openCodex();else if(p==='equipment')openEquipment();else if(p==='aquarium')openAquariumStatus()}));
dom.buildButton.addEventListener('click',()=>{if(ui.modal!=='tank'&&ui.modal!=='codex'&&ui.modal!=='rooms')openBuildMenu()});dom.rotateBuild.addEventListener('click',rotatePlacement);dom.cancelBuild.addEventListener('click',cancelPlacement);
dom.resetButton.addEventListener('click',()=>{if(state.pendingCatch)return;if(!confirm('낚시 아쿠아리움 v3.1 저장 데이터를 초기화할까요?'))return;localStorage.removeItem(CONFIG.saveKey);normalizeState(defaultState());npcs.splice(0,npcs.length,...npcDefs.map(d=>({...d,path:[],pathIndex:0,repath:Math.random()*2,dir:'down',moving:false})));camera.x=camera.y=0;saveGame();showToast('저장 데이터를 초기화했습니다.');refreshHud(true)});
window.addEventListener('beforeunload',event=>{
  if(!saveGame()&&state.pendingCatch){event.preventDefault();event.returnValue='';}
});window.addEventListener('resize',()=>{resizeViewport();updateCamera(1)});

window.FishingAquariumDebug=Object.freeze({canStand:(x,y)=>isPositionFree(x,y,11),camera:()=>({...camera}),npcPosition:id=>{const n=npcs.find(item=>item.id===id);return n?{x:n.x,y:n.y}:null},aquariumSize:()=>({cols:CONFIG.aquariumCols,rows:CONFIG.aquariumRows}),visibleAquariumRooms:()=>state.scene==='aquarium'?visibleAquariumRooms().length:0,player:()=>({...state.player}),fishingSnapshot:()=>FISHING.snapshot(fishing),saveStatus:()=>lastLoadReport?{source:lastLoadReport.source,recovered:lastLoadReport.recovered,migrated:lastLoadReport.migrated,issues:[...lastLoadReport.issues]}:null,viewport:()=>({width:VIEW.w,height:VIEW.h,scene:state.scene}),npcCanvasPosition:id=>{const npc=npcs.find(candidate=>candidate.id===id);if(!npc)return null;const point=w2s(npc.x,npc.y);const bounds=canvas.getBoundingClientRect();return{x:point.x*bounds.width/canvas.width,y:point.y*bounds.height/canvas.height}}});
const terrainColors={grass:'#77a267',dirt:'#b88d6c',stone:'#92938a',water:'#559eac',wall:'#865e44',floor:'#e3ba9d',exit:'#6a4830'};
// Carpet surfaces share the code for the rug asset. Furniture keeps its
// original ordering within each scene.
const isFloorDecoration=asset=>asset==='rug';
const isGroundObject=asset=>Boolean(terrainColors[asset])||isFloorDecoration(asset);
function drawEditedObject(o){
  const s=w2s(o.x,o.y);
  const indoor=state.scene!=='village'&&['bench','chair','table','shelf','plant','rug','lamp','small-tank','bed','desk','kitchen','cabinet'].includes(o.asset);
  const art=o.asset==='furniture-shop'||indoor?'interior-'+o.asset:MAP.villageArt(o.asset,state.scene==='village'?villageEdit?.theme:null);
  if(s.x+o.w<0||s.y+o.h<0||s.x>VIEW.w||s.y>VIEW.h)return;
  if(o.asset==='fence'&&o.rotation===90){
    ctx.save();ctx.translate(s.x+o.w,s.y);ctx.rotate(Math.PI/2);
    const drawn=ART.draw(ctx,art,0,0,o.h,o.w);ctx.restore();
    if(drawn)return;
  }
  if(ART.draw(ctx,art,s.x,s.y,o.w,o.h)||indoor&&ART.draw(ctx,o.asset,s.x,s.y,o.w,o.h))return;
  ctx.fillStyle=terrainColors[o.asset]||'#9a674c';
  ctx.fillRect(s.x,s.y,o.w,o.h);
  if(!terrainColors[o.asset])pixelText({flower:'✿',bench:'벤치',plant:'♣'}[o.asset]||'',s.x+4,s.y+o.h*.7,12);
}
function isVillageGroundDecoration(object){
  return Boolean(terrainColors[object.asset])||object.asset==='grass-tuft'||
    (object.asset==='flower'&&!object.collision&&object.h<=32);
}
function drawEditorObjects(ground){
  if(state.scene!=='village'&&state.scene!=='aquarium'&&state.scene!=='shop')return;
  if(state.scene==='village'&&!ground)return;
  for(const o of customObjects[state.scene])if((state.scene==='village'?isVillageGroundDecoration(o):isGroundObject(o.asset))===ground)drawEditedObject(o);
}
function registerMap(){
  function register(scene,id,asset,bounds,apply,target,collision){
    records[scene].push({id,asset,...bounds,collision:collision||null,depth:0,path:[]});
    const edit=editedMap?.scenes[scene]?.objects.find(o=>o.id===id);
    if(!edit)return;
    if(edit.removed){apply(null);if(target)editedCollision.set(target,null);return;}
    apply(edit);
    if(target){
      editedDepth.set(target,edit.depth);
      editedCollision.set(target,edit.collision?{...edit.collision,x:edit.x+edit.collision.x,y:edit.y+edit.collision.y}:null);
    }
  }
  const remove=(array,item)=>array.splice(array.indexOf(item),1);
  register('village','fixture:pond','water',{x:pond.cx-pond.rx,y:pond.cy-pond.ry,w:pond.rx*2,h:pond.ry*2},o=>{
    if(o)Object.assign(pond,{cx:o.x+o.w/2,cy:o.y+o.h/2,rx:o.w/2,ry:o.h/2});
  });
  for(const b of [...buildings]){
    const bounds=tileRect(b);
    register('village','building:'+b.id,b.kind==='shop'||b.kind==='aquarium'?b.kind:null,bounds,o=>{
      if(!o){remove(buildings,b);return;}
      Object.assign(b,{tx:o.x/TILE,ty:o.y/TILE,tw:o.w/TILE,th:o.h/TILE});
    },b,{x:0,y:0,w:bounds.w,h:bounds.h});
  }
  rocks.slice().forEach((r,i)=>register('village','rock:'+i,'rock',r,o=>o?Object.assign(r,o):remove(rocks,r),r,{x:0,y:0,w:r.w,h:r.h}));
  trees.slice().forEach((t,i)=>{
    const w=MAP.trees.deciduousWidth*t.s*MAP.trees.scale,h=MAP.trees.deciduousHeight*t.s*MAP.trees.scale;
    register('village','tree:'+i,t.blossom?'tree':'pine',{x:t.x-w/2,y:t.y-h,w,h},o=>{
      if(!o){remove(trees,t);return;}
      Object.assign(t,{x:o.x+o.w/2,y:o.y+o.h,editorArt:o});
    },t,{x:w/2-7,y:h-7,w:14,h:14});
  });
  conifers.slice().forEach((t,i)=>{
    const w=MAP.trees.pineWidth*t.s*MAP.trees.scale,h=MAP.trees.pineHeight*t.s*MAP.trees.scale;
    register('village','pine:'+i,'pine',{x:t.tx*TILE-w/2,y:t.ty*TILE-h,w,h},o=>{
      if(!o){remove(conifers,t);return;}
      Object.assign(t,{tx:(o.x+o.w/2)/TILE,ty:(o.y+o.h)/TILE,editorArt:o});
    },t,{x:w/2-7,y:h-7,w:14,h:14});
  });
  flowerPatches.slice().forEach((f,i)=>{
    if(!isVillageLandPoint(f.x,f.y)||pondNorm(f.x,f.y)<1.1||pathTiles.has(`${Math.floor(f.x/TILE)},${Math.floor(f.y/TILE)}`))return;
    register('village','flower:'+i,'flower',{x:f.x-2,y:f.y-2,w:6,h:9},o=>{
      if(!o)remove(flowerPatches,f);else Object.assign(f,{x:o.x,y:o.y,editorArt:o});
    },f);
  });
  for(const n of npcs){
    register('village','npc:'+n.id,null,{x:n.x,y:n.y,w:26,h:36},o=>{
      if(o){Object.assign(n,{x:o.x,y:o.y,editorPath:o.path});Object.assign(npcDefs.find(d=>d.id===n.id),{x:o.x,y:o.y,editorPath:o.path});}
    });
  }
  for(const [id,asset,target] of [['tank','tank',aquariumTank],['exit','exit',aquariumExit]]){
    register('aquarium','fixture:'+id,asset,target,o=>{if(o)Object.assign(target,{x:o.x,y:o.y,w:o.w,h:o.h});},target,id==='exit'?null:{x:0,y:0,w:target.w,h:target.h});
  }
  layout.decorations.forEach((d,i)=>{
    const original=worldBox(d.bounds);
    register('aquarium','fixture:decoration-'+i,d.id,original,o=>{decorationEdits.set(d,o);},null,COLLISION.footprint(d.id,original.w,original.h));
  });
  for(const [id,target] of [['counter',shopCounter],['exit',shopExit],...shopShelves.map((s,i)=>['shelf-'+i,s])]){
    register('shop','fixture:'+id,id==='exit'?'exit':'wall',target,o=>{
      if(o)Object.assign(target,{x:o.x,y:o.y,w:o.w,h:o.h});
    },target,id==='exit'?null:{x:0,y:0,w:target.w,h:target.h});
  }
  for(const scene of MAP_SCENES){
    if(scene!=='shop')records[scene].push({id:'spawn:player',asset:null,...editorSpawn(scene),w:24,h:32,depth:0,collision:null,path:[]});
    const data=editedMap?.scenes[scene];
    if(!data)continue;
    customObjects[scene]=data.objects.filter(o=>o.id.startsWith('custom:')&&!o.removed).sort((a,b)=>a.y+a.h+a.depth-b.y-b.h-b.depth);
    const prefix=scene;
    CONFIG[prefix+'Cols']=data.width/TILE;
    CONFIG[prefix+'Rows']=data.height/TILE;
  }
}
const MAP_SCENES=['village','aquarium','shop'];
const decorationEdits=new Map();
registerMap();
if(villageEdit?.blank){
  const enabled=new Set(villageEdit.objects.filter(o=>!o.removed).map(o=>o.id));
  for(let i=buildings.length-1;i>=0;i--)if(!enabled.has('building:'+buildings[i].id))buildings.splice(i,1);
  for(let i=npcs.length-1;i>=0;i--)if(!enabled.has('npc:'+npcs[i].id))npcs.splice(i,1);
  for(let i=npcDefs.length-1;i>=0;i--)if(!enabled.has('npc:'+npcDefs[i].id))npcDefs.splice(i,1);
  for(const collection of [trees,conifers,rocks])collection.length=0;
}
function compileStaticCollisions(){
  const assigned=(object,fallback)=>editedCollision.has(object)?editedCollision.get(object):fallback;
  const trunk=(x,y,radius)=>({x:x-radius,y:y-radius,w:2*radius,h:2*radius,radius});
  for(const scene of MAP_SCENES)staticShapes[scene]=customObjects[scene].map(worldCollision).filter(Boolean);
  staticShapes.village.push(...[
    ...buildings.map(b=>assigned(b,tileRect(b))),
    ...rocks.map(r=>assigned(r,r)),
    ...trees.map(t=>assigned(t,trunk(t.x,t.y,MAP.trees.trunkRadius))),
    ...conifers.map(t=>assigned(t,trunk(t.tx*TILE,t.ty*TILE,MAP.trees.trunkRadius))),
    ...(!villageEdit?.blank?[busShelter]:[])
  ].filter(Boolean));
  for(const decoration of layout.decorations){
    const bounds=worldBox(decoration.bounds);
    const item=decorationEdits.has(decoration)?decorationEdits.get(decoration):
      {...bounds,collision:COLLISION.footprint(decoration.id,bounds.w,bounds.h)};
    const shape=item&&worldCollision(item);
    if(shape)staticShapes.aquarium.push(shape);
  }
  for(const scene of MAP_SCENES)staticIndex[scene]=COLLISION.makeIndex(staticShapes[scene]);
}
compileStaticCollisions();
if(villageEdit&&(Object.keys(villageEdit.terrain||{}).length||customObjects.village.some(o=>TRAVERSAL.passage(o.asset)))){
  traversalGrid=TRAVERSAL.compile(villageEdit,customObjects.village,{
    fallback:(tx,ty)=>{
      const x=(tx+.5)*TILE,y=(ty+.5)*TILE;
      if(!isVillageLandPoint(x,y))return 'outside';
      if(waterBlocks(x,y))return MAP.pondDepth(pond,x,y)||'near';
      return 'grass';
    },
    waterAt:waterBlocks,
    occupied:(tx,ty)=>villageObstacle((tx+.5)*TILE,(ty+.5)*TILE,11)
  });
}
for(const n of npcs){
  if(!isSolidVillage(n.x,n.y,6))continue;
  const clear=nearbyNpcCell(Math.floor(n.x/TILE),Math.floor(n.y/TILE));
  if(clear){
    const spawn={x:(clear.x+.5)*TILE,y:(clear.y+.5)*TILE};
    Object.assign(n,spawn);Object.assign(npcDefs.find(d=>d.id===n.id),spawn);
  }
}
if(mapMode==='catalog')window.FishingAquariumMapCatalog={
  version:1,terrain:{land:[UPPER_LAND,LOWER_LAND],landAt:isVillageLandPoint,roads:[...roadTiles],paths:[...pathTiles],pond},scenes:{
    village:{width:CONFIG.villageCols*TILE,height:CONFIG.villageRows*TILE,objects:records.village},
    aquarium:{width:CONFIG.aquariumCols*TILE,height:CONFIG.aquariumRows*TILE,objects:records.aquarium},
    shop:{width:CONFIG.shopCols*TILE,height:CONFIG.shopRows*TILE,objects:records.shop}
  }
};
if(mapMode==='catalog')return;
prepareVillageLights();
const villageStaticDrawables=prepareVillageDrawables();
if(villageEdit?.blank&&villageEdit.width*villageEdit.height<=3_000_000){
  await Promise.all([MAP.tilesReady,WATER.ready,TERRAIN_ART.ready]);
  prepareVillageLayers();
}
loadGame();resizeViewport();if(state.scene==='aquarium'&&state.aquarium.rooms.length>1)updateCamera(Infinity);refreshHud(true);showToast(lastLoadReport?.recovered?'저장 데이터를 복구했습니다. 자세한 내용은 개발자 콘솔을 확인하세요.':'연못 마을 v3.1 · WASD 이동 / 좌클릭 상호작용',lastLoadReport?.recovered?4:2.2);if(state.pendingCatch)inventoryUI.open('pendingCatch');else canvas.focus({preventScroll:true});
let last=null,acc=0;
const performanceHud=new URLSearchParams(location.search).get('performanceDebug')==='1'?document.createElement('pre'):null;
const timings=performanceHud||developerMode?new Float64Array(180):null;
let measuringPerformance=!!performanceHud,measurement=null;
let timingIndex=0,timingCount=0,lastHudUpdate=0,drawnObjects=0;
if(performanceHud){
  performanceHud.className='performance-debug';
  performanceHud.setAttribute('aria-label','성능 진단');
  document.body.append(performanceHud);
}
document.addEventListener('visibilitychange',()=>{last=null;acc=0;});
function showPerformance(now,interval,updateMs,renderMs){
  if(interval>0){
    timings[timingIndex++%timings.length]=interval;
    timingCount=Math.min(timings.length,timingCount+1);
  }
  if(!timingCount||now-lastHudUpdate<500)return;
  lastHudUpdate=now;
  const measured=timings.slice(0,timingCount).sort();
  const quantile=p=>measured[Math.ceil(measured.length*p)-1];
  const fixed=value=>value.toFixed(1);
  const average=measured.reduce((sum,n)=>sum+n,0)/measured.length;
  const memory=performance.memory?.usedJSHeapSize;
  measurement={fps:1000/(interval||measured.at(-1)),averageFps:1000/average,frameMs:interval,p99:quantile(.99),
    over33:measured.filter(n=>n>33).length,max:measured.at(-1),objects:drawnObjects,heapBytes:Number.isFinite(memory)?memory:null,scene:state.scene};
  if(performanceHud)performanceHud.textContent=`FPS ${fixed(1000/average)} · 프레임 ${fixed(interval)}ms\nP95 ${fixed(quantile(.95))}ms · P99 ${fixed(quantile(.99))}ms · >33ms ${measured.filter(n=>n>33).length}회\n업데이트 ${fixed(updateMs)}ms · 렌더 ${fixed(renderMs)}ms · 표시 오브젝트 ${drawnObjects}`;
}
function frame(now){
  const interval=last===null?0:Math.max(0,now-last);
  last=now;
  acc+=Math.min(CONFIG.maxFrameDelta,interval/1000);
  const active=!!performanceHud||Boolean(developerWorld?.measuring());
  if(active&&!measuringPerformance)resetMeasurement();
  measuringPerformance=active;
  const start=active?performance.now():0;
  let steps=0;
  while(acc>=CONFIG.fixedStep&&steps<10){fixedUpdate(CONFIG.fixedStep);acc-=CONFIG.fixedStep;steps++;}
  if(steps>=10)acc=0;
  const drawing=active?performance.now():0;
  if(measuringPerformance)drawnObjects=0;
  updateWeatherLighting(now);
  render();
  if(active)showPerformance(now,interval,drawing-start,performance.now()-drawing);
  requestAnimationFrame(frame);
}
function resetMeasurement(){
  timingCount=timingIndex=lastHudUpdate=0;
  measurement=null;
}
function developerNpc(){return npcs.find(n=>n.id===developerSession.npc)||npcs[0];}
function drawDeveloperPath(){
  const npc=developerNpc();
  if(state.scene!=='village'||!npc)return;
  ctx.save();
  ctx.strokeStyle='#fff4a6';ctx.fillStyle='#fff4a6';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(npc.x-camera.x,npc.y-camera.y);
  for(let i=npc.pathIndex;i<npc.path.length;i++){
    const p=npc.path[i];ctx.lineTo(p.x-camera.x,p.y-camera.y);
    ctx.fillRect(p.x-camera.x-2,p.y-camera.y-2,4,4);
  }
  ctx.stroke();ctx.restore();
}
function developerTime(){
  return [Math.floor(state.minute/60),Math.floor(state.minute%60)].map(n=>String(n).padStart(2,'0')).join(':');
}
function developerTeleport(scene,point){
  if(state.pendingCatch||fishing)throw new Error('현재 낚시나 포획 처리를 마친 뒤 이동하세요.');
  const previous=state.scene;
  state.scene=scene;
  let target=null;
  outer:for(let radius=0;radius<=128;radius+=8){
    for(let dy=-radius;dy<=radius;dy+=8)for(let dx=-radius;dx<=radius;dx+=8){
      if(Math.max(Math.abs(dx),Math.abs(dy))!==radius)continue;
      const x=point.x+dx,y=point.y+dy;
      if(isPositionFree(x,y,11)){target={x,y};break outer;}
    }
  }
  if(!target){state.scene=previous;throw new Error('대상 근처에서 걸을 수 있는 위치를 찾지 못했습니다.');}
  if(ui.modal)closeModal(false);
  Object.assign(state.player,target);
  input.keys.clear();resetCast();cancelPlacement();developerSession.focus=null;
  resizeViewport();updateCamera(Infinity);refreshHud(true);
  return `이동했습니다. (${Math.round(target.x)}, ${Math.round(target.y)})`;
}
function developerBuilding(kind){
  const building=buildings.find(b=>b.kind===kind);
  if(!building)throw new Error('이 지도에는 해당 시설이 없습니다.');
  const box=tileRect(building);
  return {x:box.x+box.w/2,y:box.y+box.h+34};
}
function developerItemOptions(){
  return Object.entries(ITEMS).map(([id,item])=>[id,item.name+' · '+id]);
}
function readDeveloperTools(tab,sub){
  const player=state.player,a=state.aquarium;
  const point=p=>p?`${Math.round(p.x)}, ${Math.round(p.y)}`:'—';
  const counts=contents=>Object.entries(contents).filter(([,q])=>q>0).map(([id,q])=>`${SPECIES[id]?.name||id} ×${q}`).join(', ')||'없음';
  if(tab==='environment')return `${state.day}일 · ${developerTime()} · ${developerSession.paused?'시간 정지':'시간 진행 중'}`;
  if(tab==='player'){
    if(sub==='인벤토리')return state.inventory.slots.filter(Boolean).map(i=>`${i.id} ×${i.q}`).join('\n')||'가방이 비었습니다.';
    return `${locationName()}\n좌표 (${point(player)}) · ${state.money}G\n${state.day}일 ${developerTime()} · ${fishing?'낚시 중':ui.modal?'메뉴 열림':'이동 가능'}`;
  }
  if(tab==='npc'){
    const npc=developerNpc();
    if(!npc)return '이 지도에는 주민이 없습니다.';
    return `${npc.name} · 현재 (${point(npc)})\n목적지 (${point(npcTarget(npc))})\n${developerSession.pausedNpcs.has(npc.id)?'정지됨':npc.moving?'이동 중':'대기 중'} · 경로 ${Math.max(0,npc.path.length-npc.pathIndex)}개\n경로 표시 ${developerSession.route?'켜짐':'꺼짐'} · 충돌 표시 ${developerSession.collision?'켜짐':'꺼짐'}`;
  }
  if(tab==='aquarium'){
    if(sub==='관광객'){
      const preview=VISITORS.revenue(a.todayTicketRevenue,a.visitStats);
      return [`관광객 ${visualVisitors.length}/${visitorLimit}명 · 예상 정산 ${preview.net}G`,
        ...visualVisitors.map(v=>`#${v.id} ${v.profile.name} · ${v.phase} · ${VISITORS.satisfaction(v.memory)}점
목표: ${v.goal?.exhibit.id??'—'} · 방: ${[...v.memory.rooms].join(' / ')||'—'} · 수조: ${[...v.memory.exhibits].join(', ')||'—'}`),
        ...visitorFailures].join('\n');
    }
    if(sub==='운영')return `오늘 방문 ${a.todayVisitors}명 · 누적 ${a.totalVisitors}명\n입장료 ${a.ticketPrice}G · 정산 대기 ${a.todayTicketRevenue}G\n최근 순수익 ${state.lastSettlement?.net??'—'}`;
    if(sub==='방 확장')return a.rooms.map(room=>{
      const links=roomView().doors(room).map(d=>d.name).join(' · ');
      return `(${room.x}, ${room.y}) · 통로 ${links||'없음'}`;
    }).join('\n');
    if(sub==='테스트 아이템')return Object.entries(BUILD_DEFS).map(([id,d])=>{
      const stock=ownedFurniture(id);
      const sites=activePlacements().filter(item=>item.type===id).map(item=>{
        const b=placedRect(item);
        return `(${item.tx},${item.ty}) ${d.solid?`충돌 ${b.w}×${b.h}px`:'바닥 장식'}`;
      });
      return `${d.name} ×${stock.packed} · 전체 ${stock.total} / 보관 ${stock.stored} / 설치 ${stock.installed}${sites.length?' · '+sites.join(', '):''}`;
    }).join('\n');
    return [`메인 수조 · main\n  ${counts(a.displayed)}`,...state.placed.filter(p=>BUILD_DEFS[p.type].capacity)
      .map(p=>`소형 수조 · ${p.uid}${p.stored?' · 보관 중':''}\n  ${counts(p.fish||{})}`)].join('\n');
  }
  if(tab==='performance'&&measurement){
    const m=measurement,f=n=>n.toFixed(1);
    return `${locationName()} · 최근 최대 180프레임\n현재 FPS ${f(m.fps)} · 평균 FPS ${f(m.averageFps)}\n프레임 ${f(m.frameMs)}ms · P99 ${f(m.p99)}ms\n33ms 초과 ${m.over33}회 · 최장 ${f(m.max)}ms\n표시 오브젝트 ${m.objects}개\nJS 힙 ${m.heapBytes===null?'지원되지 않음':f(m.heapBytes/1048576)+' MiB'}`;
  }
  return '측정 중…';
}
const devCheckpoint=CONFIG.saveKey+':checkpoint';
function devReload(next){
  developerSession.reloading=true;
  location.href=next||location.href;
}
function developerMapChoice(useDraft,scene,slot=''){
  if(!saveGame())throw new Error('개발 상태를 저장하지 못했습니다.');
  const url=new URL(location.href);
  if(useDraft){url.searchParams.set('devDraft',slot);url.searchParams.set('start',scene);}
  else{url.searchParams.delete('devDraft');url.searchParams.delete('start');}
  devReload(url.href);
}
function restoreDeveloperState(raw){
  if(!raw)throw new Error('읽을 저장본이 없습니다.');
  const parsed=JSON.parse(raw);
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('저장본을 읽을 수 없습니다.');
  if(!SAVE_SYSTEM.save(parsed).ok)throw new Error('개발 저장 공간에 복사하지 못했습니다.');
  const url=new URL(location.href);url.searchParams.delete('start');
  devReload(url.href);
}
function developerAction(name,args){
  const {amount,number}=args;
  switch(name){
    case 'day':case 'time':case 'light': {
      const day=name==='day'?number:state.day;
      const minute=name==='time'&&args.time?Number(args.time.slice(0,2))*60+Number(args.time.slice(3)):name==='light'?amount:Math.floor(state.minute);
      if(name==='time'&&!args.time)throw new Error('시각을 입력하세요.');
      if(!Number.isFinite(minute)||minute<0||minute>=1440)throw new Error('유효한 시각을 입력하세요.');
      if(developerMode)state.developerSettlementIndex=Math.max(state.developerSettlementIndex??-1,Math.floor((state.absoluteMinutes-240)/1440));
      setClockCoordinates((day-1)*1440+minute);refreshHud(true);
      return '시각을 변경했습니다. 직접 변경은 정산을 실행하지 않습니다.';
    }
    case 'advance':if(!setAbsoluteMinutes(state.absoluteMinutes+amount))throw new Error('정산을 저장하지 못했습니다.');refreshHud(true);return '시간을 진행했습니다.';
    case 'settlement':{
      const index=Math.max(Math.floor((state.absoluteMinutes-240)/1440),state.developerSettlementIndex??-1)+1;
      if(!setAbsoluteMinutes(index*1440+240))throw new Error('정산을 저장하지 못했습니다.');saveGame();refreshHud(true);return '다음 04:00 정산을 실행했습니다.';
    }
    case 'visitorFocus':
      developerSession.visitorFocus=!developerSession.visitorFocus;return '최근 관광객 따라보기를 전환했습니다.';
    case 'visitorRoute':
      developerSession.visitorRoute=!developerSession.visitorRoute;return '관광객 경로 표시를 전환했습니다.';
    case 'visitorSpawn':
      if(state.scene!=='aquarium')throw new Error('아쿠아리움 안에서 관광객을 생성하세요.');
      if(!spawnVisitor(0))throw new Error('관광객이 가득 찼습니다.');
      return '개발 관광객을 생성했습니다.';
    case 'weather':
      if(!Object.hasOwn(WEATHER,args.weather))throw new Error('날씨를 선택하세요.');
      state.weather=args.weather;
      document.getElementById('developerWeatherPreview').checked=false;
      refreshHud(true);return '개발 날씨를 적용했습니다.';
    case 'clock':developerSession.paused=!developerSession.paused;return developerSession.paused?'시간을 정지했습니다.':'시간 흐름을 재개했습니다.';
    case 'gold':case 'addGold':case 'zero':
      state.money=clamp(name==='gold'?number:name==='zero'?0:state.money+amount,0,999999999);refreshHud(true);return `개발 골드 ${state.money}G`;
    case 'item':
      if(!Object.hasOwn(ITEMS,args.item)||!BAG.room(state,'item',args.item,number)||!BAG.add(state,'item',args.item,number))throw new Error('가방에 지급할 공간이 없습니다.');
      refreshHud(true);return '개발 가방에 아이템을 지급했습니다.';
    case 'build':
      if(!Object.hasOwn(BUILD_DEFS,args.build))throw new Error('설치물을 선택하세요.');
      if(!commitFurniture({...state,buildInventory:{
        ...state.buildInventory,[args.build]:Math.min(FURNITURE.limit,(state.buildInventory[args.build]||0)+number)
      }}))throw new Error('설치 재고를 저장하지 못했습니다.');
      return '설치 재고에 지급했습니다.';
    case 'teleport':{
      const id=args.destination;
      if(id==='interior')return developerTeleport('aquarium',editorSpawn('aquarium'));
      if(id==='shop')return developerTeleport('shop',{x:shopExit.x+shopExit.w/2,y:shopExit.y-TILE});
      if(id==='aquarium')return developerTeleport('village',developerBuilding('aquarium'));
      if(id==='spawn')return developerTeleport('village',editorSpawn('village'));
      if(id==='fishing'){
        const waterTiles=Object.entries(villageEdit?.tiles||{}).filter(([,kind])=>wet(kind));
        const previous=state.scene;
        let landing=null;
        state.scene='village';
        try{
          findBay:for(const [key] of waterTiles){
            const [tx,ty]=key.split(',').map(Number),x=tx*TILE+16,y=ty*TILE+16;
            for(const [dx,dy,dir] of [[-1,0,'right'],[1,0,'left'],[0,-1,'down'],[0,1,'up']]){
              const bank={x:x+dx*48,y:y+dy*48};
              const reach=[22,34,46,58,70].some(d=>castWaterDepth(bank.x-dx*d,bank.y-dy*d));
              if(reach&&isPositionFree(bank.x,bank.y,11)){
                landing={...bank,dir};break findBay;
              }
            }
          }
        }finally{state.scene=previous;}
        if(!landing)landing={x:pond.cx-pond.rx-32,y:pond.cy,dir:'right'};
        const message=developerTeleport('village',landing);
        state.player.dir=landing.dir;
        return message;
      }
      const npc=npcs.find(n=>n.id===id);
      if(npc)return developerTeleport('village',{x:npc.x,y:npc.y+30});
      throw new Error('이동 위치를 선택하세요.');
    }
    case 'room':{
      const [x,y]=(args.room||'').split(',').map(Number);
      if(!roomView().owns(x,y))throw new Error('이미 보유한 방을 선택하세요.');
      return developerTeleport('aquarium',x||y?{x:x*ROOM_GEOMETRY.w+ROOM_GEOMETRY.w/2,y:y*ROOM_GEOMETRY.h+ROOM_GEOMETRY.h/2}:editorSpawn('aquarium'));
    }
    case 'focusNpc':{
      const npc=developerNpc();
      if(!npc||state.scene!=='village')throw new Error('마을에서 주민 위치를 확인할 수 있습니다.');
      developerSession.focus={npc,until:performance.now()+5000};updateCamera(Infinity);return '주민 위치를 5초간 봅니다.';
    }
    case 'route':developerSession.route=!developerSession.route;return developerSession.route?'경로 표시를 켰습니다.':'경로 표시를 껐습니다.';
    case 'collision':developerSession.collision=!developerSession.collision;return developerSession.collision?'충돌 표시를 켰습니다.':'충돌 표시를 껐습니다.';
    case 'repath':{
      const npc=developerNpc();
      if(!npc)throw new Error('경로를 계산할 NPC가 없습니다.');
      const destination=npcTarget(npc);
      npc.path=destination?findPath(npc.x,npc.y,destination.x,destination.y):[];npc.pathIndex=0;
      return `경로를 다시 계산했습니다. 경유점 ${npc.path.length}개`;
    }
    case 'npcPause':{
      const npc=developerNpc();
      if(!npc)throw new Error('정지할 주민이 없습니다.');
      if(developerSession.pausedNpcs.delete(npc.id))return '선택한 주민의 이동을 재개했습니다.';
      developerSession.pausedNpcs.add(npc.id);return '선택한 주민의 이동을 정지했습니다.';
    }
    case 'aquarium':openAquariumStatus();return '기존 아쿠아리움 관리 화면을 열었습니다.';
    case 'roomPlan':
      if(!['village','aquarium'].includes(state.scene))throw new Error('마을 또는 아쿠아리움에서 열 수 있습니다.');
      roomUI.open();return '기존 방 확장 화면을 열었습니다.';
    case 'metricsReset':resetMeasurement();return '최근 측정을 초기화했습니다.';
    case 'metricsExport':{
      if(!measurement)throw new Error('측정값이 쌓인 뒤 내보낼 수 있습니다.');
      const url=URL.createObjectURL(new Blob([JSON.stringify(measurement,null,2)],{type:'application/json'}));
      const link=document.createElement('a');link.href=url;link.download='fishing-performance.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      return '측정 결과를 내보냈습니다.';
    }
    case 'save':
      if(!saveGame())throw new Error('개발 상태를 저장하지 못했습니다.');
      localStorage.setItem(devCheckpoint,localStorage.getItem(CONFIG.saveKey));
      return '개발 상태를 저장했습니다.';
    case 'restore':restoreDeveloperState(localStorage.getItem(devCheckpoint));return;
    case 'copy':restoreDeveloperState(localStorage.getItem(regularSaveKey));return;
    case 'baseWorld':developerMapChoice(false);return;
    case 'reset':{
      for(const key of Object.keys(localStorage))if(key.startsWith('fishingAquarium_dev82:')||
        key===developerWorldStorage||key.startsWith(developerWorldStorage+':')||
        key==='fishingAquarium_dev82_panel')localStorage.removeItem(key);
      const url=new URL(location.href);url.searchParams.delete('devDraft');url.searchParams.delete('start');
      devReload(url.href);return;
    }
  }
}
if(developerMode)developerWorld=window.FishingAquariumWorkbench.mount(document.getElementById('developerTools'),{
  action:developerAction,read:readDeveloperTools,escape:escapeHtml,mapName:locationName,
  time:developerTime,day:()=>state.day,money:()=>state.money,hasCheckpoint:()=>!!localStorage.getItem(devCheckpoint),
  destinations:()=>[['spawn','마을 시작 위치'],['fishing','낚시 지점'],['shop','상점 내부'],['aquarium','아쿠아리움 입구'],['interior','아쿠아리움 내부'],
    ...npcs.map(n=>[n.id,n.name+' 주변'])],
  items:developerItemOptions,buildItems:()=>Object.entries(BUILD_DEFS).map(([id,d])=>[id,d.name+' · '+id]),
  npcs:()=>npcs.map(n=>[n.id,n.name]),selectedNpc:()=>developerNpc()?.id||'',selectNpc:id=>{developerSession.npc=id;},
  rooms:()=>state.aquarium.rooms.map(r=>[ROOMS.key(r.x,r.y),`방 (${r.x}, ${r.y})`]),
  editorURL:()=>{const url=new URL('../../editor/index.html',location.href);
    url.searchParams.set('developer','1');url.searchParams.set('study',mapMode==='river'?'river':scaleStudy?mapMode.slice(6):renewal?'renewed':'');
    if(developerDraft!==null)url.searchParams.set('slot',developerDraft);return url.href;},
  stopMovement:()=>input.keys.clear(),playWorld:(scene,slot)=>developerMapChoice(true,scene,slot)
});
requestAnimationFrame(frame);
})();
