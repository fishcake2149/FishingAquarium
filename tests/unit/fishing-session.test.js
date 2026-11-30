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

test('화면의 바 중심, 양쪽 내부와 둥근 끝에서 점수가 상승한다', () => {
  const center = 0, zone = .60;
  const geometry = fishing.catchBarGeometry(center, zone, center);
  for (const angle of [center, -.2, .2, geometry.start, geometry.end, geometry.visualStart, geometry.visualEnd]) {
    const session = fishing.createSession({species:data.SPECIES.minnow,barAcceleration:data.BAR_ACCEL,random:()=>0});
    session.barSpeed = 0;
    session.fishVel = session.fishTarget = 0;
    session.fishAngle = angle;
    fishing.updateSession(session, {dt:1/60,hold:false,barAcceleration:{...data.BAR_ACCEL,releaseTurnAccel:0},catchGaugeAfter:rules.catchGaugeAfter,random:()=>.5});
    const sample = fishing.snapshot(session);
    assert.equal(sample.inside, true, '점수 판정 각도 '+angle);
    assert.ok(sample.gauge > 50);
    assert.ok(Math.abs(sample.scoreRate - 19.2) < 1e-9);
  }
});

test('허용 범위는 양쪽 둥근 끝에서 4px이며 그 밖에서는 점수가 감소한다', () => {
  const center = 1, zone = .60;
  const {radius,strokeWidth,edgeTolerancePx} = fishing.catchBarStyle;
  assert.equal(edgeTolerancePx,4);
  const geometry = fishing.catchBarGeometry(center,zone,center);
  for (const sign of [-1,1]) {
    const visual = sign < 0 ? geometry.visualStart : geometry.visualEnd;
    const hit = sign < 0 ? geometry.hitStart : geometry.hitEnd;
    const cap = center + sign * zone / 2;
    const distance = angle => 2 * radius * Math.sin(Math.abs(angle - cap) / 2);
    assert.ok(Math.abs(distance(visual) - strokeWidth / 2) < 1e-9);
    assert.ok(Math.abs(distance(hit) - strokeWidth / 2 - edgeTolerancePx) < 1e-9);
    assert.equal(fishing.catchBarGeometry(center,zone,(visual+hit)/2).inside,true);
    assert.equal(fishing.catchBarGeometry(center,zone,hit).inside,true);
    assert.equal(fishing.catchBarGeometry(center,zone,hit + sign*.001).inside,false);
    const session = fishing.createSession({species:data.SPECIES.minnow,barAcceleration:data.BAR_ACCEL,random:()=>0});
    session.barAngle = center;
    session.barSpeed = session.fishVel = session.fishTarget = 0;
    session.fishAngle = hit + sign*.001;
    fishing.updateSession(session,{dt:1/60,hold:false,barAcceleration:{...data.BAR_ACCEL,releaseTurnAccel:0},catchGaugeAfter:rules.catchGaugeAfter,random:()=>.5});
    assert.ok(session.gauge < 50);
    assert.ok(Math.abs(fishing.snapshot(session).scoreRate + 9.6) < 1e-9);
  }
});

test('0°와 360°를 가로지르는 바는 같은 원호로 판정한다', () => {
  const full = 2 * Math.PI;
  assert.equal(fishing.catchBarGeometry(full - .10,.60,.10).inside,true);
  assert.equal(fishing.catchBarGeometry(.10,.60,full - .10).inside,true);
  assert.equal(fishing.catchBarGeometry(full - .10,.60,.35).inside,false);
  assert.equal(fishing.catchBarGeometry(.10,.60,full - .35).inside,false);
});

test('두 낚싯대와 와이드 미끼의 원호 및 실제 판정 폭을 검증한다', () => {
  for (const [rod, multiplier, zone] of [['basic',1,.60],['basic',1.2,.72],['wide',1,.90],['wide',1.2,1.08]]) {
    const session = fishing.createSession({species:data.SPECIES.minnow,rodMultiplier:data.RODS[rod].barMult,
      baitMultiplier:multiplier,barAcceleration:data.BAR_ACCEL,random:()=>0});
    const {start,end,hitStart,hitEnd} = session.geometry;
    const cap = 2 * Math.asin(19.5 / 348);
    assert.ok(Math.abs(end-start-zone)<1e-9, rod);
    assert.ok(Math.abs(hitEnd-hitStart-zone-2*cap)<1e-9, rod);
  }
});

test('얼음 폭탄으로 느려진 물고기의 실제 이동 각도를 사용한다', () => {
  const make = () => fishing.createSession({species:data.SPECIES.minnow,barAcceleration:data.BAR_ACCEL,random:()=>.5});
  const regular=make(), frozen=make();
  frozen.ice=3;
  const dt=1/60;
  for(const session of [regular,frozen]){
    fishing.updateSession(session,{dt,hold:false,barAcceleration:data.BAR_ACCEL,catchGaugeAfter:rules.catchGaugeAfter,random:()=>.5});
    assert.equal(session.geometry.fishAngle,session.fishAngle);
  }
  assert.ok(Math.abs((frozen.fishAngle-Math.PI)/(regular.fishAngle-Math.PI)-.32)<1e-9);
  assert.equal(frozen.ice,3-dt);
});
