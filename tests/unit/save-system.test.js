const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../../prototype/v3/modules/game-data.js');
const { createSaveSystem } = require('../../prototype/v3/modules/save-system.js');

function defaults() {
  return {version:31,absoluteMinutes:480,day:1,minute:480,weather:'sunny',money:0,pendingRevenue:0,lastSettlement:null,scene:'village',player:{x:224,y:480,dir:'right'},inventory:{capacity:9,fish:{},items:{wideBait:0,curiosityBait:0,iceBomb:0}},equipment:{rod:'basic',bobber:'basic',bait:null,active:'iceBomb',ownedRods:{basic:1,wide:0}},codex:{},aquarium:{displayed:{},mainTankCapacity:10,ticketPrice:5,isOpen:false,totalVisitors:0,turnedAway:0,todayVisitors:0,todayTicketRevenue:0,todaySatisfactionSum:0,reputation:0},story:{stage:0,firstTankRepaired:false,localReopening:false,busUnlocked:false},buildInventory:{smallTank:1,rug:1,plant:2},placed:[],stats:{caught:0}};
}

function harness(seed = {}) {
  const values = new Map(Object.entries(seed));
  const notices = [];
  const storage = { getItem:key => values.get(key) ?? null, setItem:(key,value) => values.set(key,value) };
  const system = createSaveSystem({config:data.CONFIG,species:data.SPECIES,items:data.ITEMS,rods:data.RODS,bobbers:data.BOBBERS,buildDefs:data.BUILD_DEFS,defaultState:defaults,storage,notify:message=>notices.push(message)});
  return { system, storage, values, notices };
}

test('기존 v3 저장을 v3.1로 마이그레이션하고 진행 데이터를 보존한다', () => {
  const legacy = {version:30,absoluteMinutes:600,money:125,inventory:{fish:{crucian:2}},codex:{crucian:{count:2,minSize:14.2,maxSize:24.8,firstLocation:'연못 마을',firstDay:1,lastDay:2}},lastSettlement:{day:2,visitors:4,ticketPrice:5,revenue:20,expenses:0,net:20,avgSatisfaction:83}};
  const { system } = harness({[data.CONFIG.legacyV3Key]:JSON.stringify(legacy)});
  const loaded = system.load();
  assert.equal(loaded.report.source, 'legacy');
  assert.equal(loaded.report.migrated, true);
  assert.equal(loaded.state.money, 125);
  assert.equal(loaded.state.inventory.fish.crucian, 2);
  assert.equal(loaded.state.codex.crucian.maxSize, 24.8);
  assert.equal(loaded.state.lastSettlement.net, 20);
});

test('알 수 없는 ID, 잘못된 수량·좌표·타입을 안전하게 복구한다', () => {
  const { system } = harness();
  const { state, report } = system.normalize({version:31,weather:'storm',scene:'void',player:{x:'bad',y:-40,dir:'diagonal'},inventory:{capacity:0,fish:{crucian:'2',dragon:99},items:{wideBait:-4}},equipment:{rod:'laser'},placed:[{type:'smallTank',tx:'8',ty:-2,rot:12,fish:{goldfish:1,ghost:3}},{type:'castle',tx:1,ty:1}],stats:{caught:-5}});
  assert.equal(report.recovered, true);
  assert.deepEqual(state.inventory.fish, {crucian:2});
  assert.equal(state.inventory.items.wideBait, 0);
  assert.equal(state.inventory.capacity, 1);
  assert.equal(state.scene, 'village');
  assert.deepEqual(state.player, {x:224,y:0,dir:'right'});
  assert.equal(state.placed.length, 1);
  assert.equal(state.placed[0].ty, 0);
  assert.equal(state.placed[0].rot, 3);
  assert.deepEqual(state.placed[0].fish, {goldfish:1});
  assert.equal(state.stats.caught, 0);
});

test('손상된 현재 저장은 유효한 레거시 저장으로 복구한다', () => {
  const { system } = harness({[data.CONFIG.saveKey]:'{broken',[data.CONFIG.legacyV3Key]:JSON.stringify({version:30,money:77})});
  const loaded = system.load();
  assert.equal(loaded.report.source, 'legacy');
  assert.equal(loaded.state.money, 77);
});

test('저장 공간 오류를 호출자와 사용자에게 알린다', () => {
  const notices = [];
  const storage = {getItem:()=>null,setItem:()=>{throw new Error('quota')}};
  const system = createSaveSystem({config:data.CONFIG,species:data.SPECIES,items:data.ITEMS,rods:data.RODS,bobbers:data.BOBBERS,buildDefs:data.BUILD_DEFS,defaultState:defaults,storage,notify:message=>notices.push(message)});
  const result = system.save(defaults());
  assert.equal(result.ok, false);
  assert.match(notices[0], /저장에 실패/);
});

