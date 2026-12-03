(function exposeGameData(root, factory) {
  const data = factory();
  if (typeof module === 'object' && module.exports) module.exports = data;
  if (root) root.FishingAquariumData = data;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createGameData() {
  'use strict';

  const TILE = 32;
  const CONFIG = Object.freeze({
    baseH: 720, minAspect: 1.25, maxAspect: 2.45, fixedStep: 1 / 60, maxFrameDelta: .25,
    playerSpeed: 170, interactDistance: 96, castMinDistance: 58, castMaxDistance: 430,
    biteMin: 1.4, biteMax: 3.7, gameMinutesPerRealSecond: 1,
    saveKey: 'fishingAquarium_v31', legacyV3Key: 'fishingAquarium_v3', saveVersion: 31,
    villageCols: 112, villageRows: 72, aquariumCols: 64, aquariumRows: 34, shopCols: 34, shopRows: 24
  });
  const BAR_ACCEL = Object.freeze({releaseStartSpeed:.01785*60,pressStartSpeed:.01785*60,maxSpeed:.0396*60,pressTurnAccel:.00135*60*60,releaseTurnAccel:.00135*60*60,pressHoldAccel:.00026*60*60,releaseHoldAccel:.00026*60*60});
  const WEATHER = Object.freeze({sunny:{id:'sunny',name:'맑음',icon:'☀',weight:50},cloudy:{id:'cloudy',name:'흐림',icon:'☁',weight:30},rain:{id:'rain',name:'봄비',icon:'☂',weight:20}});
  const DEPTH = Object.freeze({near:{id:'near',name:'근거리',label:'얕은 물',color:'#8bd3c5'},mid:{id:'mid',name:'중거리',label:'중간 수심',color:'#58a1b4'},far:{id:'far',name:'원거리',label:'깊은 물',color:'#326784'}});
  const SPECIES = Object.freeze({
    minnow:{id:'minnow',name:'피라미',rarity:'일반',difficulty:1,price:10,weight:24,depths:['near','mid','far'],weather:['sunny','cloudy','rain'],time:'all',size:[6,15],pattern:'minnow',icon:'🐟'},
    loach:{id:'loach',name:'미꾸라지',rarity:'일반',difficulty:1,price:12,weight:20,depths:['near'],weather:['sunny','cloudy','rain'],time:'all',size:[8,22],pattern:'loach',icon:'〰'},
    crucian:{id:'crucian',name:'붕어',rarity:'일반',difficulty:1,price:15,weight:22,depths:['near','mid','far'],weather:['sunny','cloudy','rain'],time:'all',size:[10,36],pattern:'crucian',icon:'🐟'},
    snail:{id:'snail',name:'우렁이',rarity:'일반',difficulty:1,price:18,weight:15,depths:['near'],weather:['rain'],time:'all',size:[2,6],pattern:'snail',icon:'🐌'},
    waterBug:{id:'waterBug',name:'물장군',rarity:'일반',difficulty:2,price:22,weight:12,depths:['near','mid'],weather:['sunny'],time:'all',size:[4,8],pattern:'waterBug',icon:'◆'},
    frog:{id:'frog',name:'개구리',rarity:'일반',difficulty:2,price:24,weight:10,depths:['near','mid','far'],weather:['rain'],time:'all',size:[4,10],pattern:'frog',icon:'🐸'},
    carp:{id:'carp',name:'잉어',rarity:'일반',difficulty:2,price:25,weight:14,depths:['mid','far'],weather:['sunny','cloudy','rain'],time:'all',size:[18,58],pattern:'carp',icon:'🐟'},
    shrimp:{id:'shrimp',name:'민물새우',rarity:'고급',difficulty:2,price:28,weight:9,depths:['near','mid'],weather:['sunny','cloudy','rain'],time:'all',size:[2,8],pattern:'shrimp',icon:'🦐'},
    divingBeetle:{id:'divingBeetle',name:'물방개',rarity:'고급',difficulty:2,price:32,weight:8,depths:['near','mid'],weather:['sunny','cloudy','rain'],time:'night',size:[2,5],pattern:'beetle',icon:'⬟'},
    goldfish:{id:'goldfish',name:'금붕어',rarity:'고급',difficulty:2,price:40,weight:4,depths:['mid','far'],weather:['sunny','cloudy','rain'],time:'all',size:[7,24],pattern:'goldfish',icon:'🐠'},
    salamander:{id:'salamander',name:'도롱뇽',rarity:'고급',difficulty:3,price:36,weight:5,depths:['near','mid'],weather:['rain'],time:'all',size:[5,18],pattern:'salamander',icon:'≋'},
    softshell:{id:'softshell',name:'자라',rarity:'고급',difficulty:3,price:38,weight:6,depths:['mid'],weather:['sunny','cloudy','rain'],time:'all',size:[12,42],pattern:'softshell',icon:'🐢'},
    snakehead:{id:'snakehead',name:'가물치',rarity:'고급',difficulty:3,price:40,weight:7,depths:['far'],weather:['sunny','cloudy'],time:'all',size:[25,72],pattern:'snakehead',icon:'🐟'},
    bullhead:{id:'bullhead',name:'동자개',rarity:'고급',difficulty:3,price:45,weight:5,depths:['mid','far'],weather:['sunny','cloudy','rain'],time:'night',size:[12,38],pattern:'bullhead',icon:'🐟'}
  });
  const ITEMS = Object.freeze({wideBait:{id:'wideBait',name:'와이드 미끼',type:'bait',price:3,sell:1,stack:99,icon:'◯',description:'Catch Bar 크기 +20%'},curiosityBait:{id:'curiosityBait',name:'호기심 미끼',type:'bait',price:3,sell:1,stack:99,icon:'✦',description:'고급 생물 출현 가중치 증가'},iceBomb:{id:'iceBomb',name:'얼음 폭탄',type:'active',price:80,sell:40,stack:20,icon:'❄',description:'낚시 중 약 3초 동안 생물 이동 속도 감소'}});
  const RODS = Object.freeze({basic:{id:'basic',name:'기본 낚싯대',barMult:1,buy:0,sell:40,description:'튼튼한 기본 낚싯대'},wide:{id:'wide',name:'와이드 낚싯대',barMult:1.5,buy:250,sell:150,description:'Catch Bar 기본 크기 +50%'}});
  const BOBBERS = Object.freeze({basic:{id:'basic',name:'기본 찌',biteMult:1,controlMult:1,description:'표준형 찌'}});
  const FURNITURE_STORE = 'river-woodworks';
  const furniture = (id, name, tw, th, price, options = {}) => Object.freeze({
    id, name, tw, th, price, theme: '굽이물 원목', store: FURNITURE_STORE,
    asset: id === 'smallTank' ? 'small-tank' : id,
    artWidth: tw * TILE, artHeight: th * TILE,
    solid: true, ground: false, rotatable: false, capacity: 0, ...options
  });
  const BUILD_DEFS = Object.freeze({
    smallTank: furniture('smallTank', '소형 수조', 2, 1, 160, {capacity: 4, rotatable: true, artHeight: 48, theme: '목재와 유리'}),
    rug: furniture('rug', '봄빛 러그', 3, 2, 50, {solid: false, ground: true, rotatable: true}),
    plant: furniture('plant', '화분', 1, 1, 35, {artHeight: 48}),
    bench: furniture('bench', '원목 벤치', 2, 1, 75, {artHeight: 48}),
    table: furniture('table', '원목 테이블', 2, 2, 110),
    chair: furniture('chair', '원목 의자', 1, 1, 45, {artHeight: 48}),
    shelf: furniture('shelf', '원목 선반', 2, 1, 135, {artHeight: 64}),
    lamp: furniture('lamp', '황동 스탠드', 1, 1, 70, {artHeight: 64})
  });

  return Object.freeze({ TILE, CONFIG, BAR_ACCEL, WEATHER, DEPTH, SPECIES, ITEMS, RODS, BOBBERS, BUILD_DEFS, FURNITURE_STORE });
});
