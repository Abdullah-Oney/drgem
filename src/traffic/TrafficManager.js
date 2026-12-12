import { HIGHWAY_CONFIG, PLAYER_CAR_SPEC } from '../game/Config.js';
import { TrafficVehicle, VEHICLE_ARCHETYPES } from './TrafficVehicle.js';

export class TrafficManager {
  constructor(scene, textures, maxVehicles = 16) {
    this.scene = scene;
    this.textures = textures;
    this.maxVehicles = maxVehicles;
    this.vehicles = [];
    this.spawnTimer = 0;

    this.initPool(20);
  }

  initPool(poolSize) {
    const plateCodes = ['34 HDP 42', '06 ANK 88', '35 IZM 19', '16 BRS 77', '34 IST 91', '41 KCL 53'];
    const plateTextures = plateCodes.map((p) => this.textures.createLicensePlateTexture(p));

    for (let i = 0; i < poolSize; i++) {
      const archIdx = i % VEHICLE_ARCHETYPES.length;
      const arch = VEHICLE_ARCHETYPES[archIdx];
      const colorHex = arch.colors[Math.floor(i / VEHICLE_ARCHETYPES.length) % arch.colors.length];
      const v = new TrafficVehicle(archIdx, colorHex, plateTextures[i % plateTextures.length]);
      v.deactivate();
      this.scene.add(v.root);
      this.vehicles.push(v);
    }
  }

  setMaxVehicles(count) {
    this.maxVehicles = Math.max(6, Math.min(this.vehicles.length, count));
  }

  reset(playerZ) {
    for (const v of this.vehicles) {
      v.deactivate();
    }

    // Populate initial balanced highway traffic ahead and behind player (so mirrors show live traffic immediately!)
    const initialSlots = [
      { lane: 0, dz: -55 },
      { lane: 2, dz: -42 },
      { lane: 1, dz: -88 },
      { lane: 0, dz: -130 },
      { lane: 2, dz: -115 },
      { lane: 1, dz: -165 },
      { lane: 0, dz: -215 },
      { lane: 2, dz: -200 },
      // Cars behind player so all 3 mirrors immediately display colorful moving vehicles!
      { lane: 0, dz: 24 },
      { lane: 1, dz: 36 },
      { lane: 2, dz: 19 },
    ];

    for (let i = 0; i < Math.min(initialSlots.length, this.maxVehicles); i++) {
      const slot = initialSlots[i];
      const v = this.vehicles[i];
      const speedKmh = this.pickSpeedForLane(v.archetype, slot.lane);
      v.spawn(slot.lane, playerZ + slot.dz, speedKmh / 3.6);
      v.overtakenByPlayer = slot.dz > 0;
    }
  }

  pickSpeedForLane(archetype, laneIndex) {
    // Lane 0 (left) fastest, Lane 2 (right) slower
    const laneBias = laneIndex === 0 ? 1.0 : laneIndex === 1 ? 0.72 : 0.42;
    const minS = archetype.minSpeedKmh;
    const maxS = archetype.maxSpeedKmh;
    return minS + (maxS - minS) * (0.25 + laneBias * 0.65) + (Math.random() - 0.5) * 8;
  }

  getActiveVehicles() {
    return this.vehicles;
  }

