(() => {
  'use strict';

  const traversal=window.FishingAquariumTraversal;
  const root=new URL('../assets/pixel/',document.currentScript.src);
  const images=new Map();
  const themed=['stone-wall','forest-edge','bridge-wood','bridge-stone'];
  const themedId=(id,theme)=>theme==='renewed'&&themed.includes(id)?'renewed-'+id:id;
  const ready=Promise.all([...traversal.boundaries,...traversal.passages,'lookout-stairs',...themed.map(id=>'renewed-'+id)].map(id=>new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>{images.set(id,img);resolve();};
    img.onerror=resolve;
    img.src=new URL(id.startsWith('renewed-')?'renewed-terrain-'+id.slice(8)+'.png':'terrain-'+id+'.png',root);
  })));
  const fallback={'lookout-cliff':'#766d65',cliff:'#777160','stone-wall':'#9a9991','forest-edge':'#486c42',
    'bridge-wood':'#a37e54','bridge-stone':'#8b9390','cliff-stairs':'#aa9d82'};
  function base(ctx,id,x,y,theme){
    ctx.fillStyle=fallback[id];ctx.fillRect(x,y,32,32);
    const image=images.get(themedId(id,theme));
    if(image)ctx.drawImage(image,x,y,32,32);
  }

  function boundary(ctx,terrain,type,tx,ty,x,y,theme){
    if(type==='lookout-cliff'&&images.has(type)){
      const before=terrain[tx+','+(ty-1)]===type,after=terrain[tx+','+(ty+1)]===type;
      const atlas=images.get(type),column=tx%4*16;
      if(before||after)ctx.drawImage(atlas,column,!before?0:after?16:32,16,16,x,y,32,32);
      else{
        ctx.drawImage(atlas,column,0,16,8,x,y,32,16);
        ctx.drawImage(atlas,column,40,16,8,x,y+16,32,16);
      }
      return;
    }
    base(ctx,type,x,y,theme);
    const same=(dx,dy)=>terrain[(tx+dx)+','+(ty+dy)]===type;
    ctx.fillStyle='#192b2870';
    if(!same(0,1))ctx.fillRect(x,y+28,32,4);
    if(!same(1,0))ctx.fillRect(x+29,y,3,32);
    ctx.fillStyle='#fff4c246';
    if(!same(0,-1))ctx.fillRect(x,y,32,2);
    if(!same(-1,0))ctx.fillRect(x,y,2,32);
    for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      const side=same(dx,0),top=same(0,dy);
      if(side&&top&&same(dx,dy)||side!==top)continue;
      const px=x+(dx===1?28:0),py=y+(dy===1?28:0);
      ctx.fillStyle=side&&top?'#17282085':'#25382b66';
      ctx.fillRect(px,py,4,4);
    }
  }

  function deck(ctx,id,lane,lanes,section,sections,theme){
    const image=images.get(themedId(id,theme));
    if(lanes===1||!image){base(ctx,id,-16,-16,theme);return;}
    const stairs=id==='cliff-stairs';
    const side=lane===0?0:7,sideEnd=lane===lanes-1?32:25;
    const face=section===0?0:3,faceEnd=section===sections-1?32:29;
    const scale=image.naturalWidth/32;
    const start=value=>Math.round(value*scale);
    const extent=(startAt,endAt)=>start(endAt)-start(startAt);
    if(stairs)ctx.drawImage(image,start(side),start(face),extent(side,sideEnd),extent(face,faceEnd),-16,-16,32,32);
    else ctx.drawImage(image,start(face),start(side),extent(face,faceEnd),extent(side,sideEnd),-16,-16,32,32);
  }

  function draw(ctx,scene,objects,grid,x=0,y=0,transformed=false,debug=false){
    if(!scene)return;
    const terrain=scene.terrain||{};
    const transform=ctx.getTransform();
    const left=transformed?-transform.e/transform.a:x,top=transformed?-transform.f/transform.d:y;
    const width=ctx.canvas.width/(transformed?transform.a:1);
    const height=ctx.canvas.height/(transformed?transform.d:1);
    const drawPassages=objects.filter(o=>!o.removed&&traversal.passage(o.asset));
    if(!scene.terrain&&!drawPassages.length&&!debug)return;
    ctx.save();ctx.beginPath();ctx.rect(-x,-y,scene.width,scene.height);ctx.clip();
    const firstX=Math.max(0,Math.floor(left/32)),firstY=Math.max(0,Math.floor(top/32));
    const lastX=Math.min(Math.ceil(scene.width/32),Math.ceil((left+width)/32));
    const lastY=Math.min(Math.ceil(scene.height/32),Math.ceil((top+height)/32));
    for(let ty=firstY;ty<lastY;ty++)for(let tx=firstX;tx<lastX;tx++){
      const type=terrain[tx+','+ty],px=tx*32-x,py=ty*32-y;
      if(type)boundary(ctx,terrain,type,tx,ty,px,py,scene.theme);
    }
    for(const o of drawPassages){
      const invalid=grid.errors.has(o.id);
      ctx.save();
      if(invalid)ctx.globalAlpha=.48;
      for(const [tx,ty] of traversal.passageCells(o)){
        if(tx<firstX||tx>=lastX||ty<firstY||ty>=lastY)continue;
        ctx.save();ctx.translate(tx*32-x+16,ty*32-y+16);
        const vertical=o.direction==='vertical';
        if(vertical!==(o.asset==='cliff-stairs'))ctx.rotate(Math.PI/2);
        const lanes=(vertical?o.w:o.h)/32,sections=(vertical?o.h:o.w)/32;
        let lane=vertical?tx-o.x/32:ty-o.y/32;
        if(vertical&&o.asset!=='cliff-stairs')lane=lanes-1-lane;
        let section=vertical?ty-o.y/32:tx-o.x/32;
        if(!vertical&&o.asset==='cliff-stairs')section=sections-1-section;
        const study=o.asset==='cliff-stairs'&&terrain[tx+','+ty]==='lookout-cliff'&&images.get('lookout-stairs');
        if(study){
          const column=lanes===1?1:lane===0?0:lane===lanes-1?2:1;
          ctx.drawImage(study,column*16,0,16,16,-16,-16,32,32);
        }else deck(ctx,o.asset,lane,lanes,section,sections,scene.theme);
        if(!invalid&&scene.theme==='renewed'&&(section===0||section===sections-1)){
          // Mark the land-facing sill in local passage coordinates; the
          // bridge and stairs use different longitudinal axes.
          ctx.fillStyle=study?'#e0ccb0':'#6e68537a';
          if(o.asset==='cliff-stairs')ctx.fillRect(-16,section===0?-16:14,32,2);
          else ctx.fillRect(section===0?-16:14,-16,2,32);
        }
        ctx.restore();
      }
      ctx.restore();
      if(invalid&&transformed){
        ctx.strokeStyle='#ff756b';ctx.strokeRect(o.x-x,o.y-y,o.w,o.h);
      }
    }
    if(debug)for(let ty=firstY;ty<lastY;ty++)for(let tx=firstX;tx<lastX;tx++){
      ctx.fillStyle=grid.blocked(tx,ty)?'#df565766':'#5dd88748';
      ctx.fillRect(tx*32-x,ty*32-y,32,32);
    }
    ctx.restore();
  }

  window.FishingAquariumTerrainArt=Object.freeze({draw,ready});
})();
