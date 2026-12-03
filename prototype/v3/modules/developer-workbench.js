(function (root) {
  'use strict';
  const menu = {
    world: ['▦', '월드 편집', ['타일', '건물', '오브젝트', '충돌']],
    environment: ['☀', '환경 설정', ['날씨', '시간', '날짜', '조명']],
    player: ['♙', '플레이어', ['기본 정보', '골드', '순간이동', '인벤토리']],
    npc: ['◎', 'NPC 관리', ['NPC 목록', '이동 상태', '경로 탐색', '충돌 디버그']],
    aquarium: ['◈', '아쿠아리움', ['수조', '운영', '관광객', '방 확장', '테스트 아이템']],
    performance: ['▥', '성능 분석', ['실시간 지표']],
    data: ['▤', '데이터 관리', ['저장과 복원', '초기화']]
  };
  const prefsKey = 'fishingAquarium_dev82_panel';
  const button = (name, action, title = name) =>
    `<button type="button" data-dev="${action}" title="${title}">${name}</button>`;
  const number = (label, id, min, max, value) =>
    `<label>${label}<input id="${id}" type="number" min="${min}" max="${max}" value="${value}" step="1" required></label>`;
  function mount(panel, api) {
    const content = panel.querySelector('#devContent');
    const mapName = panel.querySelector('#devMapName');
    const status = panel.querySelector('[role="status"]');
    const weatherSection = panel.querySelector('#devWeatherSection');
    const tabs = panel.querySelector('#devTabs'), subtabs = panel.querySelector('#devSubtabs');
    const weather = root.FishingAquariumDeveloperWorld.mount(panel);
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(prefsKey)) || {}; } catch {}
    let tab = Object.hasOwn(menu, saved.tab) ? saved.tab : 'environment';
    const sections = saved.sections && typeof saved.sections === 'object' ? saved.sections : {};
    let editor;
    const say = message => { status.textContent = message; };
    const subsection = () => menu[tab][2][sections[tab]] || menu[tab][2][0];
    const savePrefs = () => {
      try { localStorage.setItem(prefsKey, JSON.stringify({ tab, sections })); } catch {}
    };

    function options(rows) {
      return rows.map(([id, label]) => `<option value="${api.escape(id)}">${api.escape(label)}</option>`).join('');
    }
    function readout() {
      return '<pre id="devReadout" class="workbench-readout"></pre>';
    }
    function show() {
      const sub = subsection();
      tabs.innerHTML = Object.entries(menu).map(([id, [icon, label]]) =>
        `<button type="button" role="tab" aria-controls="devWorkbenchContent" data-tab="${id}" aria-selected="${id===tab}" tabindex="${id===tab?0:-1}"><span aria-hidden="true">${icon}</span> ${label}</button>`).join('');
      subtabs.innerHTML = menu[tab][2].map((label, i) =>
        `<button type="button" role="tab" aria-controls="${tab==='environment'&&label==='날씨'?'devWeatherSection':'devContent'}" data-sub="${i}" aria-selected="${label===sub}" tabindex="${label===sub?0:-1}">${label}</button>`).join('');
      content.setAttribute('aria-label', sub);
      weatherSection.hidden = tab !== 'environment' || !['날씨', '조명'].includes(sub);
      content.hidden = !weatherSection.hidden && sub==='날씨';
      content.innerHTML = markup(tab, sub);
      if(tab==='npc') content.querySelector('#devNpc').value=api.selectedNpc();
      if(tab==='world'&&editor){
        editor.dataset.tool=String(menu.world[2].indexOf(sub));
        editor.contentWindow?.postMessage({type:'fishing-dev-tool', tool:editor.dataset.tool},location.origin);
      }
      savePrefs();
      refresh();
      clampPanel();
    }
    function markup(tab, sub) {
      switch(tab){
        case 'world':
          return `<p>기존 맵 에디터를 열어 ${sub} 도구를 사용합니다. 저장한 초안은 개발 플레이에 적용할 수 있습니다.</p>
            ${button('맵 에디터 열기','editor','같은 페이지의 작업 창에서 기존 편집기를 엽니다')}
            ${button('기본 맵으로 돌아가기','baseWorld')}`;
        case 'environment': {
          if(sub==='날짜')return `${readout()}${number('날짜','devDay',1,100000,api.day())}${button('날짜 적용','day','미리보기 날짜만 변경하며 수익을 지급하지 않습니다')}`;
          if(sub==='시간')return `${readout()}<label>시간 <input id="devTime" type="time" value="${api.time()}"></label>
            <div class="workbench-actions">${button('시간 적용','time')}${button('1시간 진행','advance:60')}${button('6시간 진행','advance:360')}${button('하루 진행','advance:1440')}${button('정지 / 재개','clock')}</div>`;
          if(sub==='날씨')return '';
          return `<p>날씨별 밝기와 색감을 조절합니다. 낮과 밤을 비교할 수 있습니다.</p>${button('낮 12:00','light:720')}${button('밤 21:00','light:1260')}`;
        }
        case 'player':
          if(sub==='골드')return `${readout()}${number('골드','devGold',0,999999999,api.money())}
            <div class="workbench-actions">${button('금액 적용','gold')}${button('100G 추가','addGold:100')}${button('1,000G 추가','addGold:1000')}${button('골드 초기화','zero')}</div>`;
          if(sub==='순간이동')return `${readout()}<label>이동 위치 <select id="devDestination">${options(api.destinations())}</select></label>${button('이동하기','teleport','대상 근처의 통행 가능한 지점을 찾습니다')}`;
          if(sub==='인벤토리')return `${readout()}<label>지급할 아이템 <select id="devItem">${options(api.items())}</select></label>
            ${number('수량','devQuantity',1,99,1)}${button('테스트 지급','item')}`;
          return readout();
        case 'npc':
          return `<label>대상 주민 <select id="devNpc">${options(api.npcs())}</select></label>${readout()}
            ${sub==='NPC 목록'?button('카메라 이동','focusNpc'):''}
            ${sub==='이동 상태'?button('이동 정지 / 재개','npcPause'):''}
            ${sub==='경로 탐색'?button('경로 표시 / 숨기기','route')+button('경로 재계산','repath'):''}
            ${sub==='충돌 디버그'?button('충돌 표시 / 숨기기','collision'):''}`;
        case 'aquarium':
          if(sub==='테스트 아이템')return `<label>기존 설치물 <select id="devBuild">${options(api.buildItems())}</select></label>
            ${number('수량','devQuantity',1,99,1)}${button('테스트 지급','build')}${readout()}`;
          if(sub==='관광객')return `${readout()}${button('관광객 생성','visitorSpawn')}${button('경로 표시 / 숨기기','visitorRoute')}${button('최근 관광객 따라보기','visitorFocus')}`;
          if(sub==='운영')return `${readout()}${button('04:00 정산 실행','settlement','다음 미정산 04:00으로 진행합니다')}`;
          if(sub==='방 확장')return `${readout()}<label>보유한 방 <select id="devRoom">${options(api.rooms())}</select></label>
            ${button('방으로 이동','room')}${button('기존 확장 화면 열기','roomPlan')}`;
          return `${readout()}${button('기존 수조 관리 열기','aquarium')}`;
        case 'performance':return `${readout()}${button('측정 초기화','metricsReset')}${button('JSON 내보내기','metricsExport')}`;
        case 'data':return sub==='초기화'
          ? '<div class="workbench-danger"><p>개발 진행, 저장본, 월드 초안과 패널 설정을 초기화합니다.</p>'+button('개발 데이터 전체 초기화','reset')+'</div>'
          : `<p>개발 콘텐츠는 독립된 저장 공간을 사용합니다. 일반 플레이를 가져올 때는 복사본을 만듭니다.</p>
             <div class="workbench-actions">${button('개발 상태 저장','save')}${button('저장본 불러오기','restore')}${button('일반 저장 복사','copy')}</div>`;
      }
      return '';
    }

    function refresh() {
      if(!panel.open)return;
      mapName.textContent=api.mapName()+' · 개발용';
      const el=content.querySelector('#devReadout');
      if(el)el.textContent=api.read(tab,subsection());
    }
    let editingEditor=false;
    function openEditor() {
      if(!editor){
        const tray=document.createElement('section');
        tray.className='workbench-editor';
        tray.hidden=true;
        tray.innerHTML='<header><strong>월드 편집</strong><button type="button">편집기 접기</button></header>';
        const close=tray.querySelector('button');
        editor=document.createElement('iframe');
        editor.title='통합 맵 에디터';
        tray.append(editor);
        panel.parentElement.append(tray);
        close.onclick=()=>{tray.hidden=true;editingEditor=false;panel.querySelector('summary').focus();};
        editor.addEventListener('load',()=>editor.contentWindow?.postMessage({type:'fishing-dev-tool',tool:editor.dataset.tool},location.origin));
        root.addEventListener('message',event=>{
          if(event.source!==editor.contentWindow||event.origin!==location.origin)return;
          if(event.data?.type==='fishing-dev-play')api.playWorld(event.data.scene,event.data.slot);
          if(event.data?.type==='fishing-dev-close')close.click();
        });
        editor.src=api.editorURL();
      }
      editor.dataset.tool=String(menu.world[2].indexOf(subsection()));
      editor.contentWindow?.postMessage({type:'fishing-dev-tool',tool:editor.dataset.tool},location.origin);
      editor.parentElement.hidden=false;
      editingEditor=true;api.stopMovement();
    }

    const inputValue=id=>panel.querySelector('#'+id)?.value;
    function inputNumber(id) {
      const field=panel.querySelector('#'+id);
      if(!field?.value||!field.reportValidity())throw new Error('표시된 범위의 숫자를 입력하세요.');
      return Number(field.value);
    }
    function action(command){
      const [name, amount]=command.split(':');
      if(['reset','copy','restore','zero','baseWorld'].includes(name)){
        const question={reset:'개발 저장과 초안을 초기화할까요?',copy:'일반 저장을 복사해 현재 개발 진행을 덮어쓸까요?',
          restore:'저장본으로 현재 개발 진행을 바꿀까요?',zero:'개발 골드를 0G로 바꿀까요?',baseWorld:'개발용 기본 맵으로 돌아갈까요? 저장한 초안은 보관됩니다.'}[name];
        if(!confirm(question))return;
      }
      if(name==='save'&&api.hasCheckpoint()&&!confirm('이전 개발 저장본을 덮어쓸까요?'))return;
      if(name==='editor'){openEditor();return;}
      const args={day:'devDay',gold:'devGold',item:'devQuantity',build:'devQuantity'};
      try {
        const message=api.action(name,{amount:Number(amount),number:args[name]?inputNumber(args[name]):undefined,
          time:inputValue('devTime'),item:inputValue('devItem'),build:inputValue('devBuild'),
          destination:inputValue('devDestination'),room:inputValue('devRoom'),weather:inputValue('developerWeather')});
        if(message)say(message);
        refresh();
      }catch(error){say(error.message);}
    }
    panel.addEventListener('click',event=>{
      const target=event.target.closest('button');
      if(target?.dataset.tab){tab=target.dataset.tab;show();tabs.querySelector('[aria-selected=true]').focus();}
      else if(target?.dataset.sub!==undefined){sections[tab]=Number(target.dataset.sub);show();subtabs.querySelector('[aria-selected=true]').focus();}
      else if(target?.dataset.dev)action(target.dataset.dev);
    });
    panel.addEventListener('focusin',api.stopMovement);
    panel.addEventListener('change',event=>{
      if(event.target.id==='devNpc'){api.selectNpc(event.target.value);refresh();}
    });
    for(const group of [tabs,subtabs])group.addEventListener('keydown',event=>{
      const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'];
      if(!keys.includes(event.key)||event.target.getAttribute('role')!=='tab')return;
      event.preventDefault();
      const buttons=[...group.children],i=buttons.indexOf(event.target),delta=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1;
      buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(i+delta+buttons.length)%buttons.length].click();
    });

    function clampPanel() {
      if(!panel.open)return;
      const parent=panel.parentElement.getBoundingClientRect();
      const box=panel.getBoundingClientRect();
      if(panel.style.left&&box.right>parent.right)panel.style.left=Math.max(0,parent.width-box.width)+'px';
      if(panel.style.top&&box.bottom>parent.bottom)panel.style.top=Math.max(0,parent.height-box.height)+'px';
    }
    for(const id of ['devMove','devResize']){
      const handle=panel.querySelector('#'+id),moving=id==='devMove';
      let gesture;
      function step(box,dx,dy) {
        const parent=panel.parentElement.getBoundingClientRect();
        if(moving){
          panel.style.bottom='auto';
          panel.style.left=Math.max(0,Math.min(parent.width-box.width,box.left-parent.left+dx))+'px';
          panel.style.top=Math.max(0,Math.min(parent.height-box.height,box.top-parent.top+dy))+'px';
        }else{
          panel.style.width=Math.min(parent.right-box.left,Math.max(372,box.width+dx))+'px';
          panel.style.height=Math.min(parent.bottom-box.top,Math.max(240,box.height+dy))+'px';
          clampPanel();
        }
      }
      handle.addEventListener('pointerdown',event=>{
        if(event.button!==0||event.pointerType==='touch')return;
        const box=panel.getBoundingClientRect();
        if(!moving){
          const parent=panel.parentElement.getBoundingClientRect();
          panel.style.bottom='auto';panel.style.top=box.top-parent.top+'px';
        }
        gesture={x:event.clientX,y:event.clientY,box};
        handle.setPointerCapture(event.pointerId);
      });
      handle.addEventListener('pointermove',event=>{if(gesture)step(gesture.box,event.clientX-gesture.x,event.clientY-gesture.y);});
      handle.addEventListener('lostpointercapture',()=>{gesture=null;});
      handle.addEventListener('keydown',event=>{
        const delta={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[event.key];
        if(delta){event.preventDefault();step(panel.getBoundingClientRect(),...delta);}
      });
    }
    window.addEventListener('resize',clampPanel);
    panel.addEventListener('toggle',()=>{if(panel.open){refresh();clampPanel();}});
    panel.addEventListener('keydown',event=>{
      if(event.key==='Escape'){panel.open=false;panel.querySelector('summary').focus();}
    });
    show();
    setInterval(refresh,350);
    return {
      ...weather,
      isEditing: target=>weather.isEditing(target)||editingEditor,
      measuring:()=>panel.open&&tab==='performance'&&!editingEditor
    };
  }

  root.FishingAquariumWorkbench={mount};
})(globalThis);
