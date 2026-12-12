import { HIGHWAY_CONFIG, PLAYER_CAR_SPEC } from '../game/Config.js';

export class VehiclePhysics {
  constructor(spec = PLAYER_CAR_SPEC) {
    this.spec = { ...spec };
    this.reset();
  }

  reset() {
    this.x = HIGHWAY_CONFIG.laneCenters[1]; // Start in middle lane
    this.z = 0;
    this.speed = 16.5; // Start cruising gently (~60 km/h) so driving feels immediate
    this.vx = 0;
    this.vz = -this.speed;
    this.yaw = 0; // Radians: 0 = straight -Z, >0 = left, <0 = right
    this.yawRate = 0;

    // Normalized steering wheel state [-1 (left) .. +1 (right)]
    this.steerNormalized = 0;
    this.wheelSteerAngle = 0;

    // Smoothed pedal states [0..1]
    this.throttle = 0;
    this.brake = 0;
    this.handbrake = 0;

    // Powertrain
    this.gear = 3; // 1..6
    this.rpm = 2200;
    this.shiftCooldown = 0;
    this.fuel = this.spec.fuelCapacityLiters;
    this.odometerKm = 1248.4; // Realistic starting odometer
    this.tripDistanceMeters = 0;

    // Weight transfer & feedback states (used by camera, chassis, audio)
    this.longitudinalAccel = 0; // m/s^2
    this.lateralAccel = 0; // m/s^2
    this.pitch = 0; // radians (+ nose up, - nose down)
    this.roll = 0; // radians
    this.slipRatio = 0; // 0..1 tire slip intensity
    this.onRumbleStrip = false;
    this.damage = 0; // 0..100
    this.isWrecked = false;
  }

  getSpeedKmh() {
    return Math.max(0, this.speed * 3.6);
  }

  getGearLabel() {
    if (this.speed < 0.25 && this.throttle < 0.05) return 'D1';
    return `D${this.gear}`;
  }

  getFuelPercent() {
    return Math.max(0, Math.min(100, (this.fuel / this.spec.fuelCapacityLiters) * 100));
  }

