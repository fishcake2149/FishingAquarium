const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const model=require('../../prototype/v3/modules/codex.js');
const {SPECIES}=require('../../prototype/v3/modules/game-data.js');

test('독립 에셋을 가진 기존 14종을 한 번씩 배치하고 발견 수를 정확히 계산한다',()=>{
  const all=model.pages.flatMap((_,page)=>model.entries({},page));
  assert.equal(all.length,14);
  assert.deepEqual(all.map(tile=>tile.id).sort(),Object.keys(SPECIES).sort());
  for(const {number,record} of all){
    assert.equal(record,null);
    const sprite=fs.readFileSync(path.join(__dirname,'../../prototype/v3/assets/codex',`specimen-${String(number).padStart(2,'0')}.png`));
    assert.equal(sprite.toString('ascii',1,4),'PNG');
    assert.ok(sprite.readUInt32BE(16)<256&&sprite.readUInt32BE(20)<256);
  }
  assert.equal(model.discovered({minnow:{count:2},carp:{count:1},unknown:{count:1}}),2);
  assert.equal(model.pageIndex(3),0);
  assert.equal(model.pageIndex(-1),0);
});

test('첫 포획에서만 NEW를 만들고 이후 포획의 크기와 횟수는 보존한다',()=>{
  const first=model.recordCatch(null,12,1);
  assert.equal(first.entry.unread,true);
  assert.equal(first.entry.count,1);
  const confirmed={...first.entry,unread:false};
  const smaller=model.recordCatch(confirmed,10,2);
  assert.deepEqual(smaller.entry,{count:2,minSize:10,maxSize:12,unread:false,firstLocation:'연못 마을',firstDay:1,lastDay:2});
  assert.equal(smaller.record,false);
  assert.equal(model.recordCatch(smaller.entry,15,3).record,true);
});
