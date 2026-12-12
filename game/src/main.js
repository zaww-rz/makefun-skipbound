// SKIPBOUND entry point: canvas scaling, screen flow, click routing.
// Rules live in world.js, cards in cards.js, foes in enemies.js.
import { VIEW_W, VIEW_H } from './config.js';
import { createRun, enterNode, playCard, endTurn, takeRewardCard, setEmberChoice,
         restHeal, restUpgrade, buyShopCard, buyShopHeal, buyShopRelic,
         resolveEvent } from './world.js';
import { CARDS } from './cards.js';
import { layoutFor, drawCombat, drawMap, drawReward, drawRest, drawShop,
         drawEvent, drawTitle, drawEnd } from './render.js';
import { attachInput, hit } from './input.js';
import { ensureAudio, playSound } from './audio.js';
import { shotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = Math.round(VIEW_W * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(VIEW_H * scale * (window.devicePixelRatio || 1));
  canvas.style.width = Math.round(VIEW_W * scale) + 'px';
  canvas.style.height = Math.round(VIEW_H * scale) + 'px';
  canvas.style.margin = Math.round((window.innerHeight - VIEW_H * scale) / 2) + 'px auto';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 100000);
let run = params.get('shot') ? shotScene(params.get('shot'), seed) : createRun(seed);
run.muted = false;
const frozen = Boolean(params.get('shot'));

function announce(t) { status.textContent = t; }
function sound(event) { if (event) playSound(event, run.muted); }

function tryPlayCard(index) {
  const c = run.combat;
  const entry = c.hand[index];
  if (!entry) return;
  const card = CARDS[entry.id];
  const alive = c.enemies.filter(e => e.hp > 0);
  if (card.target === 'enemy' && alive.length > 1 && c.selected !== index) {
    c.selected = index; // now click an enemy
    announce(card.name + ' selected. Choose a target.');
    return;
  }
  sound(playCard(run, index, c.enemies.indexOf(alive[0])));
}

function confirm() {
  ensureAudio();
  if (run.screen === 'title') { run.screen = 'map'; announce('Choose a room.'); }
  else if (run.screen === 'victory' || run.screen === 'dead') restart();
}
function restart() {
  const muted = run.muted;
  run = createRun((Date.now() % 100000) + 1);
  run.muted = muted;
  run.screen = 'map';
  announce('New run. Choose a room.');
}
function skipDraft() {
  if (run.screen !== 'reward') return;
  const result = takeRewardCard(run, -1);
  sound('coin');
  announce('Skipped the draft. ' + (result ? run.message : ''));
}

attachInput(canvas, {
  onNumber(i) {
    ensureAudio();
    if (run.screen === 'combat') tryPlayCard(i);
    else if (run.screen === 'reward' && run.reward.choices[i]) { sound('coin'); takeRewardCard(run, i); }
    else if (run.screen === 'shop' && run.shop.cards[i]) { if (buyShopCard(run, i)) sound('coin'); }
  },
  onEndTurn() {
    ensureAudio();
    if (run.screen === 'combat') sound(endTurn(run));
  },
  onSkip() { ensureAudio(); skipDraft(); },
  onEmberChoice(choice) {
    ensureAudio();
    if (run.screen === 'reward') {
      setEmberChoice(run, choice);
      announce(choice === 'bank' ? 'Embers will be banked for healing.'
                                 : 'Embers will be carried for power.');
    }
  },
  onConfirm: confirm,
  onRestart() { ensureAudio(); restart(); },
  onMute() { run.muted = !run.muted; announce(run.muted ? 'Sound off' : 'Sound on'); },
  onCancel() { if (run.screen === 'combat') run.combat.selected = -1; },
  onClick(x, y) {
    ensureAudio();
    if (run.screen === 'title' || run.screen === 'victory' || run.screen === 'dead') { confirm(); return; }
    const L = layoutFor(run);
    const button = hit(L.buttons, x, y);
    if (button) {
      if (button.id === 'endturn') sound(endTurn(run));
      else if (button.id === 'skip') skipDraft();
      else if (button.id === 'bank') setEmberChoice(run, 'bank');
      else if (button.id === 'carry') setEmberChoice(run, 'carry');
      else if (button.id === 'heal') restHeal(run);
      else if (button.id === 'upgrade') restUpgrade(run);
      else if (button.id === 'shopheal') { if (buyShopHeal(run)) sound('coin'); }
      else if (button.id === 'shoprelic') { if (buyShopRelic(run)) sound('coin'); }
      else if (button.id === 'leave') run.screen = 'map';
      else if (button.id === 'eventa') resolveEvent(run, 'a');
      else if (button.id === 'eventb') resolveEvent(run, 'b');
      return;
    }
    if (run.screen === 'combat') {
      const card = hit(L.cards, x, y);
      if (card) { tryPlayCard(card.index); return; }
      const enemy = hit(L.enemies, x, y);
      if (enemy && run.combat.selected >= 0) {
        sound(playCard(run, run.combat.selected, enemy.index));
      }
      return;
    }
    if (run.screen === 'map') {
      const node = hit(L.nodes, x, y);
      if (node && node.reachable) { run.message = ''; enterNode(run, node.node); }
      return;
    }
    if (run.screen === 'reward') {
      const card = hit(L.cards, x, y);
      if (card) { sound('coin'); takeRewardCard(run, card.index); }
      return;
    }
    if (run.screen === 'shop') {
      const card = hit(L.cards, x, y);
      if (card && buyShopCard(run, card.index)) sound('coin');
    }
  },
});

function frame(now) {
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
  const t = frozen ? 1000 : now;
  if (run.screen === 'title') drawTitle(ctx, run, t);
  else if (run.screen === 'map') drawMap(ctx, run, t);
  else if (run.screen === 'combat') {
    run.combat.floaters = run.combat.floaters.filter(f => t - f.born < 1100 || frozen);
    run.combat.particles = run.combat.particles.filter(p => t - p.born < p.life || frozen);
    drawCombat(ctx, run, t);
  }
  else if (run.screen === 'reward') drawReward(ctx, run, t);
  else if (run.screen === 'rest') drawRest(ctx, run, t);
  else if (run.screen === 'shop') drawShop(ctx, run, t);
  else if (run.screen === 'event') drawEvent(ctx, run, t);
  else drawEnd(ctx, run, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
