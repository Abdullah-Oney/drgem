import assert from 'node:assert/strict';
import { VehiclePhysics } from '../src/physics/VehiclePhysics.js';
import { CollisionSystem } from '../src/physics/CollisionSystem.js';
import { MissionManager } from '../src/missions/MissionManager.js';
import { HIGHWAY_CONFIG } from '../src/game/Config.js';

console.log('=== Highway Drive Pro — Otomatik Sistem Testleri ===');

// Test 1: Acceleration & Natural Coasting
{
  const phys = new VehiclePhysics();
  const initialSpeed = phys.getSpeedKmh();
  for (let i = 0; i < 120; i++) {
    phys.update(0.016, { throttle: 1, brake: 0, steer: 0, handbrake: false }, {});
  }
  const accelSpeed = phys.getSpeedKmh();
  assert.ok(accelSpeed > initialSpeed + 25, `Araç hızlanmalı (${initialSpeed} -> ${accelSpeed})`);

  // Release throttle: must coast gradually, NOT stop abruptly
  for (let i = 0; i < 60; i++) {
    phys.update(0.016, { throttle: 0, brake: 0, steer: 0, handbrake: false }, {});
  }
  const coastSpeed = phys.getSpeedKmh();
  assert.ok(coastSpeed < accelSpeed && coastSpeed > accelSpeed * 0.6, 'Gaz bırakınca araç doğal süzülmeli');
  console.log('[OK] 1. Gaz ve doğal süzülme fiziği doğrulandı.');
}

// Test 2: Progressive Braking
{
  const phys = new VehiclePhysics();
  phys.speed = 35; // 126 km/h
  for (let i = 0; i < 100; i++) {
    phys.update(0.016, { throttle: 0, brake: 1, steer: 0, handbrake: false }, {});
  }
  assert.ok(phys.getSpeedKmh() < 75, 'Fren aracı belirgin şekilde yavaşlatmalı');
  console.log('[OK] 2. Kademeli frenleme fiziği doğrulandı.');
}

// Test 3: Steering Direction & Self-Centering
{
  const phys = new VehiclePhysics();
  const startX = phys.x;
  for (let i = 0; i < 60; i++) {
    phys.update(0.016, { throttle: 0.4, brake: 0, steer: 1, handbrake: false }, {});
  }
  assert.ok(phys.x > startX + 0.5, 'Sağa direksiyon aracı +X yönüne taşımalı');
  assert.ok(phys.steerNormalized > 0.3, 'Direksiyon açısı pozitif olmalı');

  for (let i = 0; i < 120; i++) {
    phys.update(0.016, { throttle: 0.4, brake: 0, steer: 0, handbrake: false }, {});
  }
  assert.ok(Math.abs(phys.steerNormalized) < 0.05, 'Bırakılan direksiyon merkeze dönmeli');
  console.log('[OK] 3. Direksiyon yönlendirmesi ve merkezleme doğrulandı.');
}

// Test 4: Physical Non-Penetration Collision Resolution
{
  const phys = new VehiclePhysics();
  phys.x = 0;
  phys.z = 0;
  phys.speed = 34;

  const mockTraffic = [
    {
      id: 99,
      active: true,
      x: 0,
      z: -3.0, // Overlapping ahead of player
      vx: 0,
      speed: 20,
      width: 1.9,
      length: 4.5,
      onImpact(dvx, ds) {
        this.vx += dvx;
        this.speed += ds;
      },
    },
  ];

  const col = new CollisionSystem();
  const events = col.resolve(0.016, phys, mockTraffic);
  assert.ok(events.length === 1 && events[0].type === 'vehicle', 'Araç çarpışması algılanmalı');
  assert.ok(phys.damage > 0, 'Çarpışma hasar hesaplamalı');
  assert.ok(phys.speed < 34, 'Önden çarpışma sonrası hız düşmeli');
  assert.ok(Math.abs(phys.z - mockTraffic[0].z) >= 4.2, 'Araçlar birbirinin içinden geçmemeli');
  console.log('[OK] 4. Fiziksel çarpışma ve ayrıştırma (non-penetration) doğrulandı.');
}

// Test 5: Guardrail Boundary Clamping
{
  const phys = new VehiclePhysics();
  phys.x = HIGHWAY_CONFIG.minDriveX - 0.5;
  const col = new CollisionSystem();
  const events = col.resolve(0.016, phys, []);
  assert.ok(phys.x >= HIGHWAY_CONFIG.minDriveX, 'Sol bariyer aracı yolda tutmalı');
  assert.ok(events.length === 1 && events[0].type === 'barrier', 'Bariyer çarpışması raporlanmalı');
  console.log('[OK] 5. Bariyer çarpışma ve sınır kontrolü doğrulandı.');
}

// Test 6: Mission Progress & Completion
{
  let completed = null;
  const missions = new MissionManager((m) => (completed = m));
  const phys = new VehiclePhysics();
  phys.speed = 40;
  for (let i = 0; i < 40; i++) {
    missions.update(1.0, phys, 0);
  }
  assert.ok(completed !== null && completed.id === 'warmup_distance', 'İlk mesafe görevi tamamlanmalı');
  assert.ok(missions.score >= 250, 'Görev ödül puanı eklenmeli');
  console.log('[OK] 6. Modüler görev ve puan sistemi doğrulandı.');
}

console.log('=== TÜM TESTLER BAŞARIYLA GEÇTİ ===');
