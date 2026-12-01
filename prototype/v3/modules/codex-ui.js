(() => {
  'use strict';
  const code=number=>String(number).padStart(2,'0');
  const asset=number=>`./assets/codex/specimen-${code(number)}.png`;
  function createCodexUI({container,show,getState,update,model,species,depth,weather,escape}){
    let shownPage,selected=null,active=null,anchor=null,pointer=null,frame=0;
    const tooltip=document.createElement('div');
    tooltip.id='codex-tooltip';
    tooltip.className='codex-tooltip';
    tooltip.setAttribute('role','tooltip');
    tooltip.hidden=true;
    document.body.append(tooltip);
    const panel=()=>container.querySelector('.codex-workspace');
    function details(entry){
      const s=species[entry.id],r=entry.record;
      return [
        ['포획 횟수',`${r.count}회`],
        ...(Number.isFinite(r.maxSize)?[['최대 크기',`${r.maxSize.toFixed(1)}cm`]]:[]),
        ...(Number.isFinite(r.minSize)?[['최소 크기',`${r.minSize.toFixed(1)}cm`]]:[]),
        ['희귀도',s.rarity],
        ['수심',s.depths.map(id=>depth[id].name).join(' / ')],
        ...(r.firstLocation?[['첫 발견 장소',r.firstLocation]]:[]),
        ['시간',s.time==='night'?'밤':'종일'],
        ['날씨',s.weather.map(id=>weather[id].name).join(' / ')]
      ];
    }
    const getEntries=()=>model.entries(getState().codex,shownPage);
    function art(entry){
      return `<span class="codex-art"><img src="${asset(entry.number)}" alt="" decoding="async"><span class="codex-unavailable" hidden>${entry.record?'이미지 없음':'?'}</span></span>`;
    }
    function draw(){
      clearTooltip();
      const state=getState(),entries=getEntries(),chosen=entries.find(entry=>entry.number===selected&&entry.record);
      const page=model.pages[shownPage];
      const total=model.pages.reduce((n,p)=>n+p.entries.length,0);
      show('codex',`<section class="codex-workspace">
        <header class="codex-top"><h2 class="panel-title">연못 생물 도감 · ${model.discovered(state.codex)}/${total}</h2>
          <nav aria-label="포스터 페이지">${model.pages.map((p,i)=>`<button type="button" data-codex-page="${i}" aria-pressed="${i===shownPage}">${i+1}. ${p.title}</button>`).join('')}</nav>
        </header>
        <div class="codex-scroll" tabindex="0" aria-label="포스터 영역">
          <div class="codex-paper">
            <div class="codex-heading"><span>연못 마을 자연사 기록</span><strong>${page.title}</strong><span>표본 기록 ${code(shownPage+1)}</span></div>
            <div class="codex-plate">
              ${entries.map(entry=>{
                const {number,x,y,w,h,angle,reverse,record}=entry;
                const name=record?species[entry.id].name:'???';
                return `<button type="button" class="codex-specimen ${record?'':'undiscovered'}" data-codex-number="${number}"
                  style="--x:${x/9.6}%;--y:${y/4}%;--w:${w/9.6}%;--h:${h/4}%;--tilt:${angle}deg;--facing:${reverse?-1:1}"
                  aria-label="표본 ${code(number)} · ${record?escape(name)+(record.unread?' · 새 발견':''):'미발견 ???'}"
                  ${record?`aria-pressed="${selected===number}"`:'aria-disabled="true"'}>
                  ${art(entry)}<span class="codex-caption"><span>${code(number)}</span><b>${escape(name)}</b>${record?.unread?'<em>NEW</em>':''}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
        </div>
        ${chosen?`<section class="codex-detail" aria-label="생물 상세 정보">
          <h3>${escape(species[chosen.id].name)}</h3>
          <dl>${details(chosen).map(([key,value])=>`<div><dt>${key}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
          </section>`:''}
        <p class="codex-message" role="status"></p>
      </section>`);
      for(const image of container.querySelectorAll('.codex-art img')){
        const fallback=()=>{image.hidden=true;image.nextElementSibling.hidden=false;};
        image.addEventListener('error',fallback,{once:true});
        if(image.complete&&!image.naturalWidth)fallback();
      }
    }
    function open(){
      shownPage=model.pageIndex(getState().codexPage);
      selected=null;draw();
      panel()?.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    }
    function clearTooltip(){
      active?.removeAttribute('aria-describedby');
      active=null;anchor=null;pointer=null;
      tooltip.hidden=true;
      if(frame){cancelAnimationFrame(frame);frame=0;}
    }
    function pos(){
      frame=0;
      if(!active||!active.isConnected){clearTooltip();return;}
      const a=anchor.getBoundingClientRect();
      const x=pointer?.x??a.right,y=pointer?.y??a.top;
      const gap=12,w=tooltip.offsetWidth,h=tooltip.offsetHeight;
      const left=x+gap+w>innerWidth?x-w-gap:x+gap;
      const top=y+gap+h>innerHeight?y-h-gap:y+gap;
      tooltip.style.left=`${Math.max(6,Math.min(left,innerWidth-w-6))}px`;
      tooltip.style.top=`${Math.max(6,Math.min(top,innerHeight-h-6))}px`;
    }
    function tip(tile,event){
      const entry=getEntries().find(item=>item.number===Number(tile.dataset.codexNumber));
      if(!entry?.record){clearTooltip();return;}
      if(tile!==active){
        clearTooltip();
        active=tile;anchor=tile;
        tooltip.innerHTML=`<strong>${escape(species[entry.id].name)}</strong>${details(entry).slice(0,5).map(([key,value])=>
          `<span>${key} · ${escape(value)}</span>`).join('')}`;
        tile.setAttribute('aria-describedby',tooltip.id);
        tooltip.hidden=false;
      }
      pointer=event?{x:event.clientX,y:event.clientY}:null;
      if(!frame)frame=requestAnimationFrame(pos);
    }
    container.addEventListener('pointermove',event=>{
      const tile=event.target.closest('[data-codex-number]');
      if(tile)tip(tile,event);
      else if(pointer)clearTooltip();
    });
    container.addEventListener('pointerleave',clearTooltip);
    container.addEventListener('focusin',event=>{
      const tile=event.target.closest('[data-codex-number]');
      if(tile?.matches(':focus-visible'))tip(tile,null);
      else clearTooltip();
    });
    container.addEventListener('focusout',event=>{if(event.target===active)clearTooltip();});
    container.addEventListener('scroll',clearTooltip,true);
    window.addEventListener('resize',clearTooltip);
    function repaint(target){
      const scroller=panel().querySelector('.codex-scroll');
      const left=scroller.scrollLeft,top=scroller.scrollTop,modalTop=container.parentElement.scrollTop;
      draw();
      const next=panel().querySelector('.codex-scroll');
      next.scrollTo(left,top);
      container.parentElement.scrollTop=modalTop;
      panel().querySelector(target)?.focus({preventScroll:true});
    }
    function go(page){
      if(page===shownPage||page!==model.pageIndex(page))return;
      const saved=update({page});
      shownPage=page;selected=null;draw();
      panel().querySelector(`[data-codex-page="${page}"]`)?.focus({preventScroll:true});
      if(!saved)panel().querySelector('.codex-message').textContent='페이지를 저장하지 못했습니다.';
    }
    container.addEventListener('keydown',event=>{
      if(!panel()||!['ArrowLeft','ArrowRight'].includes(event.key)||!event.target.closest('nav'))return;
      event.preventDefault();
      go(shownPage+(event.key==='ArrowRight'?1:-1));
    });
    container.addEventListener('click',event=>{
      const tab=event.target.closest('[data-codex-page]');
      if(tab){go(Number(tab.dataset.codexPage));return;}
      const tile=event.target.closest('[data-codex-number]');
      if(!tile)return;
      const entry=getEntries().find(item=>item.number===Number(tile.dataset.codexNumber));
      if(!entry?.record)return;
      const saved=!entry.record.unread||update({seen:entry.id});
      selected=entry.number;
      repaint(`[data-codex-number="${selected}"]`);
      clearTooltip();
      if(!saved)panel().querySelector('.codex-message').textContent='확인 상태를 저장하지 못했습니다.';
      const detail=panel().querySelector('.codex-detail');
      detail?.scrollIntoView({block:'nearest'});
    });
    return {open,close:clearTooltip};
  }
  window.FishingAquariumCodexUI={createCodexUI};
})();
