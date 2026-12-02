(() => {
  'use strict';

  const size = 32;
  const palette = {near:[107,188,170], mid:[61,147,155], far:[40,99,131]};
  const shore = [206,218,169];
  const root = new URL('../assets/pixel/',document.currentScript.src);
  const images = new Map();
  const samples = new Map();
  const tiles = new Map();
  const depthKeys = Object.keys(palette);
  const ready = Promise.all([...depthKeys,'stones','grass','ripple'].map(name=>new Promise(resolve=>{
    const image=new Image();
    // The preview host redirects PNG requests to GitHub Raw.
    image.crossOrigin='anonymous';
    image.onload=()=>{
      try{
        if(isWater(name)){
          const canvas=surface(size*4,size);
          const ctx=canvas.getContext('2d',{willReadFrequently:true});
          ctx.drawImage(image,0,0,canvas.width,size);
          samples.set(name,ctx.getImageData(0,0,canvas.width,size).data);
          tiles.clear();
        }
        images.set(name,image);
      }catch(error){
        console.warn('Water texture fallback:',name,error);
      }finally{
        resolve();
      }
    };
    image.onerror=resolve;
    image.src=new URL('water-'+name+'.png',root);
  })));

  function surface(width,height){
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    return canvas;
  }
  function isWater(depth){return Object.hasOwn(palette,depth);}
  function hash(x,y){
    let bits=Math.imul(x,374761393)+Math.imul(y,668265263);
    bits=Math.imul(bits^(bits>>>13),1274126177);
    return (bits^(bits>>>16))>>>0;
  }
  const offsets=[[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]];
  function staticTile(depth,variant,neighbors,renewed){
    const key=(renewed?'r':'')+depth+variant+neighbors.map(type=>type?.[0]||'-').join('');
    if(tiles.has(key))return tiles.get(key);
    const canvas=surface(size,size),ctx=canvas.getContext('2d');
    const image=ctx.createImageData(size,size);
    const texture=samples.get(depth),base=palette[depth];
    const colors=neighbors.map(type=>palette[type]||(renewed?[198,207,159]:shore));
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      // At a shared depth edge each tile approaches the same midpoint.
      // The bilinear corner also includes the diagonal for 1-tile channels.
      const left=Math.max(0,(8-x-.5)/16),right=Math.max(0,(x-size+8+.5)/16);
      const top=Math.max(0,(8-y-.5)/16),bottom=Math.max(0,(y-size+8+.5)/16);
      const wx=[left,1-left-right,right],wy=[top,1-top-bottom,bottom];
      const index=(y*size+x)*4,sample=(y*size*4+variant*size+x)*4;
      for(let channel=0;channel<3;channel++){
        let value=0,own=0;
        for(let i=0;i<9;i++){
          const weight=wx[i%3]*wy[Math.floor(i/3)];
          value+=colors[i][channel]*weight;
          if(neighbors[i]===depth)own+=weight;
        }
        const grain=texture?texture[sample+channel]-base[channel]:0;
        image.data[index+channel]=value+grain*own;
      }
      image.data[index+3]=255;
    }
    ctx.putImageData(image,0,0);
    if(tiles.size>=512)tiles.delete(tiles.keys().next().value);
    tiles.set(key,canvas);
    return canvas;
  }

  function drawTile(ctx,depth,tx,ty,x,y,depthAt,time,waves=true,renewed=false){
    const seed=hash(tx,ty);
    const neighbors=depthAt?offsets.map(([dx,dy])=>depthAt(tx+dx,ty+dy)):Array(9).fill(depth);
    ctx.drawImage(staticTile(depth,seed%4,neighbors,renewed),x,y);
    const detail=seed>>>4;
    const prop=depth==='near'&&detail%9===0?'stones':
      depth==='near'&&detail%7===0||depth==='mid'&&detail%17===0?'grass':null;
    if(prop&&images.has(prop))ctx.drawImage(images.get(prop),x+5+detail%7,y+11+detail%6,15,10);
    if(waves)drawRipple(ctx,depth,seed,x,y,time);
  }

  function drawRipple(ctx,depth,seed,x,y,time){
    const wave=images.get('ripple');
    if(!wave||(seed>>>4)%5!==0)return;
    const phase=time===null?3:(Math.floor(time/460)+(seed>>>16))%8;
    const opacity=waveOpacity[phase],previous=ctx.globalAlpha;
    ctx.globalAlpha=previous*opacity*(depth==='near'?.46:depth==='mid'?.34:.27);
    ctx.drawImage(wave,x+4+phase,y+5+(seed>>>10)%16,16,6);
    ctx.globalAlpha=previous;
  }
  const waveOpacity=[.65,.77,.9,1,.88,.76,.64,.56];

  function drawLegacy(ctx,pond,x,y,time,cull=true){
    const left=Math.max(cull?Math.floor(x/size):-Infinity,Math.floor((pond.cx-1.18*pond.rx)/size));
    const right=Math.min(cull?Math.ceil((x+ctx.canvas.width)/size):Infinity,Math.ceil((pond.cx+1.18*pond.rx)/size));
    const top=Math.max(cull?Math.floor(y/size):-Infinity,Math.floor((pond.cy-1.18*pond.ry)/size));
    const bottom=Math.min(cull?Math.ceil((y+ctx.canvas.height)/size):Infinity,Math.ceil((pond.cy+1.18*pond.ry)/size));
    if(left>=right||top>=bottom)return;
    for(const [index,scale] of [1,.72,.42].entries()){
      const depth=depthKeys[index];
      ctx.save();
      ctx.beginPath();
      for(let step=0;step<=112;step++){
        const angle=step/112*2*Math.PI,edge=window.FishingAquariumMap.pondBoundaryScale(angle)*scale;
        const px=pond.cx+Math.cos(angle)*pond.rx*edge-x,py=pond.cy+Math.sin(angle)*pond.ry*edge-y;
        if(step)ctx.lineTo(px,py);else ctx.moveTo(px,py);
      }
      ctx.closePath();ctx.clip();
      for(let ty=top;ty<bottom;ty++)for(let tx=left;tx<right;tx++)drawTile(ctx,depth,tx,ty,tx*size-x,ty*size-y,null,time);
      ctx.strokeStyle=index?'#a6e0d338':'#d1e7bcaa';
      ctx.lineWidth=index?3:6;
      ctx.stroke();
      ctx.restore();
    }
  }

  window.FishingAquariumWater = Object.freeze({drawRipple,hash,ready,drawTile,drawLegacy});
})();
