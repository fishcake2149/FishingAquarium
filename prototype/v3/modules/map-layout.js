(() => {
  const box = (x,y,w,h) => Object.freeze({x,y,w,h});
  const aquarium = Object.freeze({
    cols:46, rows:27,
    tank:box(7,3,20,10),
    room:box(29,4,13,10),
    desk:box(33,7,3,2),
    door:box(33,13.58,3,.42),
    walls:Object.freeze([box(29,4,13,.42),box(29,4,.42,10),box(41.58,4,.42,10),box(29,13.58,4,.42),box(36,13.58,6,.42)]),
    exit:box(4,22,3,2),
    spawn:Object.freeze({x:6,y:22}),
    decorations:Object.freeze([
      Object.freeze({id:'small-tank', bounds:box(2.2,14,1.6,1.25)}),
      Object.freeze({id:'small-tank', bounds:box(42.2,14,1.6,1.25)})
    ])
  });
  // The sprite ends at the ground contact. Canopy size never scales the collision footprint.
  const trees = Object.freeze({scale:1.7, trunkRadius:7, pineWidth:62, pineHeight:91, deciduousWidth:88, deciduousHeight:101});
  window.FishingAquariumMap = Object.freeze({aquarium,trees});
})();
