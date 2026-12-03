(function exposeSaveSystem(root, factory) {
  const common = typeof module === 'object' && module.exports;
  const api = factory(common ? require('./inventory.js') : root.FishingAquariumInventory,
    common ? require('./codex.js') : root.FishingAquariumCodex,
    common ? require('./room-expansion.js') : root.FishingAquariumRooms);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FishingAquariumSaveSystem = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createSaveSystemModule(inventoryApi,codexApi,roomApi) {
  'use strict';

  const SCENES = new Set(['village', 'aquarium', 'shop']);
  const DIRECTIONS = new Set(['up', 'down', 'left', 'right']);
  const WEATHER = new Set(['sunny', 'cloudy', 'rain']);

  const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const finite = (value, fallback, min = -Infinity, max = Infinity) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
  };
  const integer = (value, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) =>
    Math.floor(finite(value, fallback, min, max));
  const bool = (value, fallback) => typeof value === 'boolean' ? value : fallback;

  function sanitizeCounts(value, validIds, report, path, max = 999999) {
    const result = {};
    for (const [id, quantity] of Object.entries(object(value))) {
      if (!validIds.has(id)) {
        report.issues.push(`${path}.${id}: unknown id`);
        continue;
      }
      const clean = integer(quantity, 0, 0, max);
      if (clean !== quantity) report.issues.push(`${path}.${id}: quantity repaired`);
      result[id] = clean;
    }
    return result;
  }

  function createSaveSystem({ config, species, items, rods, bobbers, buildDefs, defaultState, storage, notify = () => {} }) {
    if (!config || !defaultState || !storage) throw new TypeError('config, defaultState and storage are required');
    const inventoryRules=inventoryApi.createInventory({species,items,rods,bobbers});
    const speciesIds = new Set(Object.keys(species));
    const itemIds = new Set(Object.keys(items));
    const rodIds = new Set(Object.keys(rods));
    const bobberIds = new Set(Object.keys(bobbers));
    const buildIds = new Set(Object.keys(buildDefs));

    const roomGeometry=roomApi.createGeometry(config.aquariumCols,config.aquariumRows);

    function normalize(source) {
      const report = { recovered: false, migrated: false, issues: [] };
      const d = defaultState();
      const s = object(source);
      if (s !== source) report.issues.push('root: invalid object');
      const player = object(s.player);
      const inventory = object(s.inventory);
      const hasSlots = Array.isArray(inventory.slots);
      const equipment = object(s.equipment);
      const aquarium = object(s.aquarium);
      const roomList=roomGeometry.normalize(aquarium.rooms,issue=>report.issues.push(issue));
      const layoutSize=Array.isArray(aquarium.layoutSize)&&aquarium.layoutSize.length===2&&
        aquarium.layoutSize.every(n=>Number.isSafeInteger(n)&&n>=8&&n<=256)?aquarium.layoutSize:null;
      const sourceGeometry=config.compactLayout&&layoutSize?roomApi.createGeometry(...layoutSize):roomGeometry;
      const bounds=sourceGeometry.view(roomList).bounds;
      const oldBounds=config.compactLayout&&!layoutSize?roomApi.createGeometry(46,27).view(roomList).bounds:bounds;
      const story = object(s.story);
      const stats = object(s.stats);
      const buildInventory = object(s.buildInventory);
      const absoluteMinutes = Number.isFinite(Number(s.absoluteMinutes))
        ? finite(s.absoluteMinutes, d.absoluteMinutes, 0)
        : (Math.max(1, integer(s.day, 1, 1)) - 1) * 1440 + finite(s.minute, d.minute, 0, 1439);
      const state = {
        ...d,
        version: config.saveVersion,
        ...(config.developerMode?{developerSettlementIndex:integer(s.developerSettlementIndex,-1,-1)}:{}),
        ...(Number.isSafeInteger(s.settlementIndex)?{settlementIndex:s.settlementIndex}:{}),
        absoluteMinutes,
        day: Math.floor(absoluteMinutes / 1440) + 1,
        minute: ((absoluteMinutes % 1440) + 1440) % 1440,
        weather: WEATHER.has(s.weather) ? s.weather : d.weather,
        money: integer(s.money, d.money, 0),
        pendingRevenue: integer(s.pendingRevenue, d.pendingRevenue, 0),
        lastSettlement: null,
        scene: SCENES.has(s.scene) ? s.scene : d.scene,
        player: {
          x: s.scene==='aquarium'&&roomList.length>1?finite(player.x,d.player.x,oldBounds.x,oldBounds.x+oldBounds.w):finite(player.x, d.player.x, 0, config.villageCols * 32),
          y: s.scene==='aquarium'&&roomList.length>1?finite(player.y,d.player.y,oldBounds.y,oldBounds.y+oldBounds.h):finite(player.y, d.player.y, 0, config.villageRows * 32),
          dir: DIRECTIONS.has(player.dir) ? player.dir : d.player.dir
        },
        inventory: {
          capacity: integer(inventory.capacity, d.inventory.capacity, 1, 99),
          fish: hasSlots ? {} : sanitizeCounts(inventory.fish, speciesIds, report, 'inventory.fish'),
          items: hasSlots ? {} : { ...d.inventory.items, ...sanitizeCounts(inventory.items, itemIds, report, 'inventory.items', 99) }
        },
        equipment: {
          ...d.equipment,
          rod: equipment.rod===null ? null : rodIds.has(equipment.rod) ? equipment.rod : d.equipment.rod,
          bobber: equipment.bobber===null ? null : bobberIds.has(equipment.bobber) ? equipment.bobber : d.equipment.bobber,
          bait: equipment.bait == null || itemIds.has(equipment.bait) ? equipment.bait : null,
          active: equipment.active == null || itemIds.has(equipment.active) ? equipment.active : d.equipment.active,
          ownedRods: { ...d.equipment.ownedRods, ...sanitizeCounts(equipment.ownedRods, rodIds, report, 'equipment.ownedRods', 1) }
        },
        codex: {},
        codexPage: codexApi.pageIndex(s.codexPage),
        pendingCatch: null,
        shopNew: Array.isArray(s.shopNew)?[...new Set(s.shopNew.filter(id=>id==='wide'||itemIds.has(id)))]:[],
        aquarium: {
          ...d.aquarium,
          rooms: roomList,
          ...(layoutSize?{layoutSize:[...layoutSize]}:{}),
          displayed: sanitizeCounts(aquarium.displayed, speciesIds, report, 'aquarium.displayed'),
          mainTankCapacity: integer(aquarium.mainTankCapacity, d.aquarium.mainTankCapacity, 1, 999),
          ticketPrice: integer(aquarium.ticketPrice, d.aquarium.ticketPrice, 0, 9999),
          isOpen: bool(aquarium.isOpen, d.aquarium.isOpen),
          totalVisitors: integer(aquarium.totalVisitors, d.aquarium.totalVisitors, 0),
          turnedAway: integer(aquarium.turnedAway, d.aquarium.turnedAway, 0),
          todayVisitors: integer(aquarium.todayVisitors, d.aquarium.todayVisitors, 0),
          todayTicketRevenue: integer(aquarium.todayTicketRevenue, d.aquarium.todayTicketRevenue, 0),
          todaySatisfactionSum: finite(aquarium.todaySatisfactionSum, d.aquarium.todaySatisfactionSum, 0),
          reputation: finite(aquarium.reputation, d.aquarium.reputation, 0)
        },
        story: {
          stage: integer(story.stage, d.story.stage, 0),
          firstTankRepaired: bool(story.firstTankRepaired, d.story.firstTankRepaired),
          localReopening: bool(story.localReopening, d.story.localReopening),
          busUnlocked: bool(story.busUnlocked, d.story.busUnlocked)
        },
        buildInventory: { ...d.buildInventory, ...sanitizeCounts(buildInventory, buildIds, report, 'buildInventory', 999) },
        placed: [],
        stats: { caught: integer(stats.caught, d.stats.caught, 0) }
      };
      inventoryRules.normalize(state,inventory,report);
      const pending=object(s.pendingCatch);
      if(speciesIds.has(pending.id)&&Number.isFinite(pending.size)&&pending.size>0){
        state.pendingCatch={id:pending.id,size:pending.size};
      }else if(s.pendingCatch!=null){
        report.issues.push('pendingCatch: invalid capture');
      }
      for (const [id, entry] of Object.entries(object(s.codex))) {
        if (!speciesIds.has(id)) { report.issues.push(`codex.${id}: unknown id`); continue; }
        const record = object(entry);
        state.codex[id] = {
          count: integer(record.count, 0, 0),
          unread: record.unread === true,
          minSize: record.minSize == null ? null : finite(record.minSize, null, 0),
          maxSize: record.maxSize == null ? null : finite(record.maxSize, null, 0),
          firstLocation: typeof record.firstLocation === 'string' ? record.firstLocation : '연못 마을',
          firstDay: integer(record.firstDay, 1, 1),
          lastDay: integer(record.lastDay, integer(record.firstDay, 1, 1), 1)
        };
      }
      if (aquarium.visitStats && typeof aquarium.visitStats === 'object') {
        const stats = aquarium.visitStats;
        const count=integer(stats.count,0,0,1000000);
        state.aquarium.visitStats={ count,sum:finite(stats.sum,0,0,count*100),
          tickets:integer(stats.tickets,0,0,state.aquarium.todayTicketRevenue),
          comment:typeof stats.comment==='string'?stats.comment.slice(0,120):'' };
      }
      if (s.lastSettlement && typeof s.lastSettlement === 'object') {
        const settlement = s.lastSettlement;
        state.lastSettlement = {
          day: integer(settlement.day, 1, 1), visitors: integer(settlement.visitors, 0, 0),
          ticketPrice: integer(settlement.ticketPrice, 0, 0), revenue: integer(settlement.revenue, 0, 0),
          expenses: integer(settlement.expenses, 0, 0), net: integer(settlement.net, 0),
          avgSatisfaction: finite(settlement.avgSatisfaction, 0, 0, 100),
          ...(settlement.completed==null?{}:{completed:integer(settlement.completed,0,0)}),
          ...([80,100,110,120].includes(settlement.rate)?{rate:settlement.rate}:{})
        };
      }
      const placed = Array.isArray(s.placed) ? s.placed : [];
      if (s.placed != null && !Array.isArray(s.placed)) report.issues.push('placed: invalid list');
      placed.forEach((raw, index) => {
        const entry = object(raw);
        if (!buildIds.has(entry.type)) { report.issues.push(`placed.${index}: unknown type`); return; }
        state.placed.push({
          uid: typeof entry.uid === 'string' && entry.uid ? entry.uid : `recovered-${index + 1}`,
          type: entry.type,
          tx: config.compactLayout?integer(entry.tx,2,-Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER):integer(entry.tx, 2, 0, config.aquariumCols - 1),
          ty: config.compactLayout?integer(entry.ty,2,-Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER):integer(entry.ty, 2, 0, config.aquariumRows - 1),
          ...(entry.stored===true?{stored:true}:{}),
          rot: integer(entry.rot, 0, 0, 3),
          fish: sanitizeCounts(entry.fish, speciesIds, report, `placed.${index}.fish`)
        });
      });
      if (Number(s.version) !== config.saveVersion) report.migrated = true;
      report.recovered = report.issues.length > 0;
      return { state, report };
    }

    function parse(raw) {
      if (typeof raw !== 'string' || !raw.trim()) return null;
      return JSON.parse(raw);
    }

    function load() {
      let source = 'default';
      try {
        const current = storage.getItem(config.saveKey);
        const legacy = storage.getItem(config.legacyV3Key);
        let value = defaultState();
        let currentFailed = false;
        if (current) {
          source = 'current';
          try { value = parse(current); }
          catch (currentError) {
            if (!legacy) throw currentError;
            console.warn('current save load failed; trying legacy save', currentError);
            currentFailed = true;
            source = 'legacy';
            value = parse(legacy);
          }
        } else if (legacy) {
          source = 'legacy';
          value = parse(legacy);
        }
        const normalized = normalize(value);
        normalized.report.source = source;
        normalized.report.migrated ||= source === 'legacy';
        if (currentFailed) {
          normalized.report.recovered = true;
          normalized.report.issues.push('current save parse failed; legacy save used');
        }
        if (normalized.report.recovered) notify('손상된 저장 데이터 일부를 안전하게 복구했습니다.');
        return normalized;
      } catch (error) {
        console.warn('save load failed', error);
        notify('저장 데이터를 읽지 못해 안전한 기본 상태로 복구했습니다.');
        const fallback = normalize(defaultState());
        fallback.report = { source: 'default', recovered: true, migrated: false, issues: ['parse failed'], error };
        return fallback;
      }
    }

    function save(state) {
      try {
        const normalized = normalize(state);
        if(config.compactLayout){
          const backupKey=config.saveKey+':before-24x16';
          const previous=storage.getItem(config.saveKey);
          if(previous&&!storage.getItem(backupKey)){
            let alreadyCompact=false;
            try{
              const size=JSON.parse(previous)?.aquarium?.layoutSize;
              alreadyCompact=size?.[0]===config.aquariumCols&&size?.[1]===config.aquariumRows;
            }catch{/* keep the original bytes even if corrupt */}
            if(!alreadyCompact)storage.setItem(backupKey,previous);
          }
        }
        storage.setItem(config.saveKey, JSON.stringify(normalized.state));
        return { ok: true, ...normalized };
      } catch (error) {
        console.warn('save failed', error);
        notify('저장에 실패했습니다. 브라우저 저장 공간을 확인해 주세요.');
        return { ok: false, error };
      }
    }

    return Object.freeze({ normalize, load, save });
  }

  return Object.freeze({ createSaveSystem });
});
