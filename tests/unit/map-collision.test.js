const test=require('node:test');
const assert=require('node:assert/strict');
const {footprint,rotateFence,makeIndex}=require('../../prototype/v3/modules/map-collision.js');
const {scenes}=require('../../prototype/v3/maps/river-village.json');

test('굽이물 마을의 장애물 기본 발자국과 통행 가능한 장식을 확인한다',()=>{
  const essentials=['tree','pine','fence','bench','rock','lamp','signpost','planter','shrub','plant'];
  const objects=scenes.village.objects.filter(o=>essentials.includes(o.asset));
  assert.equal(objects.length,160);
  for(const o of objects)assert.deepEqual(o.collision,footprint(o.asset,o.w,o.h));
  for(const asset of ['flower','grass-tuft','aquatic-plant','bridge-wood','cliff-stairs','rug','exit']){
    assert.equal(footprint(asset,64,32),null);
  }
});
test('울타리 회전 및 모서리 접촉이 렌더링과 같은 방향을 사용한다',()=>{
  const horizontal={w:96,h:30,collision:footprint('fence',96,30)};
  const vertical=rotateFence(horizontal);
  assert.ok(vertical.collision.h>vertical.collision.w);
  assert.deepEqual(rotateFence(vertical),{...horizontal,rotation:0});
  const staticIndex=makeIndex([{...horizontal.collision,x:8,y:16},{...vertical.collision,x:88,y:16}]);
  assert.equal(staticIndex.blocked(91,20,6),true);
  assert.equal(staticIndex.blocked(85,94,6),true);
  assert.equal(staticIndex.blocked(70,70,6),false);
});
