import { HIGHWAY_CONFIG, PLAYER_CAR_SPEC } from '../game/Config.js';

export class CollisionSystem {
  constructor() {
    this.cooldownMap = new Map();
    this.barrierCooldown = 0;
  }

  /**
   * Resolves player-vs-barrier and player-vs-traffic physical collisions.
   * Returns an array of collision events for audio, camera shake, HUD, and missions.
   */
  resolve(dt, playerPhysics, trafficVehicles) {
    const events = [];

    // Decay per-vehicle contact cooldowns
    for (const [id, t] of this.cooldownMap.entries()) {
      const next = t - dt;
      if (next <= 0) this.cooldownMap.delete(id);
      else this.cooldownMap.set(id, next);
    }
    if (this.barrierCooldown > 0) this.barrierCooldown -= dt;

    // 1. Guardrail / Median Barrier Collisions
    if (playerPhysics.x < HIGHWAY_CONFIG.minDriveX) {
      const penetration = HIGHWAY_CONFIG.minDriveX - playerPhysics.x;
      playerPhysics.x = HIGHWAY_CONFIG.minDriveX + 0.04;
      const impactIntensity = Math.min(1, Math.abs(playerPhysics.vx) / 7 + penetration * 0.6 + 0.15);
      playerPhysics.yaw = Math.min(0, playerPhysics.yaw * -0.35);
      playerPhysics.speed *= Math.max(0.82, 1 - impactIntensity * 0.14);

      if (this.barrierCooldown <= 0) {
        const dmg = Math.round(3 + impactIntensity * 9);
        playerPhysics.damage = Math.min(100, playerPhysics.damage + dmg);
        if (playerPhysics.damage >= 100) playerPhysics.isWrecked = true;
        this.barrierCooldown = 0.35;
        events.push({
          type: 'barrier',
          side: 'left',
          intensity: impactIntensity,
          damage: dmg,
        });
      }
    } else if (playerPhysics.x > HIGHWAY_CONFIG.maxDriveX) {
      const penetration = playerPhysics.x - HIGHWAY_CONFIG.maxDriveX;
      playerPhysics.x = HIGHWAY_CONFIG.maxDriveX - 0.04;
      const impactIntensity = Math.min(1, Math.abs(playerPhysics.vx) / 7 + penetration * 0.6 + 0.15);
      playerPhysics.yaw = Math.max(0, playerPhysics.yaw * -0.35);
      playerPhysics.speed *= Math.max(0.82, 1 - impactIntensity * 0.14);

      if (this.barrierCooldown <= 0) {
        const dmg = Math.round(3 + impactIntensity * 9);
        playerPhysics.damage = Math.min(100, playerPhysics.damage + dmg);
        if (playerPhysics.damage >= 100) playerPhysics.isWrecked = true;
        this.barrierCooldown = 0.35;
        events.push({
          type: 'barrier',
          side: 'right',
          intensity: impactIntensity,
          damage: dmg,
        });
      }
    }

    // 2. Player vs Traffic Vehicles (Strict non-penetration AABB with MTV separation)
    const pHalfW = PLAYER_CAR_SPEC.width * 0.47;
    const pHalfL = PLAYER_CAR_SPEC.length * 0.48;

    for (const car of trafficVehicles) {
      if (!car.active) continue;

      const tHalfW = car.width * 0.48;
      const tHalfL = car.length * 0.48;

      const dx = playerPhysics.x - car.x;
      const dz = playerPhysics.z - car.z;
      const overlapX = (pHalfW + tHalfW) - Math.abs(dx);
      const overlapZ = (pHalfL + tHalfL) - Math.abs(dz);

      if (overlapX > 0 && overlapZ > 0) {
        const relSpeed = Math.abs(playerPhysics.speed - car.speed);
        const relLat = Math.abs(playerPhysics.vx - car.vx);
        const impactSpeed = Math.hypot(relSpeed, relLat);
        const intensity = Math.min(1, Math.max(0.2, impactSpeed / 26));

        const canTriggerEvent = !this.cooldownMap.has(car.id);

        if (overlapX < overlapZ) {
          // Side-swipe collision: separate laterally
          const pushDir = dx >= 0 ? 1 : -1;
          const sep = overlapX + 0.06;
          playerPhysics.x += pushDir * sep * 0.68;
          car.x -= pushDir * sep * 0.32;
          car.onImpact(pushDir * -2.2, 0);

          const yawKick = pushDir * -0.055 * intensity;
          const dmg = canTriggerEvent ? Math.round(6 + intensity * 16) : 0;
          playerPhysics.applyCollisionImpulse(0, -impactSpeed * 0.16, yawKick, dmg);

          if (canTriggerEvent) {
            this.cooldownMap.set(car.id, 0.45);
            events.push({
              type: 'vehicle',
              kind: 'sideswipe',
              intensity,
              damage: dmg,
              vehicleId: car.id,
            });
          }
        } else {
          // Front or Rear impact: separate longitudinally
          // Remember forward is -Z. If player.z > car.z, player is BEHIND car (player rear-ended traffic).
          const playerBehind = dz > 0;
          const sep = overlapZ + 0.08;

          if (playerBehind) {
            // Player hit the rear of the traffic car
            playerPhysics.z += sep * 0.72;
            car.z -= sep * 0.28;
            const speedTransfer = Math.max(2, (playerPhysics.speed - car.speed) * 0.55);
            car.onImpact(0, speedTransfer * 0.55);
            const dmg = canTriggerEvent ? Math.round(10 + intensity * 28) : 0;
            playerPhysics.applyCollisionImpulse(
              (dx >= 0 ? 1 : -1) * 0.08 * intensity,
              -speedTransfer * 0.9,
              (dx >= 0 ? -1 : 1) * 0.04 * intensity,
              dmg
            );
          } else {
            // Traffic car rear-ended the player!
            playerPhysics.z -= sep * 0.45;
            car.z += sep * 0.55;
            const speedTransfer = Math.max(2, (car.speed - playerPhysics.speed) * 0.6);
            car.onImpact(0, -speedTransfer * 0.85);
            const dmg = canTriggerEvent ? Math.round(8 + intensity * 22) : 0;
            playerPhysics.applyCollisionImpulse(
              (dx >= 0 ? 1 : -1) * 0.05 * intensity,
              speedTransfer * 0.45,
              (dx >= 0 ? -1 : 1) * 0.03 * intensity,
              dmg
            );
          }

          if (canTriggerEvent) {
            this.cooldownMap.set(car.id, 0.5);
            events.push({
              type: 'vehicle',
              kind: playerBehind ? 'front' : 'rear',
              intensity,
              damage: playerBehind
                ? Math.round(10 + intensity * 28)
                : Math.round(8 + intensity * 22),
              vehicleId: car.id,
            });
          }
        }
      }
    }

    return events;
  }
}
