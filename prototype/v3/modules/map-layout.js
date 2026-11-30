(() => {
  const box = (x,y,w,h) => Object.freeze({x,y,w,h});
  const aquarium = Object.freeze({
    cols:46, rows:27,
    tank:box(7,3,20,10),
    room:box(29,4,13,10),
    desk:box(33,7,3,2),
    door:box(33,13.58,3,.42),
    walls:Object.freeze([box(29,4,13,.42),box(29,4,.42,10),box(41.58,4,.42,10),box(29,13.58,4,.42),box(36,13.58,6,.42)]),
    exit:box(4,22,3,2),
    spawn:Object.freeze({x:6,y:22}),
    decorations:Object.freeze([
      Object.freeze({id:'small-tank', bounds:box(2.2,14,1.6,1.25)}),
      Object.freeze({id:'small-tank', bounds:box(42.2,14,1.6,1.25)})
    ])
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
  const assets=['tree','pine','rock','shop','aquarium','tank','small-tank','flower','bench','plant','grass','dirt','stone','water','wall','floor','exit'];
  const builtIn=/^(building|rock|tree|pine|flower|npc|fixture|spawn):[a-zA-Z0-9-]+$/;
  const finite=(value,min,max)=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
  function validate(raw) {
    if(raw?.version!==1 || !raw.scenes) throw new Error('지원하지 않는 맵 형식입니다.');
    const result={version:1,scenes:{}};
    for(const scene of scenes){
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
        if(o.path!=null){
          if(!Array.isArray(o.path)||o.path.length>100||o.path.some(p=>!p||!finite(p.x,0,data.width)||!finite(p.y,0,data.height)))throw new Error('NPC 경유점을 확인하세요.');
          clean.path=o.path.map(({x,y})=>({x,y}));
        }
        return clean;
      });
      result.scenes[scene]={width:data.width,height:data.height,objects};
    }
    return result;
  }
  window.FishingAquariumMap = Object.freeze({aquarium,trees,npcSchedules,storageKey,assets,validate});
})();
