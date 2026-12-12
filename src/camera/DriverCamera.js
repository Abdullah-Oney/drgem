import * as THREE from 'three';

/**
 * First-person driver's seat camera mounted inside the cockpit.
 * Adds subtle, natural inertial reactions to acceleration, braking, steering,
 * road texture, shoulder rumble strips, and damped collision impacts.
 */
export class DriverCamera {
  constructor(fov = 68, aspect = window.innerWidth / window.innerHeight) {
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.08, 650);
    // Natural driver eye position in playerCar.chassisGroup local coordinates
    this.basePos = new THREE.Vector3(-0.35, 1.185, 0.22);
    this.basePitch = -0.045;

    this.currentOffset = new THREE.Vector3();
    this.currentPitch = 0;
    this.currentRoll = 0;

    this.shakeIntensity = 0;
    this.shakeTime = 0;
    this.roadPhase = 0;
  }

  attachTo(parentGroup) {
    parentGroup.add(this.camera);
    this.camera.position.copy(this.basePos);
  }

  setFov(fov) {
    const clamped = Math.max(55, Math.min(85, Number(fov) || 68));
    if (this.camera.fov !== clamped) {
      this.camera.fov = clamped;
      this.camera.updateProjectionMatrix();
    }
  }

  setAspect(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  addImpactShake(intensity) {
    this.shakeIntensity = Math.min(1.0, Math.max(this.shakeIntensity, intensity));
  }

  update(dt, physics) {
    const safeDt = Math.min(dt, 0.05);
    const speedKmh = physics.getSpeedKmh();

    // Subtle inertial head shift: leans slightly back on accel (+z), forward on braking (-z)
    const targetZ = Math.max(-0.045, Math.min(0.035, physics.longitudinalAccel * 0.0038));
    const targetX = Math.max(-0.032, Math.min(0.032, -physics.lateralAccel * 0.0024));
    const targetY = Math.max(-0.015, Math.min(0.012, -Math.abs(physics.longitudinalAccel) * 0.0008));

    const smooth = Math.min(1, safeDt * 7.5);
    this.currentOffset.x += (targetX - this.currentOffset.x) * smooth;
    this.currentOffset.y += (targetY - this.currentOffset.y) * smooth;
    this.currentOffset.z += (targetZ - this.currentOffset.z) * smooth;

    // Subtle head pitch on braking/accel & roll on turns
    const targetPitch = this.basePitch + Math.max(-0.025, Math.min(0.018, physics.longitudinalAccel * 0.0018));
    const targetRoll = Math.max(-0.022, Math.min(0.022, physics.lateralAccel * 0.0015));

    this.currentPitch += (targetPitch - this.currentPitch) * smooth;
    this.currentRoll += (targetRoll - this.currentRoll) * smooth;

    // Micro road vibration scaled smoothly by speed + rumble strip vibration
    this.roadPhase += safeDt * (10 + speedKmh * 0.35);
    const speedVib = Math.min(1, speedKmh / 160) * 0.0018;
    const rumbleVib = physics.onRumbleStrip ? 0.0065 : 0;
    const roadY = Math.sin(this.roadPhase * 2.1) * (speedVib + rumbleVib);
    const roadX = Math.cos(this.roadPhase * 1.4) * (speedVib * 0.6 + rumbleVib * 0.7);

    // Controlled damped collision shake
    let shakeX = 0;
    let shakeY = 0;
    let shakeRoll = 0;
    if (this.shakeIntensity > 0.005) {
      this.shakeTime += safeDt * 58;
      const amp = this.shakeIntensity * 0.032;
      shakeX = Math.sin(this.shakeTime * 1.3) * amp;
      shakeY = Math.cos(this.shakeTime * 1.9) * amp * 0.8;
      shakeRoll = Math.sin(this.shakeTime * 1.1) * this.shakeIntensity * 0.026;
      this.shakeIntensity *= Math.exp(-9.5 * safeDt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(
      this.basePos.x + this.currentOffset.x + roadX + shakeX,
      this.basePos.y + this.currentOffset.y + roadY + shakeY,
      this.basePos.z + this.currentOffset.z
    );

    this.camera.rotation.set(this.currentPitch, 0, this.currentRoll + shakeRoll);
  }
}