  /**
   * Updates all traffic vehicles with car-following AI, safe lane-change AI,
   * recycling, and overtakes tracking.
   * Returns { overtakenCount: number }
   */
  update(dt, playerPhysics) {
    const safeDt = Math.min(dt, 0.05);
    let activeCount = 0;
    let overtakenThisFrame = 0;

    // 1. Recycle out-of-range vehicles and count active
    for (const v of this.vehicles) {
      if (!v.active) continue;
      const dz = v.z - playerPhysics.z;
      // Ahead limit: -340m, Behind limit: +135m (kept far enough behind for rearview mirrors)
      if (dz < -360 || dz > 145) {
        v.deactivate();
      } else {
        activeCount++;
      }
    }

    // 2. Spawn replacements smoothly to maintain target traffic density
    this.spawnTimer -= safeDt;
    if (activeCount < this.maxVehicles && this.spawnTimer <= 0) {
      this.trySpawnVehicle(playerPhysics);
      this.spawnTimer = 0.45 + Math.random() * 0.5;
    }

    // 3. Per-vehicle AI & motion update
    for (const v of this.vehicles) {
      if (!v.active) continue;

      if (v.impactRecoveryTimer > 0) {
        v.impactRecoveryTimer -= safeDt;
      }

      if (v.laneChangeCooldown > 0) {
        v.laneChangeCooldown -= safeDt;
      }

      // Check closest obstacle directly ahead in current lane (including player!)
      const ahead = this.findNearestAhead(v, v.laneIndex, playerPhysics);
      const minGap = 9.0 + v.speed * 0.55;
      let desiredSpeed = v.targetSpeed;
      v.isBraking = false;

      if (ahead && ahead.gap < minGap * 2.1) {
        if (ahead.gap < minGap) {
          // Hard brake to prevent clipping through vehicle ahead
          desiredSpeed = Math.max(2, ahead.speed - 5);
          v.isBraking = true;
        } else {
          // Smooth speed matching
          const blend = (ahead.gap - minGap) / (minGap * 1.1);
          desiredSpeed = ahead.speed + (v.targetSpeed - ahead.speed) * blend;
          if (desiredSpeed < v.speed - 1.2) v.isBraking = true;
        }

        // Consider safe lane change to overtake slower vehicle ahead
        if (
          v.laneChangeState === 'idle' &&
          v.laneChangeCooldown <= 0 &&
          v.impactRecoveryTimer <= 0 &&
          ahead.speed < v.targetSpeed - 3.0 &&
          ahead.gap < 48
        ) {
          const candidateLane = this.chooseSafeLaneChange(v, playerPhysics);
          if (candidateLane !== null) {
            v.targetLaneIndex = candidateLane;
            v.laneChangeState = 'signaling';
            v.laneChangeTimer = 0.85; // Blink before moving!
          }
        }
      }

      // Also check obstacle in target lane if currently changing lanes
      if (v.laneChangeState === 'changing') {
        const targetAhead = this.findNearestAhead(v, v.targetLaneIndex, playerPhysics);
        if (targetAhead && targetAhead.gap < minGap) {
          desiredSpeed = Math.min(desiredSpeed, Math.max(4, targetAhead.speed - 3));
          v.isBraking = true;
        }
      }

      // Longitudinal acceleration / braking
      const maxAccel = 3.2;
      const maxBrake = 9.5;
      if (v.speed < desiredSpeed) {
        v.speed = Math.min(desiredSpeed, v.speed + maxAccel * safeDt);
      } else if (v.speed > desiredSpeed) {
        v.speed = Math.max(desiredSpeed, v.speed - maxBrake * safeDt);
      }

      // Lateral lane-change state machine
      if (v.laneChangeState === 'signaling') {
        v.laneChangeTimer -= safeDt;
        if (v.laneChangeTimer <= 0) {
          if (this.isLaneClear(v, v.targetLaneIndex, playerPhysics)) {
            v.laneChangeState = 'changing';
          } else {
            // Abort lane change cleanly if gap closed
            v.targetLaneIndex = v.laneIndex;
            v.laneChangeState = 'idle';
            v.laneChangeCooldown = 2.0;
          }
        }
      }

      const targetX = HIGHWAY_CONFIG.laneCenters[v.targetLaneIndex];
      const dx = targetX - v.x;
      if (Math.abs(dx) > 0.06) {
        const latSpeed = v.laneChangeState === 'changing' ? 2.6 : 1.9;
        const desiredVx = Math.sign(dx) * Math.min(latSpeed, Math.abs(dx) * 3.2);
        v.vx += (desiredVx - v.vx) * Math.min(1, safeDt * 6.5);
      } else {
        v.x = targetX;
        v.vx *= Math.exp(-10 * safeDt);
        if (v.laneChangeState === 'changing') {
          v.laneIndex = v.targetLaneIndex;
          v.laneChangeState = 'idle';
          v.laneChangeCooldown = 5 + Math.random() * 6;
        }
      }

      // Integrate world position (-Z is forward)
      v.x += v.vx * safeDt;
      v.z -= v.speed * safeDt;

      // Hard clamp inside highway bounds
      v.x = Math.max(HIGHWAY_CONFIG.minDriveX, Math.min(HIGHWAY_CONFIG.maxDriveX, v.x));

      // Detect clean player overtakes (vehicle was ahead of player, now player passed it)
      if (!v.overtakenByPlayer && playerPhysics.z < v.z - (v.length * 0.5 + 1.5)) {
        v.overtakenByPlayer = true;
        if (playerPhysics.speed > 10) {
          overtakenThisFrame++;
        }
      }

      v.updateVisuals(safeDt);
    }

    // 4. Enforce non-penetration between traffic vehicles themselves
    this.resolveTrafficToTrafficSeparation();

    return { overtakenCount: overtakenThisFrame };
  }

