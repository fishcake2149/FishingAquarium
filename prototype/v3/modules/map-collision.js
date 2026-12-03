(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.FishingAquariumCollision=api;
})(globalThis,function(){
  'use strict';
  // Insets, measured against the full PNG including transparent margins.
  const profiles={
    tree:[.39,.82,.23,.15],
    'tree-scale-study':[.42,.85,.16,.125],
    'house-scale-study':[.0875,.50,.825,.4143],'furniture-shop':[.0875,.435,.825,.509],pine:[.40,.81,.20,.16],
    bench:[.08,.63,.84,.27],fence:[.085,.52,.83,.17],
    rock:[.12,.49,.76,.45],signpost:[.33,.80,.24,.20],
    lamp:[.38,.79,.24,.20],planter:[.07,.57,.86,.41],
    plant:[.25,.65,.50,.31],shrub:[.19,.52,.62,.38],
    tank:[.03,.62,.94,.36],'small-tank':[.04,.52,.92,.45],
    bus:[.04,.50,.92,.45],'bus-stop':[.09,.61,.79,.32]
  };
  const foundations=new Set(['shop','aquarium','house-small','house-large','house-standard','house-wood','house-scale-study']);
  const solid=new Set(['wall','bed','desk','chair','table','shelf','kitchen','cabinet']);
  function footprint(asset,w,h,rotation=0){
    if(asset==='fence'&&rotation===90)return rotateFence({w:h,h:w,collision:footprint(asset,h,w)}).collision;
    const profile=Object.hasOwn(profiles,asset)?profiles[asset]:foundations.has(asset)?[.04,.24,.92,.74]:
      solid.has(asset)?[0,0,1,1]:null;
    if(!profile)return null;
    const [x,y,width,height]=profile;
    return {x:Math.round(x*w),y:Math.round(y*h),w:Math.max(1,Math.round(width*w)),h:Math.max(1,Math.round(height*h))};
  }
  function rotateFence(o){
    const collision=o.collision,vertical=o.rotation===90;
    const rotated=collision&&(vertical?
      {x:collision.y,y:o.w-collision.x-collision.w,w:collision.h,h:collision.w}:
      {x:o.h-collision.y-collision.h,y:collision.x,w:collision.h,h:collision.w});
    return {...o,w:o.h,h:o.w,collision:rotated,rotation:vertical?0:90};
  }
  function makeIndex(shapes,cell=96){
    const cells=new Map();
    const key=(x,y)=>x+','+y;
    for(const shape of shapes){
      if(!shape)continue;
      for(let y=Math.floor(shape.y/cell);y<=Math.floor((shape.y+shape.h)/cell);y++){
        for(let x=Math.floor(shape.x/cell);x<=Math.floor((shape.x+shape.w)/cell);x++){
          const id=key(x,y);
          if(!cells.has(id))cells.set(id,[]);
          cells.get(id).push(shape);
        }
      }
    }
    function blocked(x,y,r){
      for(let cy=Math.floor((y-r)/cell);cy<=Math.floor((y+r)/cell);cy++){
        for(let cx=Math.floor((x-r)/cell);cx<=Math.floor((x+r)/cell);cx++){
          const list=cells.get(key(cx,cy));
          if(!list)continue;
          for(const box of list){
            if(box.radius){
              if((x-box.x-box.radius)**2+(y-box.y-box.radius)**2<(r+box.radius)**2)return true;
            }else{
              const dx=x-Math.max(box.x,Math.min(x,box.x+box.w));
              const dy=y-Math.max(box.y,Math.min(y,box.y+box.h));
              if(dx*dx+dy*dy<r*r)return true;
            }
          }
        }
      }
      return false;
    }
    return {blocked};
  }
  return {footprint,rotateFence,makeIndex};
});
