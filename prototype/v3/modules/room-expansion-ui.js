(() => {
  'use strict';
  function createRoomUI({container,show,getState,geometry,rooms,commit,blocked,escape}){
    let center,selected,memo,message;
    const button=(action,text,extra='')=>`<button type="button" data-room-action="${action}" ${extra}>${text}</button>`;
    function open(){
      const {player}=getState();
      center=geometry.locate(player.x,player.y);
      selected=null;memo=null;message='';
      draw('[data-room-action="pan-up"]');
    }
    function draw(focus){
      const state=getState(),list=state.aquarium.rooms,owned=geometry.view(list);
      const cells=[];
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
        const x=center.x+dx,y=center.y+dy,key=rooms.key(x,y);
        const found=owned.owns(x,y),available=rooms.adjacent(x,y).some(room=>owned.owns(room.x,room.y));
        const joins=found?rooms.directions.filter(d=>owned.owns(x+d.dx,y+d.dy)).map(d=>
          `<i class="room-link" data-dx="${d.dx}" data-dy="${d.dy}" aria-hidden="true"></i>`).join(''):'';
        const pressed=selected&&selected.x===x&&selected.y===y;
        cells.push(found||available?button(found?'center':'choose',
          found?(x===0&&y===0?'기존 방':'보유')+joins:'＋',`data-room-key="${key}" class="room-cell ${found?'owned':'available'}"
          aria-label="${x}, ${y} ${found?'보유한 방':'구매 위치'}" ${found?'':`aria-pressed="${!!pressed}"`}`):
          '<span class="room-cell vacant" aria-hidden="true"></span>');
      }
      const check=selected?geometry.quote(state,selected,blocked):'';
      show('rooms',`<section class="room-workspace">
        <header><h2 class="panel-title">아쿠아리움 확장</h2><strong>보유 골드 ${state.money}G</strong></header>
        <div class="room-layout">
          <section aria-label="방 평면도" class="room-planner">
            <strong>보유 ${list.length}개 · 중심 (${center.x}, ${center.y})</strong>
            <div class="room-plan">${cells.join('')}</div>
            <div class="room-pan" aria-label="평면도 이동">
              ${button('pan-up','위')}${button('pan-left','왼쪽')}${button('pan-down','아래')}${button('pan-right','오른쪽')}${button('origin','기존 방')}
            </div>
          </section>
          <section aria-label="방 구매" class="room-order">
            <p>보유한 방 옆의 ＋ 위치를 선택하세요. 맞닿은 방은 통로로 연결됩니다.</p>
            ${selected?`<strong>새 방 (${selected.x}, ${selected.y})</strong>
              <dl><div><dt>구매 가격</dt><dd>${rooms.PRICE}G</dd></div>
              <div><dt>구매 후 잔액</dt><dd>${check?'—':state.money-rooms.PRICE+'G'}</dd></div></dl>
              ${check?`<p class="room-error">${escape(check)}</p>`:memo?
                `<p>이 위치의 방을 구매할까요?</p>${button('confirm','구매 확정')} ${button('cancel','취소')}`:
                button('review','구매 확인')}`:''}
            <p class="room-message" role="status">${escape(message)}</p>
          </section>
        </div>
      </section>`);
      if(focus)container.querySelector(focus)?.focus({preventScroll:true});
    }
    const pan={up:[0,-1],left:[-1,0],down:[0,1],right:[1,0]};
    container.addEventListener('click',event=>{
      const btn=event.target.closest('[data-room-action]');
      if(!btn||!container.contains(btn))return;
      const action=btn.dataset.roomAction;
      if(action==='confirm'){
        if(!memo)return;
        const order=memo;
        memo=null;
        const result=commit(order);
        message=result.error||`방 (${order.x}, ${order.y})을 구매했습니다.`;
        if(!result.error){center=order;selected=null;}
        draw('[data-room-action="pan-up"]');
        return;
      }
      if(action==='review'){
        memo=selected;
        draw('[data-room-action="cancel"]');
        return;
      }
      memo=null;message='';
      if(action==='choose'||action==='center'){
        const [x,y]=btn.dataset.roomKey.split(',').map(Number);
        if(action==='choose')selected={x,y};
        else {center={x,y};selected=null;}
        draw(`[data-room-key="${btn.dataset.roomKey}"]`);
      }else{
        if(action==='origin'){center={x:0,y:0};selected=null;}
        else if(action.startsWith('pan-')){
          const [dx,dy]=pan[action.slice(4)];
          center={x:center.x+dx,y:center.y+dy};
          selected=null;
        }
        draw(`[data-room-action="${action==='cancel'?'review':action}"]`);
      }
    });
    return {open};
  }
  window.FishingAquariumRoomUI={createRoomUI};
})();
