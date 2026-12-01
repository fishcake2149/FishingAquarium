const test=require('node:test');
const assert=require('node:assert/strict');
const data=require('../../prototype/v3/modules/game-data.js');
const rules=require('../../prototype/v3/modules/game-rules.js');
const {createInventory}=require('../../prototype/v3/modules/inventory.js');
const {createTankTransfer}=require('../../prototype/v3/modules/tank-transfer.js');

const bag=createInventory({species:data.SPECIES,items:data.ITEMS,rods:data.RODS,bobbers:data.BOBBERS});
const transfer=createTankTransfer({species:data.SPECIES,buildDefs:data.BUILD_DEFS,bag,displayedTotal:rules.displayedTotal});
const accept=()=>true;
const fish=(id,q,locked=false)=>({kind:'fish',id,q,locked});
function setup(){
  const state={inventory:{slots:[fish('minnow',2),null,fish('carp',2,true)]},
    equipment:{rod:'basic',bobber:'basic'},story:{firstTankRepaired:true,stage:2},
    aquarium:{displayed:{loach:1},mainTankCapacity:3,isOpen:false,ticketPrice:5,totalVisitors:7},
    placed:[{uid:'tank-a',type:'smallTank',fish:{goldfish:1}},{uid:'rug-a',type:'rug'}],money:50};
  bag.sync(state);
  return state;
}
const display=(slot,quantity=1,tankId='main')=>({tankId,direction:'display',slot,quantity});
const recover=(id,slot,quantity=1,tankId='main')=>({tankId,direction:'recover',slot,id,quantity});

test('특정 슬롯에서 전시하고 기존 튜토리얼과 평판 규칙을 적용한다',()=>{
  const state=setup();
  const next=transfer.transact(state,display(0,2),accept);
  assert.equal(next.reopened,true);
  assert.equal(next.state.inventory.slots[0],null);
  assert.deepEqual(next.state.aquarium.displayed,{loach:1,minnow:2});
  assert.equal(next.state.story.stage,3);
  assert.equal(next.state.aquarium.totalVisitors,7);
  assert.equal(next.state.aquarium.ticketPrice,5);
  assert.equal(next.state.money,50);
  assert.equal(rules.reputation(next.state.aquarium.displayed,next.state.placed),5);
  assert.equal(state.inventory.slots[0].q,2);
});

test('회수는 지정 호환 슬롯만 변경하고 다른 수조는 그대로 유지한다',()=>{
  const state=setup();
  const next=transfer.transact(state,recover('goldfish',1,1,'placed:tank-a'),accept).state;
  assert.deepEqual(next.inventory.slots[1],fish('goldfish',1));
  assert.deepEqual(next.placed[0].fish,{});
  assert.deepEqual(next.aquarium.displayed,{loach:1});
  assert.equal(transfer.tank(next,'placed:rug-a'),null);
  assert.equal(transfer.transact(next,recover('goldfish',1,1,'placed:tank-a'),accept).state,undefined);
});

test('만석, 잘못된 슬롯, 잠긴 스택, 장비 및 포획 보류에서 쓰지 않는다',()=>{
  const state=setup();
  state.inventory.slots[1]={kind:'rod',id:'wide',q:1};
  const write=()=>assert.fail('rejected transfer attempted a write');
  for(const order of [display(2),display(1),display('rod'),display(0,3),
    recover('loach',2),recover('loach'),recover('loach','bobber')]){
    assert.ok(transfer.transact(state,order,write).error);
  }
  state.aquarium.mainTankCapacity=1;
  assert.match(transfer.transact(state,display(0),write).error,/수조/);
  assert.match(transfer.transact({...state,pendingCatch:{id:'carp'}},display(0),write).error,/보류/);
});

test('저장 실패가 전시, 회수, 최초 개장에 미치는 영향을 되돌린다',()=>{
  const state=setup(),before=structuredClone(state);
  for(const order of [display(0),recover('loach',1)]){
    assert.match(transfer.transact(state,order,()=>false).error,/저장/);
    assert.deepEqual(state,before);
  }
});
