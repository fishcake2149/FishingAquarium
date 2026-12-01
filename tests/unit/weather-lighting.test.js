const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULTS, STORAGE_KEY, TRANSITION_MS, createTransition, normalize, load, save, filter, tint
} = require('../../prototype/v3/modules/weather-lighting.js');

test('weather preset storage validates values and keeps each weather independent', () => {
  const data = new Map();
  const storage = () => ({ getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) });
  const presets = normalize({ rain: { brightness: 90, saturation: 10, hue: '5', overlay: 90 } });
  save(storage, presets);
  assert.equal(data.size, 1);
  assert.deepEqual(load(storage), presets);
  assert.deepEqual(presets.sunny, DEFAULTS.sunny);
  assert.deepEqual(presets.cloudy, DEFAULTS.cloudy);
  assert.deepEqual(presets.rain, { ...DEFAULTS.rain, brightness: 90, saturation: 60, overlay: 24 });
  data.set(STORAGE_KEY, '{');
  assert.deepEqual(load(storage), DEFAULTS);
});

test('a weather change blends smoothly and rapid changes restart from the current grade', () => {
  const transition = createTransition();
  assert.equal(transition.update(DEFAULTS.sunny, 0), DEFAULTS.sunny);
  transition.update(DEFAULTS.rain, 100);
  const half = 100 + TRANSITION_MS / 2;
  const mid = { ...transition.update(DEFAULTS.rain, half) };
  assert.equal(mid.brightness, 97);
  assert.equal(mid.temperature, -5);
  assert.ok(mid.shadow < DEFAULTS.sunny.shadow);
  assert.deepEqual(transition.update(DEFAULTS.cloudy, half), mid);
  assert.equal(transition.update(DEFAULTS.cloudy, half + TRANSITION_MS), DEFAULTS.cloudy);
  transition.clear();
  assert.equal(transition.update(DEFAULTS.rain, half + TRANSITION_MS + 1), DEFAULTS.rain);
});

test('night grading softens the rain effect while keeping it distinct from clear weather', () => {
  assert.equal(filter(DEFAULTS.rain, 0), 'brightness(91.0%) saturate(82.0%) hue-rotate(3.0deg)');
  assert.match(filter(DEFAULTS.rain, .47), /brightness\(93\.7%\)/);
  assert.notEqual(filter(DEFAULTS.sunny, .47), filter(DEFAULTS.rain, .47));
  assert.match(tint(DEFAULTS.rain, 0), /^rgba\(141,166,206,0\.11\)$/);
  assert.notEqual(tint(DEFAULTS.rain, .47), tint(DEFAULTS.rain, 0));
});
