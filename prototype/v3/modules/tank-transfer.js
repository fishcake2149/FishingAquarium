(function exposeTankTransfer(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.FishingAquariumTankTransfer=api;
})(globalThis,function(){
  'use strict';

  function createTankTransfer({species,buildDefs,bag,displayedTotal}){
    function tank(state,id){
      if(id==='main')return {name:'메인 수조',fish:state.aquarium.displayed,capacity:state.aquarium.mainTankCapacity};
      const placed=state.placed.find(entry=>id==='placed:'+entry.uid);
      const definition=placed&&buildDefs[placed.type];
      if(definition?.capacity>0)return {name:definition.name,fish:placed.fish||{},capacity:definition.capacity,placed};
      return null;
    }
    function quote(state,{tankId,direction,slot,id,quantity}){
      const target=tank(state,tankId);
      if(state.pendingCatch)return '포획 보류를 먼저 처리하세요.';
      if(!target)return '수조를 찾을 수 없습니다.';
      if(tankId==='main'&&!state.story.firstTankRepaired)return '수조를 먼저 수리하세요.';
      if(!Number.isSafeInteger(quantity)||quantity<1)return '이동할 수량을 확인하세요.';
      if(direction==='display'){
        const entry=state.inventory.slots[slot];
        if(!Number.isSafeInteger(slot)||!entry||entry.kind!=='fish'||!Object.hasOwn(species,entry.id))return '가방에서 전시할 생물을 선택하세요.';
        if(entry.locked)return '잠긴 스택은 옮길 수 없습니다.';
        if(entry.q<quantity)return '가방의 생물 수량이 부족합니다.';
        if(displayedTotal(target.fish)+quantity>target.capacity)return '수조의 빈 자리가 부족합니다.';
      }else if(direction==='recover'){
        if(!Object.hasOwn(species,id)||!(target.fish[id]>=quantity))return '수조의 생물 수량이 부족합니다.';
        if(slot!==undefined&&!bag.roomAt(state,slot,'fish',id,quantity))return '빈 슬롯 또는 같은 생물의 잠기지 않은 스택을 선택하세요.';
        if(!bag.room(state,'fish',id,quantity))return '가방의 빈 자리가 부족합니다.';
      }else return '이동 방향을 확인하세요.';
      return '';
    }
    function transact(state,order,persist){
      const error=quote(state,order);
      if(error)return {error};
      const next=structuredClone(state);
      const target=tank(next,order.tankId);
      const {direction,slot,quantity}=order;
      let id=order.id,reopened=false;
      if(direction==='display'){
        const entry=next.inventory.slots[slot];
        id=entry.id;
        entry.q-=quantity;
        if(!entry.q)next.inventory.slots[slot]=null;
        bag.sync(next);
        target.fish[id]=(target.fish[id]||0)+quantity;
        if(next.story.firstTankRepaired&&!next.aquarium.isOpen){
          next.aquarium.isOpen=true;
          next.story.localReopening=true;
          next.story.stage=Math.max(next.story.stage,3);
          reopened=true;
        }
      }else{
        const added=slot===undefined?bag.add(next,'fish',id,quantity):bag.addAt(next,slot,'fish',id,quantity);
        if(!added)return {error:'가방의 빈 자리가 부족합니다.'};
        target.fish[id]-=quantity;
        if(!target.fish[id])delete target.fish[id];
      }
      if(target.placed)target.placed.fish=target.fish;
      if(!persist(next))return {error:'저장에 실패했습니다. 가방과 수조가 그대로 유지됩니다.'};
      return {state:next,id,reopened};
    }
    return {tank,quote,transact};
  }
  return {createTankTransfer};
});
