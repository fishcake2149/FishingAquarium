(function exposeGameRules(root, factory) {
  const data = typeof module === 'object' && module.exports
    ? require('./game-data.js')
    : root.FishingAquariumData;
  const rules = factory(data);
  if (typeof module === 'object' && module.exports) module.exports = rules;
  if (root) root.FishingAquariumRules = rules;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createGameRules(data) {
  'use strict';

  const { SPECIES, WEATHER } = data;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function weightedChoice(entries, random = Math.random) {
    let total = entries.reduce((sum, entry) => sum + entry.weight, 0);
    if (total <= 0) return null;
    let roll = random() * total;
    for (const entry of entries) {
      roll -= entry.weight;
      if (roll <= 0) return entry.value;
    }
    return entries.at(-1)?.value || null;
  }

  function isNightAtMinute(minute) {
    return minute >= 1200 || minute < 240;
  }

  function speciesEligible(species, depth, weather, minute) {
    let depthOk = species.depths.includes(depth);
    if (species.id === 'loach' && depth === 'far') depthOk = weather === 'rain';
    if (!depthOk || !species.weather.includes(weather)) return false;
    if (species.time === 'night' && !isNightAtMinute(minute)) return false;
    return true;
  }

  function chooseBite({ depth, weather, minute, bait }, random = Math.random) {
    const entries = [];
    for (const species of Object.values(SPECIES)) {
      if (!speciesEligible(species, depth, weather, minute)) continue;
      let weight = species.weight;
      if (bait === 'curiosityBait' && species.rarity === '고급') weight *= 1.65;
      entries.push({ weight, value: species });
    }
    return weightedChoice(entries, random);
  }

  function fishSize(speciesOrId, random = Math.random) {
    const species = typeof speciesOrId === 'string' ? SPECIES[speciesOrId] : speciesOrId;
    const [min, max] = species.size;
    const roll = (random() + random() + random()) / 3;
    return Math.round((min + (max - min) * roll) * 10) / 10;
  }

  function displayedTotal(displayed) {
    return Object.values(displayed).reduce((sum, quantity) => sum + (Number(quantity) || 0), 0);
  }

  function reputation(mainDisplayed, placed, buildDefs = data.BUILD_DEFS, speciesData = SPECIES) {
    let score = 0;
    const groups = [mainDisplayed, ...placed.filter(item => buildDefs[item.type]?.capacity).map(item => item.fish || {})];
    for (const group of groups) {
      for (const [id, quantity] of Object.entries(group)) {
        const species = speciesData[id];
        if (species) score += (species.rarity === '고급' ? 2 : 1) * quantity;
      }
    }
    return score;
  }

  const chooseWeather = (random = Math.random) => weightedChoice(
    Object.values(WEATHER).map(weather => ({ weight: weather.weight, value: weather.id })),
    random
  ) || 'sunny';
  const recommendedTicket = reputationScore => clamp(3 + Math.floor(reputationScore / 3), 3, 25);
  const acceptance = (ticketPrice, reputationScore) => clamp(.93 - Math.max(0, ticketPrice - recommendedTicket(reputationScore)) * .085, .12, .96);
  const resolveFishingOutcome = (success, canStore) => success ? (canStore ? 'caught' : 'full') : 'missed';
  const catchGaugeAfter = (gauge, inside, deltaSeconds) => clamp(gauge + (inside ? 19.2 : -9.6) * deltaSeconds, 0, 100);

  return Object.freeze({
    clamp, weightedChoice, isNightAtMinute, speciesEligible, chooseBite, fishSize,
    displayedTotal, reputation, chooseWeather, recommendedTicket, acceptance,
    resolveFishingOutcome, catchGaugeAfter
  });
});
