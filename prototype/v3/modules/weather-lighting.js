(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FishingAquariumWeatherLighting = api;
})(globalThis, function () {
  const TRANSITION_MS = 2500;
  const STORAGE_KEY = 'fishingAquarium_developer_weatherLighting_v1';
  const FIELDS = {
    brightness: { label: '밝기', min: 75, max: 120, unit: '%' },
    saturation: { label: '채도', min: 60, max: 130, unit: '%' },
    hue: { label: '색조', min: -30, max: 30, unit: '°' },
    temperature: { label: '색온도', min: -100, max: 100, unit: '' },
    overlay: { label: '오버레이 강도', min: 0, max: 24, unit: '%' }
  };
  const DEFAULTS = {
    sunny: Object.freeze({ brightness: 103, saturation: 105, hue: -2, temperature: 24, overlay: 4, shadow: .24 }),
    cloudy: Object.freeze({ brightness: 96, saturation: 91, hue: 0, temperature: -12, overlay: 7, shadow: .12 }),
    rain: Object.freeze({ brightness: 91, saturation: 82, hue: 3, temperature: -34, overlay: 11, shadow: .07 })
  };
  Object.freeze(DEFAULTS);
  const WEATHER = Object.keys(DEFAULTS);
  const PROPERTIES = [...Object.keys(FIELDS), 'shadow'];

  function normalize(presets) {
    return Object.fromEntries(WEATHER.map(weather => {
      const profile = { ...DEFAULTS[weather] };
      for (const [key, { min, max }] of Object.entries(FIELDS)) {
        const value = presets?.[weather]?.[key];
        if (Number.isFinite(value)) profile[key] = Math.max(min, Math.min(max, Math.round(value)));
      }
      return [weather, profile];
    }));
  }

  function load(storage) {
    try {
      return normalize(JSON.parse(storage().getItem(STORAGE_KEY)));
    } catch {
      return normalize();
    }
  }

  function save(storage, presets) {
    storage().setItem(STORAGE_KEY, JSON.stringify(normalize(presets)));
  }

  // One interpolation runs on the existing game frame clock. Retarget from the
  // current interpolated value so rapid changes preserve visual continuity.
  function createTransition() {
    let from, target, started;
    const current = {};
    function sample(now) {
      const fraction = Math.max(0, Math.min(1, (now - started) / TRANSITION_MS));
      if (fraction === 1 || from === target) return target;
      const eased = fraction * fraction * (3 - 2 * fraction);
      for (const key of PROPERTIES) current[key] = from[key] + (target[key] - from[key]) * eased;
      return current;
    }
    return {
      update(next, now, immediate = false) {
        if (immediate || !target) {
          from = target = next;
          started = now;
        } else if (next !== target) {
          from = { ...sample(now) };
          target = next;
          started = now;
        }
        return sample(now);
      },
      clear() { target = null; }
    };
  }

  function filter(profile, darkness) {
    // The time-of-day lighting already darkens the scene. Taper weather
    // grading at night to preserve the legibility of characters and paths.
    const weight = 1 - .65 * darkness;
    const percent = value => (100 + (value - 100) * weight).toFixed(1);
    return `brightness(${percent(profile.brightness)}%) saturate(${percent(profile.saturation)}%) hue-rotate(${(profile.hue * weight).toFixed(1)}deg)`;
  }

  function tint(profile, darkness) {
    const temperature = profile.temperature / 100;
    const red = Math.round(169 + 82 * temperature);
    const green = Math.round(177 + 31 * temperature);
    const blue = Math.round(186 - 58 * temperature);
    return `rgba(${red},${green},${blue},${profile.overlay / 100 * (1 - darkness)})`;
  }

  return { DEFAULTS, FIELDS, WEATHER, STORAGE_KEY, TRANSITION_MS, normalize, load, save, createTransition, filter, tint };
});