  findNearestAhead(vehicle, laneIdx, playerPhysics) {
    const laneX = HIGHWAY_CONFIG.laneCenters[laneIdx];
    let nearest = null;
    let minGap = Infinity;

    // Check other traffic cars in same lane
    for (const other of this.vehicles) {
      if (!other.active || other === vehicle) continue;
      if (Math.abs(other.x - laneX) > HIGHWAY_CONFIG.laneWidth * 0.55) continue;

      // Forward is -Z, so "ahead" means other.z < vehicle.z
      const centerDist = vehicle.z - other.z;
      if (centerDist > 0) {
        const gap = centerDist - (vehicle.length * 0.5 + other.length * 0.5);
        if (gap < minGap) {
          minGap = gap;
          nearest = { gap, speed: other.speed };
        }
      }
    }

    // Also check player car!
    if (Math.abs(playerPhysics.x - laneX) < HIGHWAY_CONFIG.laneWidth * 0.58) {
      const centerDist = vehicle.z - playerPhysics.z;
      if (centerDist > 0) {
        const gap = centerDist - (vehicle.length * 0.5 + PLAYER_CAR_SPEC.length * 0.5);
        if (gap < minGap) {
          minGap = gap;
          nearest = { gap, speed: playerPhysics.speed };
        }
      }
    }

    return nearest;
  }

  chooseSafeLaneChange(vehicle, playerPhysics) {
    const allowed = vehicle.archetype.allowedLanes;
    const candidates = [vehicle.laneIndex - 1, vehicle.laneIndex + 1].filter(
      (idx) => idx >= 0 && idx < HIGHWAY_CONFIG.laneCount && allowed.includes(idx)
    );
    for (const cand of candidates) {
      if (this.isLaneClear(vehicle, cand, playerPhysics)) {
        return cand;
      }
    }
    return null;
  }

  isLaneClear(vehicle, laneIdx, playerPhysics) {
    const laneX = HIGHWAY_CONFIG.laneCenters[laneIdx];
    const safeFront = 22;
    const safeBack = 20;

    // Check player car clearance
    if (Math.abs(playerPhysics.x - laneX) < HIGHWAY_CONFIG.laneWidth * 0.68) {
      const dz = vehicle.z - playerPhysics.z; // >0 means player ahead, <0 means player behind
      if (dz > -safeBack && dz < safeFront) return false;
    }

    // Check other traffic vehicles
    for (const other of this.vehicles) {
      if (!other.active || other === vehicle) continue;
      if (
        Math.abs(other.x - laneX) < HIGHWAY_CONFIG.laneWidth * 0.68 ||
        other.targetLaneIndex === laneIdx
      ) {
        const dz = vehicle.z - other.z;
        if (dz > -(safeBack + other.length) && dz < safeFront + other.length) {
          return false;
        }
      }
    }
    return true;
  }

  trySpawnVehicle(playerPhysics) {
    const inactive = this.vehicles.filter((v) => !v.active);
    if (inactive.length === 0) return;

    const v = inactive[Math.floor(Math.random() * inactive.length)];
    const allowed = v.archetype.allowedLanes;
    const lane = allowed[Math.floor(Math.random() * allowed.length)];

    // 78% spawn ahead of player, 22% spawn behind player (so mirrors stay lively with approaching cars!)
    const spawnBehind = Math.random() < 0.22 && playerPhysics.getSpeedKmh() < 135;
    const spawnZ = spawnBehind
      ? playerPhysics.z + (42 + Math.random() * 55)
      : playerPhysics.z - (155 + Math.random() * 160);

    // Ensure clear spawn gap
    const laneX = HIGHWAY_CONFIG.laneCenters[lane];
    for (const other of this.vehicles) {
      if (!other.active) continue;
      if (Math.abs(other.x - laneX) < 2.2 && Math.abs(other.z - spawnZ) < 28) {
        return; // Busy slot, try next tick
      }
    }

    let speedKmh = this.pickSpeedForLane(v.archetype, lane);
    if (spawnBehind) {
      // Ensure car spawning behind is noticeably faster than player so it approaches in mirrors
      speedKmh = Math.max(speedKmh, Math.min(148, playerPhysics.getSpeedKmh() + 24));
    }

    v.spawn(lane, spawnZ, speedKmh / 3.6);
    v.overtakenByPlayer = spawnBehind;
  }

  resolveTrafficToTrafficSeparation() {
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      if (!a.active) continue;
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        if (!b.active) continue;
        const overlapX = (a.width * 0.5 + b.width * 0.5) - Math.abs(a.x - b.x);
        const overlapZ = (a.length * 0.5 + b.length * 0.5 + 0.6) - Math.abs(a.z - b.z);
        if (overlapX > 0 && overlapZ > 0) {
          // Separate rear vehicle behind front vehicle (forward is -Z)
          if (a.z > b.z) {
            a.z += overlapZ;
            a.speed = Math.min(a.speed, b.speed * 0.92);
            a.isBraking = true;
          } else {
            b.z += overlapZ;
            b.speed = Math.min(b.speed, a.speed * 0.92);
            b.isBraking = true;
          }
        }
      }
    }
  }
}
