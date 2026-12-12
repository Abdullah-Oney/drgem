export const MISSIONS = [
  {
    id: 'warmup_distance',
    title: 'Otoyol Isınma Turu',
    type: 'distance',
    target: 1500, // meters
    reward: 250,
    format: (prog, target) => `${(prog / 1000).toFixed(2)} / ${(target / 1000).toFixed(1)} km`,
  },
  {
    id: 'clean_drive_45',
    title: 'Çarpışmasız Güvenli Sürüş',
    type: 'clean_time',
    target: 45, // seconds
    minSpeedKmh: 55,
    reward: 400,
    format: (prog, target) => `${Math.floor(prog)} / ${target} sn (min 55 km/s)`,
  },
  {
    id: 'overtake_5',
    title: 'Akıcı Sollama Ustası',
    type: 'overtakes',
    target: 5,
    reward: 500,
    format: (prog, target) => `${Math.floor(prog)} / ${target} araç sollandı`,
  },
  {
    id: 'speed_band_cruise',
    title: 'Sabit Hız Kontrolü (90–120 km/s)',
    type: 'speed_band_distance',
    minSpeedKmh: 90,
    maxSpeedKmh: 120,
    target: 1000, // meters
    reward: 600,
    format: (prog, target) => `${Math.floor(prog)} / ${target} m`,
  },
  {
    id: 'lane_discipline',
    title: 'Şerit Disiplini',
    type: 'same_lane_time',
    target: 30, // seconds
    minSpeedKmh: 70,
    reward: 650,
    format: (prog, target) => `${Math.floor(prog)} / ${target} sn (aynı şeritte)`,
  },
  {
    id: 'highway_master',
    title: 'Otoyol Uzmanı',
    type: 'overtakes',
    target: 10,
    reward: 1000,
    format: (prog, target) => `${Math.floor(prog)} / ${target} araç sollandı`,
  },
];

export class MissionManager {
  constructor(onMissionComplete) {
    this.onMissionComplete = onMissionComplete;
    this.missions = MISSIONS;
    this.currentIndex = 0;
    this.progress = 0;
    this.score = 0;
    this.totalOvertakes = 0;
    this.lastLane = 1;
    this.allCompleted = false;
  }

  getCurrentMission() {
    if (this.allCompleted) {
      return {
        indexLabel: 'SERBEST MOD',
        title: 'Tüm Görevler Tamamlandı',
        progressPercent: 100,
        detail: `Toplam Sollama: ${this.totalOvertakes}`,
        score: this.score,
      };
    }
    const m = this.missions[this.currentIndex];
    const pct = Math.max(0, Math.min(100, (this.progress / m.target) * 100));
    return {
      indexLabel: `GÖREV ${this.currentIndex + 1}/${this.missions.length}`,
      title: m.title,
      progressPercent: pct,
      detail: m.format(Math.min(this.progress, m.target), m.target),
      score: this.score,
    };
  }

  onCollision() {
    if (this.allCompleted) return;
    const m = this.missions[this.currentIndex];
    if (m.type === 'clean_time') {
      this.progress = 0;
    }
  }

  update(dt, physics, overtakesThisFrame) {
    if (overtakesThisFrame > 0) {
      this.totalOvertakes += overtakesThisFrame;
      this.score += overtakesThisFrame * 50;
    }

    if (this.allCompleted) return;

    const m = this.missions[this.currentIndex];
    const speedKmh = physics.getSpeedKmh();
    const stepMeters = physics.speed * dt;
    const laneIdx = physics.getCurrentLaneIndex();

    switch (m.type) {
      case 'distance':
        this.progress += stepMeters;
        break;
      case 'clean_time':
        if (speedKmh >= (m.minSpeedKmh || 50)) {
          this.progress += dt;
        }
        break;
      case 'overtakes':
        this.progress += overtakesThisFrame;
        break;
      case 'speed_band_distance':
        if (speedKmh >= m.minSpeedKmh && speedKmh <= m.maxSpeedKmh) {
          this.progress += stepMeters;
        }
        break;
      case 'same_lane_time':
        if (laneIdx === this.lastLane && speedKmh >= (m.minSpeedKmh || 65)) {
          this.progress += dt;
        } else if (laneIdx !== this.lastLane) {
          this.progress = 0;
        }
        break;
      default:
        break;
    }

    this.lastLane = laneIdx;

    if (this.progress >= m.target) {
      this.score += m.reward;
      const completed = m;
      this.currentIndex++;
      this.progress = 0;
      if (this.currentIndex >= this.missions.length) {
        this.allCompleted = true;
      }
      this.onMissionComplete?.(completed);
    }
  }
}
