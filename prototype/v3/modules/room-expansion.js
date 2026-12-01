(function exposeRooms(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.FishingAquariumRooms=api;
})(globalThis,function(){
  'use strict';

  const PRICE=250; // Temporary. The original game has no room pricing rule.
  const ORIGIN=Object.freeze({x:0,y:0});
  const directions=Object.freeze([
    {name:'위',dx:0,dy:-1},{name:'오른쪽',dx:1,dy:0},
    {name:'아래',dx:0,dy:1},{name:'왼쪽',dx:-1,dy:0}
  ]);
  const key=(x,y)=>x+','+y;
  const valid=room=>room&&Number.isSafeInteger(room.x)&&Number.isSafeInteger(room.y);
  const adjacent=(x,y)=>directions.map(({dx,dy})=>({x:x+dx,y:y+dy}));

  function createGeometry(cols,rows,tile=32){
    const w=cols*tile,h=rows*tile,wall=tile*2;
    const verticalCenter=Math.min(28,cols-3)*tile,horizontalCenter=Math.min(17,rows-3)*tile,half=tile;
    const origin=[ORIGIN];
    const cache=new WeakMap();
    const locate=(x,y)=>({x:Math.floor(x/w),y:Math.floor(y/h)});
    function normalize(input,onIssue=()=>{}){
      if(input===undefined)return [...origin];
      const remaining=new Map();
      if(!Array.isArray(input)){onIssue('aquarium.rooms: invalid list');return [...origin];}
      for(const room of input){
        if(!valid(room)||!Number.isSafeInteger((Math.abs(room.x)+2)*w)||
           !Number.isSafeInteger((Math.abs(room.y)+2)*h)){
          onIssue('aquarium.rooms: invalid coordinate');continue;
        }
        const id=key(room.x,room.y);
        if(remaining.has(id)){onIssue('aquarium.rooms: duplicate coordinate');continue;}
        remaining.set(id,{x:room.x,y:room.y});
      }
      const connected=[ORIGIN];
      remaining.delete(key(0,0));
      for(let i=0;i<connected.length;i++){
        for(const next of adjacent(connected[i].x,connected[i].y)){
          const id=key(next.x,next.y);
          if(remaining.delete(id))connected.push(next);
        }
      }
      if(remaining.size)onIssue('aquarium.rooms: disconnected coordinates');
      return connected;
    }
    function view(rooms=origin){
      if(cache.has(rooms))return cache.get(rooms);
      const index=new Map();
      let minX=0,minY=0,maxX=0,maxY=0;
      for(const room of rooms){
        index.set(key(room.x,room.y),room);
        minX=Math.min(room.x,minX);maxX=Math.max(room.x,maxX);
        minY=Math.min(room.y,minY);maxY=Math.max(room.y,maxY);
      }
      const owns=(x,y)=>index.has(key(x,y));
      function doors(room,depth=wall){
        const x=room.x*w,y=room.y*h;
        return directions.flatMap(direction=>{
          const {dx,dy}=direction;
          if(!owns(room.x+dx,room.y+dy))return [];
          const opening=dx===0?{x:x+verticalCenter-half,y:dy<0?y:y+h-depth,w:half*2,h:depth}:
            {x:dx<0?x:x+w-depth,y:y+horizontalCenter-half,w:depth,h:half*2};
          return [{...opening,...direction}];
        });
      }
      function walkable(x,y){
        const cell=locate(x,y);
        if(!owns(cell.x,cell.y))return false;
        const lx=x-cell.x*w,ly=y-cell.y*h;
        if(lx>=wall&&lx<=w-wall&&ly>=wall&&ly<=h-wall)return true;
        if(lx>=verticalCenter-half&&lx<=verticalCenter+half){
          return ly<wall?owns(cell.x,cell.y-1):ly>h-wall&&owns(cell.x,cell.y+1);
        }
        if(ly>=horizontalCenter-half&&ly<=horizontalCenter+half){
          return lx<wall?owns(cell.x-1,cell.y):lx>w-wall&&owns(cell.x+1,cell.y);
        }
        return false;
      }
      function permits(x,y,r){
        return walkable(x,y)&&walkable(x-r,y-r)&&walkable(x-r,y+r)&&walkable(x+r,y-r)&&walkable(x+r,y+r);
      }
      function visible(x,y,width,height){
        const start=locate(x,y),end=locate(x+width,y+height);
        const result=[];
        for(let ry=start.y;ry<=end.y;ry++)for(let rx=start.x;rx<=end.x;rx++){
          const room=index.get(key(rx,ry));
          if(room)result.push(room);
        }
        return result;
      }
      const result={owns,doors,permits,visible,bounds:{x:minX*w,y:minY*h,w:(maxX-minX+1)*w,h:(maxY-minY+1)*h}};
      cache.set(rooms,result);
      return result;
    }
    function quote(state,room,blocked=()=>false){
      if(!valid(room)||!Number.isSafeInteger((Math.abs(room.x)+2)*w)||
         !Number.isSafeInteger((Math.abs(room.y)+2)*h))return '유효한 방 좌표를 선택하세요.';
      const owned=view(state.aquarium.rooms);
      if(owned.owns(room.x,room.y))return '이미 보유한 방입니다.';
      if(!adjacent(room.x,room.y).some(next=>owned.owns(next.x,next.y)))return '보유한 방과 맞닿은 위치를 선택하세요.';
      if(blocked(room))return '통로 예정 위치에 가구나 시설이 있어 구매할 수 없습니다.';
      if(state.money<PRICE)return '골드가 부족합니다.';
      return '';
    }
    function purchase(state,room,persist,blocked){
      const error=quote(state,room,blocked);
      if(error)return {error};
      const next={...state,money:state.money-PRICE,aquarium:{...state.aquarium,
        rooms:[...(state.aquarium.rooms||origin),{x:room.x,y:room.y}]}};
      if(!persist(next))return {error:'저장에 실패했습니다. 방과 골드가 그대로 유지됩니다.'};
      return {state:next};
    }
    return {w,h,wall,locate,normalize,view,quote,purchase};
  }
  return {PRICE,ORIGIN,directions,adjacent,key,createGeometry};
});
