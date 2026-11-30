(function exposeFishingSession(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FishingAquariumFishing = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createFishingSessionModule() {
  'use strict';

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const normalizeAngle = angle => ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  function angleDiff(a, b) {
    const difference = Math.abs(normalizeAngle(a) - normalizeAngle(b));
    return Math.min(difference, Math.PI * 2 - difference);
  }

  const catchBarStyle = Object.freeze({ radius: 174, strokeWidth: 31, edgeTolerancePx: 4 });

  function catchBarGeometry(barAngle, zone, fishAngle) {
    const {radius, strokeWidth, edgeTolerancePx} = catchBarStyle;
    // The fish center and cap center lie on the same circle. Convert their
    // maximum straight-line separation into an angular distance.
    const capAngle = pixels => 2 * Math.asin(pixels / (2 * radius));
    const half = zone / 2;
    const visualHalf = half + capAngle(strokeWidth / 2);
    const hitHalf = half + capAngle(strokeWidth / 2 + edgeTolerancePx);
    return Object.freeze({
      radius, strokeWidth, fishAngle,
      start: barAngle - half, end: barAngle + half,
      visualStart: barAngle - visualHalf, visualEnd: barAngle + visualHalf,
      hitStart: barAngle - hitHalf, hitEnd: barAngle + hitHalf,
      inside: angleDiff(barAngle, fishAngle) <= hitHalf + 1e-12
    });
  }

  function movementPattern(species) {
    const base = { speed: .58 + species.difficulty * .1, turn: 1.1 + species.difficulty * .18, burst: 0, rest: 0 };
    const patterns = {
      minnow:{...base,speed:.72,turn:2.1}, crucian:{...base,speed:.56,turn:.82},
      loach:{...base,speed:.58,turn:1.15,burst:.38,rest:1}, snail:{...base,speed:.14,turn:.24},
      waterBug:{...base,speed:.54,turn:1.25,burst:.5}, frog:{...base,speed:.44,turn:.7,burst:1.1,rest:.85},
      carp:{...base,speed:.61,turn:.74,burst:.72}, shrimp:{...base,speed:.54,turn:1.1,burst:1.08},
      beetle:{...base,speed:.7,turn:1.3,rest:.4}, goldfish:{...base,speed:.64,turn:1.68},
      salamander:{...base,speed:.56,turn:.98,burst:1.02}, softshell:{...base,speed:.36,turn:.5,burst:.68},
      snakehead:{...base,speed:.5,turn:.65,burst:1.5}, bullhead:{...base,speed:.46,turn:.75,burst:1.38}
    };
    return patterns[species.pattern] || base;
  }

  function createSession({ species, rodMultiplier = 1, baitMultiplier = 1, barAcceleration, random = Math.random }) {
    const legacyZone = species.difficulty <= 1 ? .60 : species.difficulty === 2 ? .58 : .56;
    const speed = movementPattern(species).speed;
    const fishAngle = random() * Math.PI * 2;
    const fishVelocity = (random() < .5 ? -1 : 1) * speed;
    const zone = clamp(legacyZone * rodMultiplier * baitMultiplier, .42, 1.20);
    const geometry = catchBarGeometry(0, zone, fishAngle);
    return {
      species, barAngle: 0, barSpeed: -barAcceleration.releaseStartSpeed,
      fishAngle, fishVel: fishVelocity, fishTarget: fishVelocity,
      gauge: 50, zone, geometry, scoreRate: 0,
      ice: 0, result: null, resultTimer: 0
    };
  }

  function updateSession(session, { dt, hold, barAcceleration, catchGaugeAfter, random = Math.random }) {
    if (hold) {
      if (session.barSpeed < 0) session.barSpeed = Math.min(0, session.barSpeed + barAcceleration.pressTurnAccel * dt);
      else if (session.barSpeed < barAcceleration.pressStartSpeed) session.barSpeed = Math.min(barAcceleration.pressStartSpeed, session.barSpeed + barAcceleration.pressTurnAccel * dt);
      else session.barSpeed = Math.min(barAcceleration.maxSpeed, session.barSpeed + barAcceleration.pressHoldAccel * dt);
    } else {
      if (session.barSpeed > 0) session.barSpeed = Math.max(0, session.barSpeed - barAcceleration.releaseTurnAccel * dt);
      else if (session.barSpeed > -barAcceleration.releaseStartSpeed) session.barSpeed = Math.max(-barAcceleration.releaseStartSpeed, session.barSpeed - barAcceleration.releaseTurnAccel * dt);
      else session.barSpeed = Math.max(-barAcceleration.maxSpeed, session.barSpeed - barAcceleration.releaseHoldAccel * dt);
    }
    session.barAngle = normalizeAngle(session.barAngle + session.barSpeed * dt);
    const frames = dt * 60;
    const reverseChance = 1 - Math.pow(1 - .010, frames);
    const varyChance = 1 - Math.pow(1 - .013, frames);
    if (random() < reverseChance) session.fishTarget *= -1;
    if (random() < varyChance) {
      const base = Math.max(.006 * 60, Math.abs(session.fishTarget));
      const varied = Math.min(.033 * 60, Math.max(.006 * 60, base + (random() - .5) * (.010 * 60)));
      session.fishTarget = Math.sign(session.fishTarget || 1) * varied;
    }
    session.fishTarget = clamp(session.fishTarget, -.033 * 60, .033 * 60);
    const inertia = 1 - Math.pow(1 - .085, frames);
    session.fishVel += (session.fishTarget - session.fishVel) * inertia;
    const slow = session.ice > 0 ? .32 : 1;
    if (session.ice > 0) session.ice = Math.max(0, session.ice - dt);
    session.fishAngle = normalizeAngle(session.fishAngle + session.fishVel * slow * dt);
    session.geometry = catchBarGeometry(session.barAngle, session.zone, session.fishAngle);
    const previousGauge = session.gauge;
    session.gauge = catchGaugeAfter(previousGauge, session.geometry.inside, dt);
    session.scoreRate = dt > 0 ? (session.gauge - previousGauge) / dt : 0;
    return session.gauge >= 100 ? 'success' : session.gauge <= 0 ? 'failure' : null;
  }

  function snapshot(session) {
    if (!session) return null;
    return Object.freeze({ barAngle: session.barAngle, fishAngle: session.geometry.fishAngle, zone: session.zone,
      gauge: session.gauge, inside: session.geometry.inside, geometry: session.geometry,
      scoreRate: session.result ? 0 : session.scoreRate });
  }

  return Object.freeze({ movementPattern, createSession, updateSession, snapshot, normalizeAngle, angleDiff, catchBarStyle, catchBarGeometry });
});
