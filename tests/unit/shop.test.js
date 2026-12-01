const test=require('node:test');
const assert=require('node:assert/strict');
const {SPECIES,ITEMS,RODS,BOBBERS}=require('../../prototype/v3/modules/game-data.js');
const {createInventory}=require('../../prototype/v3/modules/inventory.js');
const {createShop}=require('../../prototype/v3/modules/shop.js');

const bag=createInventory({species:SPECIES,items:ITEMS,rods:RODS,bobbers:BOBBERS});
const shop=createShop({species:SPECIES,items:ITEMS,rods:RODS,bag});
const item=(kind,id,q=1,locked=false)=>({kind,id,q,locked});
function setup(slots=[null,null,null]){
  const state={money:500,inventory:{slots},equipment:{rod:'basic',bobber:'basic'},
    aquarium:{displayed:{minnow:3}}};
  bag.sync(state);
  return state;
}
const persist=()=>true;

test('구매는 기존 스택과 골드 한도를 사용하고 낚싯대를 자동 장착하지 않는다',()=>{
  const state=setup([item('item','wideBait',2),null]);
  const bait=shop.transact(state,{kind:'buy',id:'wideBait',q:3},persist).state;
  assert.equal(bait.money,491);
  assert.equal(bait.inventory.slots[0].q,5);
  assert.deepEqual(bait.shopNew,['wideBait']);
  const rod=shop.transact(bait,{kind:'buy',id:'wide',q:1},persist).state;
  assert.equal(rod.equipment.rod,'basic');
  assert.equal(rod.inventory.slots[1].id,'wide');
  assert.match(shop.quoteBuy(rod,'wide',1).error,/보유/);
  assert.match(shop.quoteBuy(state,'basic',1).error,/구매할 수 없는/);
  assert.match(shop.quoteBuy(state,'wide',2).error,/수량/);
});

test('만석, 한도, 골드 부족에서는 저장이나 변경이 발생하지 않는다',()=>{
  const state=setup([item('item','wideBait',98)]);
  let writes=0;
  const write=()=>{writes++;return true;};
  for(const order of [{id:'wide',q:1},{id:'wideBait',q:2},{id:'iceBomb',q:1}]){
    assert.ok(shop.transact(state,{kind:'buy',...order},write).error);
  }
  assert.equal(writes,0);
  assert.equal(state.money,500);
  assert.equal(state.inventory.slots[0].q,98);
  assert.match(shop.quoteBuy({...setup(),money:2},'wideBait',1).error,/골드/);
});

test('판매가 유효한 슬롯만 정확히 감소하고 중복 및 오래된 계획을 거절한다',()=>{
  const state=setup([item('fish','minnow',2,true),item('fish','minnow',3),
    item('fish','carp',2),item('rod','wide')]);
  assert.equal(shop.planSale(state,0),null);
  assert.equal(shop.planSale(state,3),null);
  const line=shop.planSale(state,1,2),another=shop.planSale(state,2);
  assert.ok(shop.quoteSale(state,[line,line]).error);
  const order={kind:'sell',requests:[line,another]};
  const result=shop.transact(state,order,persist);
  assert.equal(result.state.money,570);
  assert.equal(result.state.inventory.slots[0].q,2);
  assert.equal(result.state.inventory.slots[1].q,1);
  assert.equal(result.state.inventory.slots[2],null);
  assert.deepEqual(result.state.aquarium,state.aquarium);
  assert.ok(shop.transact(result.state,order,()=>assert.fail('stale order wrote')).error);
  state.inventory.slots[2].locked=true;
  assert.ok(shop.transact(state,order,()=>assert.fail('partial sale wrote')).error);
  assert.equal(state.inventory.slots[1].q,3);
});

test('저장 실패 및 포획 보류 시 가방과 골드를 그대로 보존한다',()=>{
  const state=setup([item('fish','minnow',2),null]);
  const source=structuredClone(state);
  for(const order of [{kind:'buy',id:'wide',q:1},{kind:'sell',requests:[shop.planSale(state,0)]}]){
    assert.match(shop.transact(state,order,()=>false).error,/저장/);
    assert.deepEqual(state,source);
    assert.match(shop.transact({...state,pendingCatch:{id:'carp',size:30}},order,()=>assert.fail()).error,/포획 보류/);
  }
});
