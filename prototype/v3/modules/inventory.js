(function exposeInventory(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.FishingAquariumInventory=api;
})(globalThis,function createInventoryModule(){
  'use strict';

  function createInventory({species,items,rods,bobbers}){
    const catalog={fish:species,item:items,rod:rods,bobber:bobbers};
    const gear=kind=>kind==='rod'||kind==='bobber';
    const limit=(kind,id)=>gear(kind)?1:kind==='item'?items[id].stack:999999;
    const stack=(kind,id,q=1,locked=false)=>({kind,id,q,locked});
    const matches=(entry,kind,id)=>entry?.kind===kind&&entry.id===id;
    function count(state,kind,id,available=false){
      return state.inventory.slots.reduce((total,entry)=>total+
        (matches(entry,kind,id)&&(!available||!entry.locked)?entry.q:0),0);
    }
    function sync(state){
      const bag=state.inventory;
      bag.fish={};
      bag.items=Object.fromEntries(Object.keys(items).map(id=>[id,0]));
      state.equipment.ownedRods=Object.fromEntries(Object.keys(rods).map(id=>[id,Number(state.equipment.rod===id)]));
      for(const entry of bag.slots){
        if(!entry)continue;
        const counts=entry.kind==='fish'?bag.fish:entry.kind==='item'?bag.items:null;
        if(counts)counts[entry.id]=(counts[entry.id]||0)+entry.q;
        if(entry.kind==='rod')state.equipment.ownedRods[entry.id]=1;
      }
      if(state.equipment.bait&&!count(state,'item',state.equipment.bait,true))state.equipment.bait=null;
    }
    function normalize(state,source,report){
      const bag=state.inventory, legacy=!Array.isArray(source.slots);
      const input=legacy?[]:source.slots;
      const slots=Array(Math.max(bag.capacity,input.length)).fill(null);
      const unique=new Set();
      for(const kind of ['rod','bobber'])if(state.equipment[kind])unique.add(kind+':'+state.equipment[kind]);
      function place(entry,preferred){
        if(gear(entry.kind)){
          const key=entry.kind+':'+entry.id;
          if(unique.has(key))return;
          unique.add(key);
        }
        let remaining=entry.q,index=preferred;
        while(remaining>0){
          if(index==null||slots[index]!==null)index=slots.indexOf(null);
          if(index<0)index=slots.length;
          const q=Math.min(limit(entry.kind,entry.id),remaining);
          slots[index]={...entry,q};remaining-=q;index=null;
        }
      }
      if(legacy){
        for(const [kind,counts] of [['fish',bag.fish],['item',bag.items],['rod',state.equipment.ownedRods]]){
          for(const [id,q] of Object.entries(counts))if(q>0)place(stack(kind,id,q),null);
        }
        report.migrated=true;
      }else{
        for(const [i,entry] of input.entries()){
          if(entry==null)continue;
          const valid=catalog[entry.kind]&&Object.hasOwn(catalog[entry.kind],entry.id);
          if(!valid||!Number.isSafeInteger(entry.q)||entry.q<1){
            report.issues.push('inventory.slots: invalid entry');
            continue;
          }
          // Each saved slot has the same bound as an in-game stack.
          const q=Math.min(entry.q,limit(entry.kind,entry.id));
          if(q!==entry.q)report.issues.push('inventory.slots: quantity repaired');
          place(stack(entry.kind,entry.id,q,entry.locked===true),i);
        }
      }
      if(slots.length>bag.capacity)report.issues.push('inventory.capacity: slots retained');
      bag.capacity=slots.length;bag.slots=slots;
      sync(state);
    }
    function room(state,kind,id,q=1){
      if(kind==='item'&&count(state,kind,id)+q>limit(kind,id))return false;
      if(gear(kind)&&(count(state,kind,id)||state.equipment[kind]===id))return false;
      return state.inventory.slots.reduce((space,entry)=>
        space+(!entry?limit(kind,id):matches(entry,kind,id)&&!entry.locked?Math.max(0,limit(kind,id)-entry.q):0),0)>=q;
    }
    function add(state,kind,id,q=1){
      if(!room(state,kind,id,q))return false;
      const slots=state.inventory.slots;
      for(const entry of slots){
        if(q&&matches(entry,kind,id)&&!entry.locked){
          const moved=Math.min(q,Math.max(0,limit(kind,id)-entry.q));
          entry.q+=moved;q-=moved;
        }
      }
      for(let i=0;q>0&&i<slots.length;i++)if(!slots[i]){
        const moved=Math.min(q,limit(kind,id));slots[i]=stack(kind,id,moved);q-=moved;
      }
      sync(state);return true;
    }
    function roomAt(state,index,kind,id,q=1){
      const slots=state.inventory.slots;
      if(!Number.isInteger(index)||index<0||index>=slots.length)return false;
      const entry=slots[index];
      return (!entry||matches(entry,kind,id)&&!entry.locked)&&
        (entry?.q||0)+q<=limit(kind,id)&&room(state,kind,id,q);
    }
    function addAt(state,index,kind,id,q=1){
      if(!roomAt(state,index,kind,id,q))return false;
      const slots=state.inventory.slots;
      if(slots[index])slots[index].q+=q;
      else slots[index]=stack(kind,id,q);
      sync(state);return true;
    }
    function remove(state,kind,id,q=1){
      if(count(state,kind,id,true)<q)return false;
      const slots=state.inventory.slots;
      for(let i=0;q>0&&i<slots.length;i++){
        const entry=slots[i];
        if(!matches(entry,kind,id)||entry.locked)continue;
        const moved=Math.min(q,entry.q);
        entry.q-=moved;q-=moved;
        if(!entry.q)slots[i]=null;
      }
      sync(state);return true;
    }
    function move(state,from,to){
      const slots=state.inventory.slots;
      if(from===to||!slots[from]||!Number.isInteger(to)||to<0||to>=slots.length)return false;
      const source=slots[from],dest=slots[to];
      if(matches(dest,source.kind,source.id)&&dest.locked===source.locked){
        const moved=Math.min(source.q,limit(dest.kind,dest.id)-dest.q);
        if(moved<=0)return false;
        dest.q+=moved;source.q-=moved;
        if(!source.q)slots[from]=null;
      }else [slots[from],slots[to]]=[dest,source];
      sync(state);return true;
    }
    function split(state,index){
      const slots=state.inventory.slots,entry=slots[index],free=slots.indexOf(null);
      if(!entry||entry.q<2||free<0)return false;
      const q=Math.floor(entry.q/2);entry.q-=q;
      slots[free]={...entry,q};sync(state);return true;
    }
    function equip(state,index,kind){
      const entry=state.inventory.slots[index];
      if(!gear(kind)||entry?.kind!==kind||entry.locked)return false;
      const prior=state.equipment[kind];
      state.inventory.slots[index]=prior?stack(kind,prior):null;
      state.equipment[kind]=entry.id;sync(state);return true;
    }
    function unequip(state,kind,index=state.inventory.slots.indexOf(null)){
      const slots=state.inventory.slots;
      if(!gear(kind)||!state.equipment[kind]||slots[index]!==null)return false;
      slots[index]=stack(kind,state.equipment[kind]);state.equipment[kind]=null;
      sync(state);return true;
    }
    function discard(state,index){
      const entry=state.inventory.slots[index];
      if(!entry||entry.locked)return false;
      state.inventory.slots[index]=null;sync(state);return true;
    }
    function sort(state){
      const slots=state.inventory.slots;
      const ordered=slots.filter(Boolean).sort((a,b)=>
        a.kind.localeCompare(b.kind)||catalog[a.kind][a.id].name.localeCompare(catalog[b.kind][b.id].name,'ko'));
      state.inventory.slots=ordered.concat(Array(slots.length-ordered.length).fill(null));
      sync(state);
    }
    return {normalize,sync,count,room,roomAt,add,addAt,remove,move,split,equip,unequip,discard,sort};
  }
  return {createInventory};
});
