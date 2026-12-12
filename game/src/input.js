// Mouse and keyboard: click cards/enemies/rooms/buttons, keys 1-7 play or
// pick cards, E ends the turn, S skips the draft, B banks / C carries Embers,
// Enter confirms, R restarts, M mutes.
import { VIEW_W, VIEW_H } from './config.js';

export function attachInput(canvas, handlers) {
  window.addEventListener('keydown', (e) => {
    if (/^Digit[1-9]$/.test(e.code)) handlers.onNumber(Number(e.code.slice(5)) - 1);
    else if (e.code === 'KeyE') handlers.onEndTurn();
    else if (e.code === 'KeyS') handlers.onSkip();
    else if (e.code === 'KeyB') handlers.onEmberChoice('bank');
    else if (e.code === 'KeyC') handlers.onEmberChoice('carry');
    else if (e.code === 'Enter' || e.code === 'Space') handlers.onConfirm();
    else if (e.code === 'KeyR') handlers.onRestart();
    else if (e.code === 'KeyM') handlers.onMute();
    else if (e.code === 'Escape') handlers.onCancel();
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    handlers.onClick((e.clientX - rect.left) / rect.width * VIEW_W,
                     (e.clientY - rect.top) / rect.height * VIEW_H);
  });
}

export function hit(rects, x, y) {
  for (let i = rects.length - 1; i >= 0; i--) {
    const r = rects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
  }
  return null;
}