  getCurrentLaneIndex() {
    let bestIdx = 1;
    let bestDist = Infinity;
    for (let i = 0; i < HIGHWAY_CONFIG.laneCenters.length; i++) {
      const d = Math.abs(this.x - HIGHWAY_CONFIG.laneCenters[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  /**
   * Advances vehicle physics by dt seconds.
   * @param {number} dt Delta time in seconds (clamped for stability)
   * @param {{ throttle: number, brake: number, steer: number, handbrake: boolean }} input
   * @param {{ steeringSensitivity: number, steeringReturnSpeed: number, gasSensitivity: number, brakeSensitivity: number }} tuning
   */
  update(dt, input, tuning) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    if (this.isWrecked) {
      this.speed = Math.max(0, this.speed - 12 * safeDt);
      this.rpm += (this.spec.idleRpm - this.rpm) * Math.min(1, safeDt * 5);
      this.throttle = 0;
      this.brake = 1;
      return;
    }

    const gasSens = tuning?.gasSensitivity ?? 1.0;
    const brakeSens = tuning?.brakeSensitivity ?? 1.0;
    const steerSens = tuning?.steeringSensitivity ?? 1.0;
    const steerReturn = tuning?.steeringReturnSpeed ?? 1.0;

    // 1. Progressive pedal response (allows partial gas/brake feel even on keyboard)
    const targetThrottle = Math.max(0, Math.min(1, input.throttle));
    const targetBrake = Math.max(0, Math.min(1, input.brake));
    const throttleRate = targetThrottle > this.throttle ? 4.2 * gasSens : 6.0;
    const brakeRate = targetBrake > this.brake ? 5.2 * brakeSens : 7.5;

    this.throttle += (targetThrottle - this.throttle) * Math.min(1, throttleRate * safeDt);
    this.brake += (targetBrake - this.brake) * Math.min(1, brakeRate * safeDt);
    this.handbrake = input.handbrake ? 1 : 0;

    // Out-of-fuel limp power reduction
    const fuelFactor = this.fuel > 0.05 ? 1.0 : 0.15;
    // Engine damage slightly reduces peak torque above 55% damage
    const damagePowerFactor = this.damage > 55 ? Math.max(0.55, 1 - (this.damage - 55) * 0.008) : 1.0;

    // 2. Steering dynamics with speed sensitivity + natural self-centering caster
    const speedKmh = this.getSpeedKmh();
    const rawSteer = Math.max(-1, Math.min(1, input.steer));

    if (Math.abs(rawSteer) > 0.01) {
      // Responsive turn-in scaled by user sensitivity
      const turnRate = (3.4 + 1.1 * Math.min(1, speedKmh / 60)) * steerSens;
      const diff = rawSteer - this.steerNormalized;
      this.steerNormalized += diff * Math.min(1, turnRate * safeDt);
    } else {
      // Self-centering torque increases with vehicle speed
      const casterStrength = (2.6 + Math.min(4.8, speedKmh * 0.032)) * steerReturn;
      this.steerNormalized *= Math.exp(-casterStrength * safeDt);
      if (Math.abs(this.steerNormalized) < 0.002) this.steerNormalized = 0;
    }
    this.steerNormalized = Math.max(-1, Math.min(1, this.steerNormalized));

    // Speed-sensitive steering attenuation so highway speeds stay precise & controllable
    const speedAttenuation = 1 / (1 + Math.pow(speedKmh / 82, 1.45));
    const effectiveMaxSteer = this.spec.maxSteerAngleRad * (0.22 + 0.78 * speedAttenuation);
    this.wheelSteerAngle = this.steerNormalized * effectiveMaxSteer;

    // 3. Automatic 6-Speed Gearbox & Torque Curve
    if (this.shiftCooldown > 0) this.shiftCooldown -= safeDt;
    const gearRatio = this.spec.gearRatios[this.gear - 1];
    const wheelRps = this.speed / (2 * Math.PI * this.spec.wheelRadius);
    const drivenRpm = wheelRps * 60 * gearRatio * this.spec.finalDrive;
    const targetRpm = Math.max(
      this.spec.idleRpm + this.throttle * 650,
      Math.min(this.spec.maxRpm, drivenRpm)
    );
    this.rpm += (targetRpm - this.rpm) * Math.min(1, 10 * safeDt);

    // Upshift / Downshift logic
    if (this.shiftCooldown <= 0) {
      const upshiftRpm = 4200 + this.throttle * 2100;
      const downshiftRpm = 2100 + this.throttle * 650;
      if (this.rpm > upshiftRpm && this.gear < this.spec.gearRatios.length) {
        this.gear += 1;
        this.shiftCooldown = 0.35;
      } else if (this.rpm < downshiftRpm && this.gear > 1) {
        this.gear -= 1;
        this.shiftCooldown = 0.25;
      }
    }

    // Torque curve peaks around 4200 RPM
    const rpmNorm = Math.max(0, Math.min(1, (this.rpm - 800) / (this.spec.redlineRpm - 800)));
    const torqueCurve = 0.62 + 0.58 * Math.sin(rpmNorm * Math.PI * 0.85);
    const gearMultiplier = gearRatio / this.spec.gearRatios[2];

    const engineForce =
      this.throttle *
      this.spec.maxEngineForce *
      torqueCurve *
      Math.min(1.65, gearMultiplier) *
      fuelFactor *
      damagePowerFactor;

    // Aerodynamic drag + rolling resistance + engine braking when off throttle
    const aeroDrag =
      0.5 *
      this.spec.airDensity *
      this.spec.dragCoeff *
      this.spec.frontalArea *
      this.speed *
      this.speed;
    const rollingDrag = this.spec.rollingResistance * this.spec.mass * 9.81 * (this.speed > 0.1 ? 1 : 0);
    const engineBrakeDrag =
      this.throttle < 0.05 && this.speed > 0.5
        ? (180 + this.rpm * 0.085) * (gearRatio * 0.5)
        : 0;

    // Braking force (progressive curve so light tap != emergency lockup)
    const progressiveBrake = Math.pow(this.brake, 1.25);
    const serviceBrakeForce = progressiveBrake * this.spec.maxBrakeForce * (this.speed > 0.05 ? 1 : 0);
    const handbrakeForce = this.handbrake * this.spec.handbrakeForce * (this.speed > 0.05 ? 1 : 0);

    // Total longitudinal acceleration
    const netForce = engineForce - aeroDrag - rollingDrag - engineBrakeDrag - serviceBrakeForce - handbrakeForce;
    const prevSpeed = this.speed;
    const accel = netForce / this.spec.mass;
    const maxSpeedMs = this.spec.maxSpeedKmh / 3.6;

    this.speed = Math.max(0, Math.min(maxSpeedMs, this.speed + accel * safeDt));
    this.longitudinalAccel = (this.speed - prevSpeed) / safeDt;

    // 4. Lateral Bicycle Model + Stability / Slip Dynamics
    // Remember coordinate convention: +yaw turns LEFT (-X), -yaw turns RIGHT (+X).
    // steerNormalized > 0 means RIGHT, so targetYawRate is NEGATIVE.
    const bicycleYawRate =
      -(this.speed / this.spec.wheelbase) * Math.tan(this.wheelSteerAngle) * 1.45;

    // Sudden hard braking + hard steering slightly unsettles yaw stability
    const instabilityBoost =
      1 + (this.handbrake * 0.45 + (this.brake > 0.75 && speedKmh > 90 ? 0.18 : 0));

    // Gently keep heading aligned with highway when steering wheel is centered
    const highwayAlignTorque = Math.abs(this.steerNormalized) < 0.08 ? -this.yaw * 3.8 : -this.yaw * 0.65;
    const desiredYawRate = bicycleYawRate * instabilityBoost + highwayAlignTorque;

    this.yawRate += (desiredYawRate - this.yawRate) * Math.min(1, 9.5 * safeDt);
    this.yaw += this.yawRate * safeDt;
    // Clamp heading so player never turns backwards on one-way highway
    const maxYaw = 0.42;
    if (this.yaw > maxYaw) {
      this.yaw = maxYaw;
      this.yawRate = Math.min(0, this.yawRate);
    } else if (this.yaw < -maxYaw) {
      this.yaw = -maxYaw;
      this.yawRate = Math.max(0, this.yawRate);
    }

    // Compute world velocity components
    this.vx = -Math.sin(this.yaw) * this.speed;
    this.vz = -Math.cos(this.yaw) * this.speed;

    this.x += this.vx * safeDt;
    this.z += this.vz * safeDt;

    // Track distance & fuel consumption
    const stepDist = this.speed * safeDt;
    this.tripDistanceMeters += stepDist;
    this.odometerKm += stepDist / 1000;

    // Realistic gentle fuel burn (~8-14 L/100km scaled slightly for noticeable gauge movement)
    const litersPerSecond = (0.0004 + this.throttle * 0.0038 + (this.rpm / 7000) * 0.0018);
    this.fuel = Math.max(0, this.fuel - litersPerSecond * safeDt);

    // 5. Lateral G, Tire Slip, Weight Transfer (Pitch & Roll)
    this.lateralAccel = this.speed * -this.yawRate; // m/s^2 (+ right, - left)
    const lateralSlip = Math.max(0, (Math.abs(this.lateralAccel) - 5.8) / 7.0);
    const brakeSlip = (this.brake > 0.85 && speedKmh > 55) ? (this.brake - 0.8) * 2.5 : 0;
    const handbrakeSlip = this.handbrake && speedKmh > 20 ? 0.85 : 0;
    this.slipRatio = Math.min(1, Math.max(lateralSlip, brakeSlip, handbrakeSlip));

    // Pitch: nose dips on braking (negative), lifts slightly on acceleration (positive)
    const targetPitch = Math.max(-0.042, Math.min(0.028, this.longitudinalAccel * 0.0032));
    this.pitch += (targetPitch - this.pitch) * Math.min(1, 8 * safeDt);

    // Roll: chassis leans opposite to turn direction
    const targetRoll = Math.max(-0.055, Math.min(0.055, this.lateralAccel * 0.0042));
    this.roll += (targetRoll - this.roll) * Math.min(1, 7.5 * safeDt);

    // Detect right/left shoulder rumble strips
    this.onRumbleStrip =
      this.speed > 5 &&
      (this.x > HIGHWAY_CONFIG.rightShoulderX + 0.1 || this.x < HIGHWAY_CONFIG.leftShoulderX - 0.05);
  }

  applyCollisionImpulse(deltaVx, deltaSpeed, yawKick, damageAmount) {
    this.speed = Math.max(0, this.speed + deltaSpeed);
    this.x += deltaVx;
    this.yaw = Math.max(-0.4, Math.min(0.4, this.yaw + yawKick));
    this.yawRate += yawKick * 3.0;
    this.damage = Math.min(100, this.damage + damageAmount);
    if (this.damage >= 100) {
      this.isWrecked = true;
    }
  }

  repair() {
    this.damage = 0;
    this.isWrecked = false;
    this.fuel = this.spec.fuelCapacityLiters;
    this.yaw = 0;
    this.yawRate = 0;
    this.steerNormalized = 0;
    this.speed = 14;
    this.x = HIGHWAY_CONFIG.laneCenters[1];
  }
}
