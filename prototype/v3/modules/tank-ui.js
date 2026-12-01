(() => {
  'use strict';
  function createTankUI({container,getState,show,transfer,commit,species,iconPath,escape,refreshBag,clearSelection,total}){
    let tankId,selectedFish,bagSlot,quantity,message,dragFish;
    function open(id){
      tankId=id;selectedFish=null;bagSlot=null;quantity=1;message='';dragFish=null;
    }
    const order=(direction,slot,id,q=quantity)=>({tankId,direction,slot,id,quantity:q});
    function label(id){return `${species[id].name} · ${species[id].rarity}`;}
    function actions(){
      const state=getState();
      const put=order('display',bagSlot),take=order('recover',undefined,selectedFish);
      const addError=transfer.quote(state,put),removeError=transfer.quote(state,take);
      const entry=state.inventory.slots[bagSlot];
      return `<div class="tank-transfer-actions">
        <button type="button" data-tank-action="display" ${addError?'disabled':''}>선택 슬롯에서 전시</button>
        <small>${entry?.kind==='fish'?escape(label(entry.id))+' ×'+entry.q:'가방 슬롯을 선택하세요.'}
        ${entry&&addError?' · '+escape(addError):''}</small>
        <button type="button" data-tank-action="recover" ${removeError?'disabled':''}>가방으로 회수</button>
        <small>${selectedFish?escape(label(selectedFish)):'수조 생물을 선택하세요.'}
        ${selectedFish&&removeError?' · '+escape(removeError):''}</small></div>`;
    }
    function present(kind,bag,selected){
      const state=getState(),target=transfer.tank(state,tankId);
      if(!target)return;
      const count=total(target.fish);
      if(!target.fish[selectedFish])selectedFish=null;
      bagSlot=Number.isInteger(selected)?selected:null;
      const fish=Object.entries(target.fish).filter(([,q])=>q>0).map(([id,q])=>`
        <button type="button" draggable="true" class="tank-fish" data-tank-fish="${id}" aria-pressed="${selectedFish===id}"
          title="${escape(label(id))} ×${q}" aria-label="${escape(label(id))} ×${q}">
          <img draggable="false" src="${iconPath({kind:'fish',id})}" alt=""><strong>${escape(species[id].name)}</strong><span>×${q}</span>
        </button>`).join('');
      show(kind,`<section class="tank-workspace">
        <div class="tank-workspace-grid">
          <section aria-label="전시 수조" class="tank-panel">
            <h2 class="panel-title">${escape(target.name)}</h2>
            <div class="tank-capacity ${count>=target.capacity?'tank-full':''}">전시 ${count} / ${target.capacity}마리${count>=target.capacity?' · 만석':''}</div>
            <div class="tank-water" data-tank-drop title="가방의 생물을 이곳에 놓아 전시하세요.">
              ${fish||'<small>전시 중인 생물이 없습니다.</small>'}
            </div>
            <p class="tank-guide">생물을 가방과 수조 사이로 드래그하세요.</p>
            <label class="tank-quantity">이동 수량 <input type="number" data-tank-quantity min="1" step="1" value="${Number.isNaN(quantity)?'':quantity}"></label>
            <div data-tank-controls>${actions()}</div>
            <p class="tank-message" role="status">${escape(message)}</p>
          </section>
          <div class="tank-bag">${bag}</div>
        </div>
      </section>`);
    }
    function apply(request,focus){
      const result=commit(request);
      if(result.state){
        quantity=1;selectedFish=null;clearSelection();
        message=`${species[result.id].name} ${request.quantity}마리 ${request.direction==='display'?'전시':'회수'}했습니다.`;
      }else message=result.error;
      refreshBag(focus);
    }
    container.addEventListener('input',({target})=>{
      if(!target.matches('[data-tank-quantity]'))return;
      quantity=target.valueAsNumber;
      container.querySelector('[data-tank-controls]').innerHTML=actions();
    });
    container.addEventListener('click',event=>{
      const node=event.target.closest('[data-tank-fish],[data-tank-action]');
      if(!node||node.disabled||!container.contains(node))return;
      const {tankFish,tankAction}=node.dataset;
      if(tankFish){
        selectedFish=tankFish;
        refreshBag();
        container.querySelector(`[data-tank-fish="${tankFish}"]`)?.focus();
      }else if(tankAction==='display'){
        apply(order('display',bagSlot),bagSlot);
      }else if(tankAction==='recover'){
        const id=selectedFish;
        apply(order('recover',undefined,id));
        (container.querySelector(`[data-tank-fish="${id}"]`)||container.querySelector('[data-tank-quantity]'))?.focus();
      }
    });
    function start(event){
      const source=event.target.closest('[data-tank-fish]');
      if(!source)return;
      dragFish=source.dataset.tankFish;
      event.dataTransfer.setData('text/plain',dragFish);
      event.dataTransfer.effectAllowed='move';
      source.classList.add('drag-source');
    }
    function dropOrder(event,bagFrom,bagTo){
      if(bagFrom!==null&&event.target.closest('[data-tank-drop]'))return order('display',bagFrom);
      if(dragFish&&bagTo!==null)return order('recover',bagTo,dragFish);
      return null;
    }
    function over(event,bagFrom,bagTo){
      const request=dropOrder(event,bagFrom,bagTo);
      if(!request)return false;
      event.preventDefault();
      event.dataTransfer.dropEffect='move';
      for(const tile of container.querySelectorAll('.tank-drop-preview'))tile.classList.remove('tank-drop-preview','drop-invalid');
      const target=event.target.closest('[data-tank-drop],[data-position]');
      target.classList.add('tank-drop-preview');
      target.classList.toggle('drop-invalid',!!transfer.quote(getState(),request));
      return true;
    }
    function drop(event,bagFrom,bagTo){
      const request=dropOrder(event,bagFrom,bagTo);
      if(!request)return false;
      event.preventDefault();
      dragFish=null;
      apply(request,request.direction==='recover'?bagTo:bagFrom);
      return true;
    }
    function cancel(){
      dragFish=null;
      for(const tile of container.querySelectorAll('.tank-drop-preview,.tank-fish.drag-source')){
        tile.classList.remove('tank-drop-preview','drop-invalid','drag-source');
      }
    }
    return {open,present,start,over,drop,cancel};
  }
  window.FishingAquariumTankUI={createTankUI};
})();
