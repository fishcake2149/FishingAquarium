const test=require('node:test');
const assert=require('node:assert/strict');
const rooms=require('../../prototype/v3/modules/room-expansion.js');
const geometry=rooms.createGeometry(46,27);
const {w,h}=geometry;
const start=money=>({money,aquarium:{rooms:[rooms.ORIGIN],displayed:{minnow:2}},placed:[{uid:'test'}]});
const persist=()=>true;

test('기본 방에서 상하좌우를 구매하고 중복, 비인접, 가구 및 골드 부족을 차단한다',()=>{
  let state=start(4*rooms.PRICE);
  for(const room of rooms.adjacent(0,0)){
    const purchase=geometry.purchase(state,room,persist);
    assert.ok(purchase.state);
    assert.equal(purchase.state.money,state.money-rooms.PRICE);
    state=purchase.state;
  }
  assert.equal(state.aquarium.rooms.length,5);
  assert.match(geometry.quote(state,{x:0,y:0}),/이미/);
  assert.match(geometry.quote(state,{x:2,y:2}),/맞닿은/);
  assert.match(geometry.quote(state,{x:2,y:0}),/골드/);
  assert.match(geometry.quote(state,{x:2,y:0},()=>true),/가구/);
  assert.deepEqual(state.aquarium.displayed,{minnow:2});
  assert.deepEqual(state.placed,[{uid:'test'}]);
});

test('저장 실패는 원본 상태를 보존한다',()=>{
  const state=start(500);
  const attempt=geometry.purchase(state,{x:-1,y:0},snapshot=>{
    assert.equal(snapshot.money,500-rooms.PRICE);
    assert.equal(snapshot.aquarium.rooms.length,2);
    return false;
  });
  assert.match(attempt.error,/저장/);
  assert.equal(state.money,500);
  assert.equal(state.aquarium.rooms.length,1);
});

test('연결된 2×2의 네 통로와 미구매 방향 벽이 동일한 좌표를 사용한다',()=>{
  const list=geometry.normalize([{x:1,y:-1},{x:0,y:-1},{x:1,y:0}]);
  const view=geometry.view(list);
  assert.equal(list.reduce((sum,room)=>sum+view.doors(room).length,0),8);
  for(const [x,y] of [[w,544],[w,544-h],[896,0],[w+896,0]]){
    assert.equal(view.permits(x,y,11),true);
  }
  assert.equal(view.permits(w,500,11),false);
  assert.equal(view.permits(0,544,11),false);
  assert.equal(view.permits(w+896,-h,11),false);
});

test('중복·비연결 저장을 복구하고 넓은 방 배열에서 가시 좌표만 반환한다',()=>{
  const issues=[];
  assert.deepEqual(geometry.normalize([{x:-1,y:0},{x:-1,y:0},{x:3,y:0},{x:1.5,y:0}],issue=>issues.push(issue)),
    [{x:0,y:0},{x:-1,y:0}]);
  assert.equal(issues.length,3);
  const linear=geometry.normalize(Array.from({length:1200},(_,x)=>({x,y:0})));
  const view=geometry.view(linear);
  assert.equal(linear.length,1200);
  assert.deepEqual(view.visible(w*640+60,100,1280,720),[{x:640,y:0}]);
  assert.equal(geometry.view(linear),view);
});
