(() => {
  'use strict';

  const size=32;
  const boundaries=Object.freeze(['cliff','lookout-cliff','stone-wall','forest-edge']);
  const passages=Object.freeze(['bridge-wood','bridge-stone','cliff-stairs']);
  const key=(x,y)=>x+','+y;
  const water=type=>['near','mid','far'].includes(type);
  const boundary=type=>boundaries.includes(type);
  const passage=type=>passages.includes(type);
  const substrate=(asset,type)=>asset==='cliff-stairs'?(type==='cliff'||type==='lookout-cliff'):water(type);
  const cellCenter=(x,y)=>({x:x*size+size/2,y:y*size+size/2});
  const axes=direction=>direction==='vertical'?[0,1]:[1,0];

  function terrainAt(scene,x,y,fallback){
    if(x<0||y<0||x*size>=scene.width||y*size>=scene.height)return 'outside';
    return scene.terrain?.[key(x,y)]||scene.tiles?.[key(x,y)]||fallback?.(x,y)||'grass';
  }

  function passageCells(o){
    if(![o.x,o.y,o.w,o.h].every(n=>Number.isInteger(n)&&n%size===0)||o.w<size||o.h<size)return [];
    const vertical=o.direction==='vertical';
    const lanes=(vertical?o.w:o.h)/size,length=(vertical?o.h:o.w)/size;
    if(lanes>3||length>64)return [];
    const [dx,dy]=axes(o.direction),cells=[];
    for(let lane=0;lane<lanes;lane++)for(let i=0;i<length;i++){
      cells.push([o.x/size+dx*i+dy*lane,o.y/size+dy*i+dx*lane]);
    }
    return cells;
  }

  function compile(scene,objects,{fallback,waterAt,occupied=()=>false}={}){
    const typeAt=(x,y)=>terrainAt(scene,x,y,fallback);
    const complete=(x,y)=>(x+1)*size<=scene.width&&(y+1)*size<=scene.height;
    const wetPoint=waterAt||((x,y)=>{
      const tx=Math.floor(x/size),ty=Math.floor(y/size);
      return water(scene.tiles?.[key(tx,ty)]||fallback?.(tx,ty));
    });
    const candidates=objects.filter(o=>!o.removed&&passage(o.asset));
    const crossings=new Map(),errors=new Map(),coverage=new Map();
    for(const o of candidates){
      const cells=passageCells(o);
      if(!cells.length||cells.some(([x,y])=>!complete(x,y)||!substrate(o.asset,typeAt(x,y))||(o.asset==='cliff-stairs'&&water(scene.tiles?.[key(x,y)]||fallback?.(x,y))))){
        errors.set(o.id,'통로를 격자에 맞추고 물 또는 절벽 위에 놓으세요.');
        continue;
      }
      for(const [x,y] of cells){
        const k=key(x,y),previous=coverage.get(k);
        if(previous){
          errors.set(previous.id,'다른 통로와 겹칩니다.');
          errors.set(o.id,'다른 통로와 겹칩니다.');
        }else coverage.set(k,o);
      }
      const [dx,dy]=axes(o.direction),[x,y]=cells[0],[endX,endY]=cells.at(-1);
      const banks=[];
      for(let lane=0;lane<(o.direction==='vertical'?o.w:o.h)/size;lane++){
        banks.push([x-dx+dy*lane,y-dy+dx*lane],[endX+dx-dy*lane,endY+dy-dx*lane]);
      }
      if(banks.some(([tx,ty])=>!complete(tx,ty)||isBlocked(typeAt(tx,ty))||occupied(tx,ty))||cells.some(([tx,ty])=>occupied(tx,ty))){
        errors.set(o.id,'통로와 양쪽 진입 지점에 걸을 수 있는 공간이 필요합니다.');
      }
    }
    for(const [k,o] of coverage)if(!errors.has(o.id))crossings.set(k,o);
    function blocked(tx,ty){
      if(occupied(tx,ty)||(isBlocked(typeAt(tx,ty))&&!crossings.has(key(tx,ty))))return true;
      const {x,y}=cellCenter(tx,ty),r=nearPassage(x,y)?11:17,d=r*.72;
      return [[0,0],[r,0],[-r,0],[0,r],[0,-r],[d,d],[d,-d],[-d,d],[-d,-d]].some(([ox,oy])=>
        wetPoint(x+ox,y+oy)&&!crossings.has(key(Math.floor((x+ox)/size),Math.floor((y+oy)/size))));
    }
    const canStep=(x,y,tx,ty)=>{
      if(x===tx&&y===ty)return true;
      const at=crossings.get(key(x,y)),to=crossings.get(key(tx,ty));
      if(at&&at===to)return true;
      return [at,to].every(o=>!o||(o.direction==='vertical'?x===tx:y===ty));
    };
    function nearPassage(x,y){
      const tx=Math.floor(x/size),ty=Math.floor(y/size);
      if(crossings.has(key(tx,ty)))return true;
      return [[-1,0],[1,0],[0,-1],[0,1]].some(([dx,dy])=>{
        const o=crossings.get(key(tx+dx,ty+dy));
        return o&&(o.direction==='vertical'?dx===0:dy===0);
      });
    }
    return {typeAt,blocked,canStep,nearPassage,crossings,errors};
  }
  function isBlocked(type){return type==='outside'||boundary(type)||water(type);}

  function span(scene,asset,direction,startX,startY,fallback,width=1){
    if(![1,2,3].includes(width))return null;
    const typeAt=(x,y)=>terrainAt(scene,x,y,fallback);
    const [dx,dy]=axes(direction);
    const limits=lane=>{
      const x=startX+dy*lane,y=startY+dx*lane;
      const surface=i=>substrate(asset,typeAt(x+dx*i,y+dy*i));
      if(!surface(0))return null;
      let start=0,end=0;
      while(surface(start-1))start--;
      while(surface(end+1))end++;
      return [start,end];
    };
    const first=limits(0);
    if(!first)return null;
    const [start,end]=first,length=end-start+1;
    if(length>64)return null;
    for(let lane=1;lane<width;lane++){
      const range=limits(lane);
      if(!range||range[0]!==start||range[1]!==end)return null;
    }
    return {x:(startX+dx*start)*size,y:(startY+dy*start)*size,
      w:(dx?length:width)*size,h:(dy?length:width)*size,direction};
  }

  function perimeter(scene){
    const cols=Math.ceil(scene.width/size),rows=Math.ceil(scene.height/size);
    const cells=[];
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      if(x===0||x===cols-1||y===0||y===rows-1)cells.push([x,y]);
    }
    return cells;
  }

  function obstacleIntersects(o,tx,ty){
    if(o.removed||!o.collision||passage(o.asset))return false;
    const {x,y}=cellCenter(tx,ty),c=o.collision,left=o.x+c.x,top=o.y+c.y;
    return x+11>left&&x-11<left+c.w&&y+11>top&&y-11<top+c.h;
  }

  function collisionMode(o){
    if(o.collisionMode)return o.collisionMode;
    const c=o.collision;
    return !c||(c.x===0&&c.y===0&&c.w===o.w&&c.h===o.h)?'auto':'manual';
  }
  function resize(o,w,h){
    const collision=o.collision;
    if(!collision||collisionMode(o)==='manual')return {...o,w,h};
    const sx=w/o.w,sy=h/o.h;
    return {...o,w,h,collision:{x:collision.x*sx,y:collision.y*sy,
      w:Math.max(1,collision.w*sx),h:Math.max(1,collision.h*sy)},collisionMode:'auto'};
  }

  window.FishingAquariumTraversal=Object.freeze({boundaries,passages,boundary,passage,
    compile,span,perimeter,passageCells,obstacleIntersects,collisionMode,resize});
})();
