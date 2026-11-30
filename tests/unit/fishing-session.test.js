const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../../prototype/v3/modules/game-data.js');
const rules = require('../../prototype/v3/modules/game-rules.js');
const fishing = require('../../prototype/v3/modules/fishing-session.js');

test('생물별 기존 이동 패턴 속도를 보존한다', () => {
  assert.equal(fishing.movementPattern(data.SPECIES.minnow).speed, .72);
  assert.equal(fishing.movementPattern(data.SPECIES.snail).speed, .14);
  assert.equal(fishing.movementPattern(data.SPECIES.snakehead).burst, 1.5);
});

test('낚싯대와 미끼 배율은 기존 Catch Bar 범위를 유지한다', () => {
  const session = fishing.createSession({species:data.SPECIES.crucian,rodMultiplier:1.5,baitMultiplier:1.2,barAcceleration:data.BAR_ACCEL,random:()=>0});
  assert.ok(Math.abs(session.zone - 1.08) < Number.EPSILON * 2);
  assert.equal(session.gauge, 50);
  assert.equal(session.barSpeed, -data.BAR_ACCEL.releaseStartSpeed);
});

test('홀드와 해제는 관성을 거쳐 반대 방향으로 가속한다', () => {
  const session = fishing.createSession({species:data.SPECIES.snail,barAcceleration:data.BAR_ACCEL,random:()=>.5});
  const start = session.barSpeed;
  fishing.updateSession(session,{dt:1/60,hold:true,barAcceleration:data.BAR_ACCEL,catchGaugeAfter:rules.catchGaugeAfter,random:()=>.5});
  assert.ok(session.barSpeed > start);
  const pressed = session.barSpeed;
  fishing.updateSession(session,{dt:1/60,hold:false,barAcceleration:data.BAR_ACCEL,catchGaugeAfter:rules.catchGaugeAfter,random:()=>.5});
  assert.ok(session.barSpeed < pressed);
});

test('세션 갱신은 Canvas 없이 성공과 실패 경계를 판정한다', () => {
  const success = fishing.createSession({species:data.SPECIES.snail,barAcceleration:data.BAR_ACCEL,random:()=>0});
  assert.equal(fishing.updateSession(success,{dt:1/60,hold:false,barAcceleration:data.BAR_ACCEL,catchGaugeAfter:()=>100,random:()=>.5}),'success');
  const failure = fishing.createSession({species:data.SPECIES.snail,barAcceleration:data.BAR_ACCEL,random:()=>0});
  assert.equal(fishing.updateSession(failure,{dt:1/60,hold:false,barAcceleration:data.BAR_ACCEL,catchGaugeAfter:()=>0,random:()=>.5}),'failure');
});
