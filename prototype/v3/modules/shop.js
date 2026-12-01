(function exposeShop(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.FishingAquariumShop=api;
})(globalThis,function(){
  'use strict';

  function createShop({species,items,rods,bag}){
    const merchandise=[
      {kind:'rod',id:'wide',category:'rod',...rods.wide,price:rods.wide.buy},
      ...['wideBait','curiosityBait','iceBomb'].map(id=>({kind:'item',category:items[id].type,...items[id]}))
    ];
    const product=id=>merchandise.find(item=>item.id===id);
    const eligible=entry=>entry?.kind==='fish'&&!entry.locked&&Object.hasOwn(species,entry.id);
    const stockLimit=item=>item.kind==='rod'?1:item.stack;
    function quoteBuy(state,id,q){
      const item=product(id);
      if(!item||!Number.isSafeInteger(q)||q<1||q>stockLimit(item))return {error:'구매할 수 없는 수량입니다.'};
      if(item.kind==='rod'&&state.equipment.ownedRods[id])return {error:'이미 보유한 장비입니다.'};
      const total=item.price*q;
      if(item.kind==='item'&&bag.count(state,'item',id)+q>item.stack)return {error:'보유 한도 초과'};
      if(!bag.room(state,item.kind,id,q))return {error:'가방 만석'};
      if(state.money<total)return {error:'골드 부족'};
      return {total};
    }
    function quoteSale(state,requests){
      if(!requests.length)return {error:'판매할 슬롯을 선택하세요.'};
      const used=new Set(),lines=[];
      for(const {index,id,q,stackAmount} of requests){
        const entry=state.inventory.slots[index];
        if(!Number.isSafeInteger(index)||used.has(index)||!eligible(entry)||entry.id!==id||
           entry.q!==stackAmount||!Number.isSafeInteger(q)||q<1||q>entry.q){
          return {error:'가방이 변경되었습니다. 판매할 슬롯을 다시 선택하세요.'};
        }
        used.add(index);
        const {name,price}=species[id];
        lines.push({index,id,name,q,price,total:price*q});
      }
      const total=lines.reduce((sum,line)=>sum+line.total,0);
      if(!Number.isSafeInteger(state.money+total))return {error:'골드 보유 한도를 초과합니다.'};
      return {lines,total};
    }
    function planSale(state,index,q){
      const entry=state.inventory.slots[index];
      return eligible(entry)?{index,id:entry.id,q:q??entry.q,stackAmount:entry.q}:null;
    }
    function transact(state,order,persist){
      if(state.pendingCatch)return {error:'포획 보류를 먼저 처리하세요.'};
      const buying=order.kind==='buy';
      if(!buying&&order.kind!=='sell')return {error:'알 수 없는 거래입니다.'};
      const quote=buying?quoteBuy(state,order.id,order.q):quoteSale(state,order.requests);
      if(quote.error)return quote;
      const next=structuredClone(state);
      if(buying){
        const item=product(order.id);
        if(!bag.add(next,item.kind,item.id,order.q))return {error:'가방에 구매품을 담을 수 없습니다.'};
        next.money-=quote.total;
        next.shopNew=[...new Set([...(next.shopNew||[]),item.id])];
      }else{
        for(const line of quote.lines){
          const entry=next.inventory.slots[line.index];
          entry.q-=line.q;
          if(!entry.q)next.inventory.slots[line.index]=null;
        }
        bag.sync(next);
        next.money+=quote.total;
      }
      if(!persist(next))return {error:'저장에 실패했습니다. 거래를 취소했습니다.'};
      return {state:next,total:quote.total};
    }
    return {merchandise,product,eligible,stockLimit,quoteBuy,quoteSale,planSale,transact};
  }
  return {createShop};
});
