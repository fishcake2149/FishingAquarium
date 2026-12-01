(function exposeCodex(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.FishingAquariumCodex=api;
})(globalThis,function(){
  'use strict';

  // Coordinates in the 960 × 400 design area, below the plate heading.
  const pages=[
    {title:'물가와 얕은 연못',entries:[
      ['minnow',1,24,21,290,133,-7],
      ['loach',2,318,69,327,110,5],
      ['crucian',3,650,10,283,176,3,true],
      ['snail',4,38,161,165,141,-6],
      ['waterBug',5,211,180,178,148,9],
      ['frog',6,394,181,255,167,-4],
      ['shrimp',8,658,192,269,183,-8,true]
    ]},
    {title:'연못 안쪽과 물속 은신처',entries:[
      ['carp',7,24,14,331,174,-4,true],
      ['divingBeetle',9,362,108,157,132,8],
      ['goldfish',10,572,12,350,166,3,true],
      ['salamander',11,29,212,319,155,7,true],
      ['softshell',12,358,245,162,141,-6],
      ['snakehead',13,524,180,419,114,-4],
      ['bullhead',14,556,296,373,103,2]
    ]}
  ];
  function pageIndex(value){
    return Number.isInteger(value)&&value>=0&&value<pages.length?value:0;
  }
  function entries(codex,page){
    return pages[pageIndex(page)].entries.map(([id,number,x,y,w,h,angle,reverse=false])=>({
      record:Object.hasOwn(codex,id)?codex[id]:null,id,number,x,y,w,h,angle,reverse
    }));
  }
  function discovered(codex){
    return pages.reduce((sum,_,page)=>sum+entries(codex,page).filter(entry=>entry.record).length,0);
  }
  function recordCatch(previous,size,day){
    const rec=previous||{count:0,minSize:null,maxSize:null,firstLocation:'연못 마을',firstDay:day,unread:true};
    return {
      record:rec.maxSize==null||size>rec.maxSize,
      entry:{...rec,count:rec.count+1,minSize:rec.minSize==null?size:Math.min(rec.minSize,size),
        maxSize:rec.maxSize==null?size:Math.max(rec.maxSize,size),lastDay:day}
    };
  }
  return {pages,pageIndex,entries,discovered,recordCatch};
});
