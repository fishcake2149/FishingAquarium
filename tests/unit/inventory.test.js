const test=require('node:test');
const assert=require('node:assert/strict');
const data=require('../../prototype/v3/modules/game-data.js');
const {createInventory}=require('../../prototype/v3/modules/inventory.js');

const bag=createInventory({species:data.SPECIES,items:data.ITEMS,rods:data.RODS,bobbers:data.BOBBERS});
function fresh(capacity=9){
  return {inventory:{capacity,slots:Array(capacity).fill(null),fish:{},items:{}},
    equipment:{rod:'basic',bobber:'basic',ownedRods:{basic:1,wide:0}}};
}

test('수량 보존을 유지하며 슬롯을 분리, 병합 및 교환한다',()=>{
  const state=fresh();
  assert.equal(bag.add(state,'fish','minnow',5),true);
  assert.equal(bag.add(state,'item','iceBomb',2),true);
  assert.equal(bag.split(state,0),true);
  assert.deepEqual(state.inventory.slots.slice(0,3).map(entry=>entry.q),[3,2,2]);
  assert.equal(bag.move(state,2,0),true);
  assert.equal(bag.move(state,1,0),true);
  assert.equal(state.inventory.slots[0].id,'iceBomb');
  assert.equal(state.inventory.slots[1].q,5);
  assert.equal(bag.add(state,'item','iceBomb',19),false);
  assert.equal(bag.count(state,'item','iceBomb'),2);
});

test('가득 찬 가방에서 해제를 거부하고 기존 낚싯대를 슬롯으로 교환한다',()=>{
  const state=fresh(1);
  assert.equal(bag.add(state,'rod','wide'),true);
  assert.equal(bag.unequip(state,'rod'),false);
  assert.equal(state.equipment.rod,'basic');
  assert.equal(bag.equip(state,0,'rod'),true);
  assert.equal(state.equipment.rod,'wide');
  assert.equal(state.inventory.slots[0].id,'basic');
  assert.equal(bag.add(state,'rod','wide'),false);
  assert.equal(bag.unequip(state,'bobber'),false);
});

test('잠긴 스택의 소모와 삭제를 막고 낚인 생물을 합칠 여유를 검사한다',()=>{
  const state=fresh(1);
  bag.add(state,'fish','minnow',3);
  assert.equal(bag.room(state,'fish','minnow'),true);
  state.inventory.slots[0].locked=true;
  assert.equal(bag.room(state,'fish','minnow'),false);
  assert.equal(bag.discard(state,0),false);
  assert.equal(bag.remove(state,'fish','minnow'),false);
  assert.equal(bag.count(state,'fish','minnow'),3);
});