test('구형 만석 가방과 미장착 낚싯대를 모두 보존하고 반복 정규화해도 복제하지 않는다',()=>{
  const {system}=harness();
  const fish=Object.fromEntries(Object.keys(data.SPECIES).slice(0,9).map(id=>[id,2]));
  const legacy={version:31,inventory:{capacity:9,fish},equipment:{rod:'wide',ownedRods:{basic:1,wide:1}},
    aquarium:{displayed:{minnow:3}},pendingCatch:{id:'carp',size:30}};
  const {state,report}=system.normalize(legacy);
  assert.equal(report.migrated,true);
  assert.equal(state.inventory.capacity,10);
  assert.deepEqual(state.inventory.fish,fish);
  assert.deepEqual(state.inventory.slots[9],{kind:'rod',id:'basic',q:1,locked:false});
  for(let i=0;i<3;i++){
    assert.equal(system.save(state).ok,true);
    assert.deepEqual(system.load().state,state);
  }
  assert.equal(state.equipment.rod,'wide');
  assert.equal(state.aquarium.displayed.minnow,3);
  assert.deepEqual(state.pendingCatch,{id:'carp',size:30});
});

test('새 저장의 슬롯과 명시적인 장비 해제 상태가 호환용 합계보다 우선한다',()=>{
  const {system}=harness();
  const {state}=system.normalize({version:31,inventory:{slots:[
    null,{kind:'item',id:'iceBomb',q:2,locked:true},{kind:'rod',id:'basic',q:1},{kind:'bobber',id:'basic',q:1}
  ],fish:{minnow:99}},equipment:{rod:null,bobber:null},pendingCatch:{id:'unknown',size:-1}});
  assert.deepEqual(state.inventory.fish,{});
  assert.equal(state.inventory.items.iceBomb,2);
  assert.equal(state.inventory.slots[1].locked,true);
  assert.deepEqual([state.equipment.rod,state.equipment.bobber],[null,null]);
  assert.equal(state.pendingCatch,null);
});

test('NEW 식별자는 유효한 상품만 중복 없이 재저장되고 구형 저장의 기본값은 빈 목록이다',()=>{
  const {system}=harness();
  assert.deepEqual(system.normalize({version:31}).state.shopNew,[]);
  const {state}=system.normalize({version:31,shopNew:['wide','iceBomb','wide','basic','unknown']});
  assert.deepEqual(state.shopNew,['wide','iceBomb']);
  assert.equal(system.save(state).ok,true);
  assert.deepEqual(system.load().state.shopNew,state.shopNew);
});

test('구형 도감은 기존 기록을 보존하며 NEW 기본값과 포스터 페이지를 복구한다',()=>{
  const {system}=harness();
  const legacy={version:31,money:77,codex:{minnow:{count:7,minSize:8,maxSize:15}},aquarium:{displayed:{carp:2}}};
  const old=system.normalize(legacy).state;
  assert.equal(old.codexPage,0);
  assert.equal(old.codex.minnow.unread,false);
  const next=system.normalize({...legacy,codexPage:1,codex:{minnow:{...legacy.codex.minnow,unread:true}}}).state;
  for(let i=0;i<2;i++){
    assert.equal(system.save(next).ok,true);
    assert.deepEqual(system.load().state,next);
  }
  assert.equal(next.codex.minnow.count,7);
  assert.equal(next.codex.minnow.maxSize,15);
  assert.equal(next.codex.minnow.unread,true);
  assert.equal(next.money,77);
  assert.deepEqual(next.aquarium.displayed,{carp:2});
});

test('구형 아쿠아리움은 기존 방을 부여하고 음수 방 위치를 두 번 불러와도 보존한다',()=>{
  const {system}=harness();
  const legacy={version:31,scene:'aquarium',money:511,player:{x:170,y:630},equipment:{rod:'wide'},
    aquarium:{displayed:{minnow:2}},placed:[{uid:'existing',type:'smallTank',tx:18,ty:16,fish:{carp:1}}]};
  const first=system.normalize(legacy).state;
  assert.deepEqual(first.aquarium.rooms,[{x:0,y:0}]);
  const expanded=system.normalize({...legacy,player:{x:-95,y:-110},
    aquarium:{...legacy.aquarium,rooms:[{x:0,y:0},{x:0,y:-1},{x:-1,y:-1}]}}).state;
  for(let i=0;i<2;i++){
    assert.equal(system.save(expanded).ok,true);
    assert.deepEqual(system.load().state,expanded);
  }
  assert.equal(expanded.player.x,-95);
  assert.equal(expanded.player.y,-110);
  assert.deepEqual(expanded.aquarium.displayed,{minnow:2});
  assert.equal(expanded.placed[0].uid,'existing');
  assert.deepEqual(expanded.placed[0].fish,{carp:1});
  assert.equal(expanded.equipment.rod,'wide');
  assert.equal(expanded.money,511);
});

test('관광객 정산 경계와 완료 집계를 복원하되 구형 정산에 새 보정을 추가하지 않는다', () => {
  const { system } = harness();
  const initial = defaults();
  initial.aquarium.todayTicketRevenue = 20;
  initial.aquarium.visitStats = { count: 1, sum: 120, tickets: 50, comment: '다음에 또 올게요!' };
  initial.settlementIndex = 4;
  initial.lastSettlement = { day: 4, revenue: 22, net: 22, avgSatisfaction: 90 };
  assert.equal(system.save(initial).ok, true);
  const loaded = system.load().state;
  assert.equal(loaded.settlementIndex, 4);
  assert.deepEqual(loaded.aquarium.visitStats, { count: 1, sum: 100, tickets: 20, comment: '다음에 또 올게요!' });
  assert.equal(loaded.lastSettlement.net, 22);
  assert.equal(loaded.lastSettlement.rate, undefined);
});
