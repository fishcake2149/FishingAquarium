(() => {
  'use strict';
  function createShopUI({container,getState,show,shop,catalog,iconPath,escape,commit,refreshBag}){
    let mode,query,category,sort,buyId,quantity,selection,message,pending;
    const labels={all:'전체',rod:'낚싯대',bait:'미끼',active:'소모품',fish:'판매 가능',locked:'잠김',other:'판매 불가'};
    const img=entry=>`<img src="${iconPath(entry)}" alt="">`;
    const button=(action,label,attributes='')=>`<button type="button" data-shop="${action}" ${attributes}>${label}</button>`;
    function reset(){
      mode='buy';query='';category='all';sort='default';buyId=null;quantity=1;
      selection=new Map();message='';pending=null;
    }
    function list(state){
      const entries=mode==='buy'?shop.merchandise:state.inventory.slots.flatMap((entry,index)=>{
        if(!entry)return [];
        return [{...entry,index,name:catalog[entry.kind][entry.id].name,
          category:entry.locked?'locked':shop.eligible(entry)?'fish':'other',
          price:entry.kind==='fish'?catalog.fish[entry.id].price:null}];
      });
      const filtered=entries.filter(item=>(category==='all'||item.category===category)&&
        item.name.toLocaleLowerCase('ko').includes(query.trim().toLocaleLowerCase('ko')));
      if(sort==='name')filtered.sort((a,b)=>a.name.localeCompare(b.name,'ko'));
      if(sort==='price')filtered.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity)||a.name.localeCompare(b.name,'ko'));
      return filtered;
    }
    function comparison(state,item){
      const worn=catalog.rod[state.equipment.rod];
      const difference=worn?Math.round((item.barMult-worn.barMult)*100):null;
      const style=difference>0?'gain':difference<0?'loss':'same';
      return `<div class="shop-compare"><strong>Catch Bar 기본 호 배율</strong>
        <span>${worn?`${escape(worn.name)} ${Math.round(worn.barMult*100)}%`:'낚싯대 미장착'}</span>
        <span class="${style}">${escape(item.name)} ${Math.round(item.barMult*100)}%
        ${difference===null?'':difference===0?' · 동일':` · ${difference>0?'+':''}${difference}%p`}</span>
        <small>${state.equipment.ownedRods[item.id]?(state.equipment.rod===item.id?'현재 장착 중':'가방에 보유 중'):'미보유'} · 실제 호 길이는 생물 난이도와 미끼에 따라 달라집니다.</small></div>`;
    }
    function products(state){
      return list(state).map(item=>{
        const quote=shop.quoteBuy(state,item.id,1);
        return `<article class="shop-product">${img(item)}<div><strong>${escape(item.name)}</strong>
          <span>${item.price}G</span><small>${escape(item.description)}</small>
          <small class="shop-availability ${quote.error?'unavailable':''}">${quote.error||'구매 가능'}</small></div>
          ${button('product','선택',`data-id="${item.id}" aria-label="${escape(item.name)} 선택" aria-pressed="${buyId===item.id}"`)}
        </article>`;
      }).join('');
    }
    function saleRows(state){
      return list(state).map(item=>{
        const enabled=shop.eligible(item), selected=selection.get(item.index);
        const status=enabled?`개당 ${item.price}G`:item.locked?'잠김 · 판매 불가':'판매 불가';
        return `<article class="shop-product">${img(item)}<div><strong>${escape(item.name)} ×${item.q}</strong><small>슬롯 ${item.index+1} · ${status}</small></div>
          ${button('selectSale',selected?'선택 해제':'선택',`data-index="${item.index}" aria-label="슬롯 ${item.index+1} ${selected?'선택 해제':'선택'}" aria-pressed="${!!selected}" ${enabled?'':'disabled'}`)}
          ${selected?`<label class="shop-line-quantity">판매 수량 <input type="number" min="1" max="${item.q}" value="${selected.q}" data-sale-quantity="${item.index}" aria-label="슬롯 ${item.index+1} 판매 수량"></label>`:''}
        </article>`;
      }).join('');
    }
    function summary(state){
      if(mode==='buy'){
        const item=shop.product(buyId);
        if(!item)return '<p>상품을 선택하면 수량과 구매 예상액을 볼 수 있습니다.</p>';
        return `${item.kind==='rod'?comparison(state,item):''}
          <label>구매 수량 <input type="number" data-buy-quantity min="1" max="${shop.stockLimit(item)}" value="${quantity}" ${item.kind==='rod'?'readonly':''}></label>
          <div data-shop-buy-quote>${buyQuote(state,item)}</div>`;
      }
      const quote=shop.quoteSale(state,[...selection.values()]);
      return `<div data-shop-sale-total>${saleTotal(quote)}</div>
        ${button('reviewSale','선택 판매',quote.error?'disabled':'')}
        ${button('reviewAll','전체 판매',state.inventory.slots.some(shop.eligible)?'':'disabled')}`;
    }
    function buyQuote(state,item){
      const quote=shop.quoteBuy(state,item.id,quantity);
      return `<p>예상 총액 <b>${Number.isSafeInteger(quantity)&&quantity>0?item.price*quantity+'G':'—'}</b>
       · 구매 후 ${quote.error?'—':state.money-quote.total+'G'}</p>
       ${quote.error?`<small class="unavailable">${quote.error}</small>`:''}
       ${button('buy','구매',quote.error?'disabled':'')}`;
    }
    const saleTotal=quote=>quote.error?`<p>${quote.error}</p>`:
      `<p>선택 ${quote.lines.length}슬롯 · <b>${quote.total}G</b></p><ul>${quote.lines.map(line=>
        `<li>${escape(line.name)} ×${line.q} · ${line.total}G</li>`).join('')}</ul>`;
    function renderPanel(){
      const state=getState();
      container.querySelector('[data-shop-list]').innerHTML=(mode==='buy'?products(state):saleRows(state))||'<p>표시할 항목이 없습니다.</p>';
      container.querySelector('[data-shop-summary]').innerHTML=summary(state);
    }
    function present(kind,bag){
      const state=getState();
      // A slot move can invalidate a selection, even between stacks of the same fish.
      for(const [index,line] of selection){
        if(shop.quoteSale(state,[line]).error)selection.delete(index);
      }
      const categories=mode==='buy'?['all','rod','bait','active']:['all','fish','locked','other'];
      show(kind,`<section class="shop-workspace">
        <header><h2 class="panel-title">마르코의 연못 상점</h2><strong class="shop-gold">보유 골드 ${state.money}G</strong></header>
        <div class="shop-workspace-grid"><section aria-label="상점 거래">
          <div class="shop-tabs">${button('tab','물품 구매',`data-mode="buy" aria-pressed="${mode==='buy'}"`)}
          ${button('tab','생물 판매',`data-mode="sell" aria-pressed="${mode==='sell'}"`)}</div>
          <div class="shop-filters">
            <label>이름 검색 <input type="search" data-shop-search value="${escape(query)}"></label>
            <label>분류 <select data-shop-category>${categories.map(key=>`<option value="${key}" ${category===key?'selected':''}>${labels[key]}</option>`).join('')}</select></label>
            <label>정렬 <select data-shop-sort>${[['default','기본'],['price','가격순'],['name','이름순']].map(([key,name])=>`<option value="${key}" ${sort===key?'selected':''}>${name}</option>`).join('')}</select></label>
          </div>
          <div class="shop-products" data-shop-list></div>
          <div class="shop-summary" data-shop-summary></div>
          <p class="shop-message" role="status">${escape(message)}</p>
        </section><div class="shop-bag">${bag}</div></div>
        <dialog class="shop-confirm" aria-labelledby="shop-confirm-title"></dialog>
      </section>`);
      renderPanel();
    }
    function review(requests){
      const quote=shop.quoteSale(getState(),requests);
      if(quote.error){message=quote.error;refreshBag();return;}
      pending={kind:'sell',requests};
      const dialog=container.querySelector('.shop-confirm');
      dialog.innerHTML=`<h3 id="shop-confirm-title">판매 확인</h3><ul>${quote.lines.map(line=>
        `<li>슬롯 ${line.index+1} · ${escape(line.name)} ×${line.q} · 개당 ${line.price}G · ${line.total}G</li>`).join('')}</ul>
        <p>총 판매 금액 <strong>${quote.total}G</strong></p>
        ${button('cancel','취소','autofocus')} ${button('confirm','판매 확정')}`;
      dialog.showModal();
    }
    function cancel(){
      const dialog=container.querySelector('.shop-confirm[open]');
      if(!dialog)return false;
      pending=null;dialog.close();
      return true;
    }
    function settle(order){
      const result=commit(order);
      selection.clear();
      if(order.kind==='buy'&&!result.error){buyId=null;quantity=1;}
      message=result.error||(order.kind==='buy'?`구매 완료 · −${result.total}G`:`판매 완료 · +${result.total}G`);
      refreshBag();
      container.querySelector('.shop-message')?.scrollIntoView({block:'nearest'});
    }
    function restoreFocus(selector){
      container.querySelector(selector)?.focus({preventScroll:true});
    }
    container.addEventListener('click',event=>{
      const target=event.target.closest('[data-shop]');
      if(!target||target.disabled||!container.contains(target))return;
      const action=target.dataset.shop;
      const state=getState();
      if(action==='tab'){
        mode=target.dataset.mode;category='all';selection.clear();message='';
        refreshBag();restoreFocus(`[data-mode="${mode}"]`);
      }else if(action==='product'){
        buyId=target.dataset.id;quantity=1;
        renderPanel();restoreFocus(`[data-shop="product"][data-id="${buyId}"]`);
      }else if(action==='buy'){
        const id=buyId;
        settle({kind:'buy',id,q:quantity});
        restoreFocus(`[data-shop="product"][data-id="${id}"]`);
      }else if(action==='selectSale'){
        const index=Number(target.dataset.index);
        if(selection.has(index))selection.delete(index);
        else{
          const plan=shop.planSale(state,index,1);
          if(plan)selection.set(index,plan);
        }
        renderPanel();restoreFocus(`[data-index="${index}"]`);
      }else if(action==='reviewAll'){
        review(state.inventory.slots.map((_,index)=>shop.planSale(state,index)).filter(Boolean));
      }else if(action==='reviewSale'){
        review([...selection.values()]);
      }else if(action==='cancel'){
        cancel();
      }else if(action==='confirm'&&pending){
        const order=pending;
        cancel();
        settle(order);
        restoreFocus('[data-mode="sell"]');
      }
    });
    container.addEventListener('input',event=>{
      const {target}=event;
      const state=getState();
      if(target.matches('[data-shop-search]')){query=target.value;renderPanel();}
      else if(target.matches('[data-buy-quantity]')){
        quantity=target.valueAsNumber;
        container.querySelector('[data-shop-buy-quote]').innerHTML=buyQuote(state,shop.product(buyId));
      }else if(target.matches('[data-sale-quantity]')){
        const line=selection.get(Number(target.dataset.saleQuantity));
        if(!line)return;
        line.q=target.valueAsNumber;
        const quote=shop.quoteSale(state,[...selection.values()]);
        container.querySelector('[data-shop-sale-total]').innerHTML=saleTotal(quote);
        container.querySelector('[data-shop="reviewSale"]').disabled=!!quote.error;
      }
    });
    container.addEventListener('change',({target})=>{
      if(target.matches('[data-shop-category]')){category=target.value;renderPanel();}
      if(target.matches('[data-shop-sort]')){sort=target.value;renderPanel();}
    });
    reset();
    function pickFromBag(index){
      const plan=shop.planSale(getState(),index,1);
      if(!plan)return;
      if(mode!=='sell'){mode='sell';query='';category='all';}
      selection.set(index,plan);
      message='';
    }
    return {reset,present,cancel,pickFromBag,invalidateSelection:()=>selection.clear()};
  }
  window.FishingAquariumShopUI={createShopUI};
})();
