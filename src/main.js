import { GameEngine } from './game/GameEngine.js';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const startOverlay = document.getElementById('start-overlay');
  const loadingArea = document.getElementById('loading-area');
  const loadingFill = document.getElementById('loading-bar-fill');
  const loadingStatus = document.getElementById('loading-status');
  const startBtn = document.getElementById('btn-start-drive');

  const updateProgress = (pct, text) => {
    if (loadingFill) loadingFill.style.width = `${pct}%`;
    if (loadingStatus) loadingStatus.textContent = text;
  };

  try {
    const engine = new GameEngine(canvas);
    await engine.initialize(updateProgress);

    // Reveal instant-drive start button (required by browser audio autoplay policies)
    loadingArea?.classList.add('hidden');
    startBtn?.classList.remove('hidden');

    const launchDrive = () => {
      startOverlay?.classList.add('hidden');
      engine.start();
    };

    startBtn?.addEventListener('click', launchDrive, { once: true });

    // Also allow pressing Enter or Space on desktop to jump right in
    const onEnterStart = (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        window.removeEventListener('keydown', onEnterStart);
        launchDrive();
      }
    };
    window.addEventListener('keydown', onEnterStart);
  } catch (err) {
    console.error('[Highway Drive Pro] Başlatma hatası:', err);
    if (loadingStatus) {
      loadingStatus.textContent =
        'WebGL başlatılamadı. Lütfen güncel bir tarayıcı (Chrome/Edge/Safari/Firefox) ve yerel HTTP sunucusu kullandığınızdan emin olun.';
      loadingStatus.style.color = '#fca5a5';
    }
  }
}

bootstrap();
