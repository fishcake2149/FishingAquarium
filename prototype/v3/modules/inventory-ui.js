(() => {
  'use strict';

  function createInventoryUI({container,getState,show,change,resolve,catalog,iconPath,escape,showShop,offerSale,isSellable,showTank,tankDrag}){
    let selected=null,dragFrom=null,moveFrom=null,view='inventory',message='';
    const entryAt=(state,pos)=>Number.isInteger(pos)?state.inventory.slots[pos]:
      state.equipment[pos]?{kind:pos,id:state.equipment[pos],q:1}:null;
    const key=pos=>pos==='rod'||pos==='bobber'?pos:Number(pos);
    function info(entry){
      if(!entry)return '빈 슬롯';
      const value=catalog[entry.kind][entry.id];
      const extra=entry.kind==='fish'?`${value.rarity} · ${value.price}G · 수심 ${value.depths.map(d=>({near:'얕음',mid:'중간',far:'깊음'}[d])).join(' / ')}`:value.description;
      return `${value.name} ×${entry.q} · ${extra}${entry.locked?' · 잠김':''}`;
    }
    function picture(entry){
      return `<img src="${iconPath(entry)}" alt="" draggable="false">`;
    }
    function cell(entry,pos,pending=false){
      const label=Number.isInteger(pos)?`슬롯 ${pos+1}`:pos==='rod'?'낚싯대 슬롯':'찌 슬롯';
      const description=entry?info(entry):label+' · 비어 있음';
      return `<button type="button" class="bag-cell" data-position="${pos}" title="${escape(description)}" aria-label="${escape(label+' · '+description)}"
        aria-pressed="${selected===pos}" draggable="${!!entry&&!pending}" ${entry?.locked?'data-locked="true"':''}>
        <span class="bag-cell-label">${label}</span>
        ${entry?picture(entry)+'<span class="bag-name">'+escape(catalog[entry.kind][entry.id].name)+'</span><span class="bag-count">×'+entry.q+'</span>':'<span class="bag-empty">비어 있음</span>'}
        ${entry&&getState().shopNew?.includes(entry.id)?'<span class="bag-new">NEW</span>':''}
        ${entry?.locked?'<span class="bag-lock" aria-hidden="true">🔒</span>':''}
      </button>`;
    }

    function paint(focus){
      const state=getState(),slots=state.inventory.slots,pending=state.pendingCatch;
      const entry=entryAt(state,selected);
      const bait=state.equipment.bait;
      const title=view==='equipment'?'낚시 장비':`가방 · ${slots.filter(Boolean).length}/${slots.length}칸`;
      const present=pending?show:view==='shop'?showShop:view==='tank'?showTank:show;
      present(pending?'pendingCatch':view,`
        <section class="inventory-workspace">
          <h2 class="panel-title">${pending?'포획 보류 · 가방이 가득 찼습니다':title}</h2>
          ${pending?`<p class="held-catch">${picture({kind:'fish',id:pending.id})}
            <strong>${escape(catalog.fish[pending.id].name)} · ${pending.size.toFixed(1)}cm</strong>
            <span>한 스택을 비워 보관하거나 잡은 생물을 놓아주세요.</span></p>`:''}
          <div class="inventory-layout">
            <section aria-label="인벤토리 슬롯">
              <div class="slot-grid">${slots.map((slot,i)=>cell(slot,i,!!pending)).join('')}</div>
            </section>
            <section class="gear-column" aria-label="낚시 장비 슬롯">
              <h3>낚시 장비</h3>
              ${cell(entryAt(state,'rod'),'rod',!!pending)}
              ${cell(entryAt(state,'bobber'),'bobber',!!pending)}
              ${pending?'':`<button type="button" data-bag-action="unequip" ${selected==='rod'||selected==='bobber'?'':'disabled'}>장착 해제</button>
              <button type="button" data-bag-action="bait">미끼 · ${bait?escape(catalog.item[bait].name):'장착 안 함'}</button>`}
            </section>
          </div>
          <p class="bag-detail" data-bag-detail>${escape(info(entry))}</p>
          <div class="bag-tools">
            ${pending?`<button type="button" data-bag-action="discard" ${Number.isInteger(selected)&&entry&&!entry.locked?'':'disabled'}>선택 스택 버리고 보관</button>
              <button type="button" data-bag-action="release">방금 잡은 생물 놓아주기</button>`:
              `<button type="button" data-bag-action="move" ${entry?'':'disabled'}>${moveFrom===null?'선택 슬롯 옮기기':'옮기기 취소'}</button>
              <button type="button" data-bag-action="split" ${Number.isInteger(selected)&&entry?.q>=2?'':'disabled'}>스택 반으로 나누기</button>
              <button type="button" data-bag-action="lock" ${Number.isInteger(selected)&&entry?'':'disabled'}>${entry?.locked?'잠금 해제':'잠그기'}</button>
              ${view==='shop'?`<button type="button" data-bag-action="offerSale" ${Number.isInteger(selected)&&isSellable(entry)?'':'disabled'}>이 슬롯 판매 선택</button>`:'<button type="button" data-bag-action="sort">종류·이름 정렬</button>'}
              ${entry&&state.shopNew?.includes(entry.id)?'<button type="button" data-bag-action="seen">NEW 확인</button>':''}`}
          </div>
          <p class="bag-message" role="status">${escape(message|| (pending?'잠긴 아이템과 장착 장비는 버릴 수 없습니다.':'드래그하거나, 슬롯을 선택한 뒤 ‘선택 슬롯 옮기기’를 누르세요.'))}</p>
        </section>`,selected);
      if(focus!==undefined)container.querySelector(`[data-position="${focus}"]`)?.focus({preventScroll:true});
    }
    function open(kind){
      selected=null;dragFrom=null;moveFrom=null;message='';view=kind;paint();
      container.querySelector('[data-position]')?.focus({preventScroll:true});
    }
    function transfer(from,to){
      moveFrom=null;
      if(from===to){paint(to);return;}
      message=change('transfer',from,to);
      selected=to;paint(to);
    }
    container.addEventListener('click',e=>{
      const slot=e.target.closest('[data-position]');
      const action=e.target.closest('[data-bag-action]')?.dataset.bagAction;
      if(!slot&&!action)return;
      const state=getState();
      if(slot){
        const to=key(slot.dataset.position);
        if(!state.pendingCatch&&moveFrom!==null){
          transfer(moveFrom,to);return;
        }
        selected=to;message='';paint(to);return;
      }
      if(state.pendingCatch){
        if(!['discard','release'].includes(action))return;
        const problem=resolve(action,selected);
        if(problem){message=problem;paint(selected??undefined);}
        return;
      }
      if(action==='move'){
        moveFrom=moveFrom===null?selected:null;
        message=moveFrom===null?'':'옮길 대상 슬롯을 선택하세요.';
        paint(selected??undefined);return;
      }
      moveFrom=null;
      if(action==='offerSale'){
        offerSale(selected);paint(selected??undefined);return;
      }
      message=change(action,selected);
      paint(selected??undefined);
    });
    function describe(e){
      const target=e.target.closest('[data-position]');
      const detail=container.querySelector('[data-bag-detail]');
      if(target&&detail)detail.textContent=info(entryAt(getState(),key(target.dataset.position)));
    }
    container.addEventListener('pointerover',describe);
    container.addEventListener('focusin',describe);
    container.addEventListener('dragstart',e=>{
      const tile=e.target.closest('[data-position][draggable="true"]');
      if(getState().pendingCatch)return;
      if(!tile){if(view==='tank')tankDrag().start(e);return;}
      dragFrom=key(tile.dataset.position);
      e.dataTransfer.setData('text/plain',String(dragFrom));
      e.dataTransfer.effectAllowed='move';
      tile.classList.add('drag-source');
      if(Number.isInteger(dragFrom)){
        const entry=entryAt(getState(),dragFrom);
        if(!entry.locked)container.querySelector(`[data-position="${entry.kind}"]`)?.classList.add('fit-target');
      }
    });
    container.addEventListener('dragover',e=>{
      const slot=e.target.closest('[data-position]');
      if(getState().pendingCatch)return;
      if(view==='tank'&&tankDrag().over(e,dragFrom,slot?key(slot.dataset.position):null))return;
      if(!slot||dragFrom===null)return;
      e.preventDefault();
      e.dataTransfer.dropEffect='move';
      for(const tile of container.querySelectorAll('.drop-target'))tile.classList.remove('drop-target','drop-invalid');
      const from=entryAt(getState(),dragFrom);
      const to=key(slot.dataset.position);
      const fits=Number.isInteger(to)?Number.isInteger(dragFrom)||!entryAt(getState(),to):
        from?.kind===to&&!from.locked;
      slot.classList.toggle('drop-invalid',!fits);
      slot.classList.add('drop-target');
    });
    container.addEventListener('drop',e=>{
      const tile=e.target.closest('[data-position]');
      if(getState().pendingCatch)return;
      if(view==='tank'&&tankDrag().drop(e,dragFrom,tile?key(tile.dataset.position):null)){dragFrom=null;moveFrom=null;return;}
      if(!tile||dragFrom===null)return;
      e.preventDefault();
      const from=dragFrom;dragFrom=null;
      transfer(from,key(tile.dataset.position));
    });
    function cancelDrag(){
      if(view==='tank')tankDrag().cancel();
      dragFrom=null;
      for(const tile of container.querySelectorAll('.drag-source,.drop-target,.fit-target,.drop-invalid'))tile.classList.remove('drag-source','drop-target','fit-target','drop-invalid');
    }
    container.addEventListener('dragend',cancelDrag);
    return {open,refresh:paint,cancelDrag,clearSelection:()=>{selected=null;moveFrom=null;}};
  }

  window.FishingAquariumInventoryUI={createInventoryUI};
})();
