// All drawing plus the shared layout: input hit-tests the same rectangles
// this file draws, so what you see is exactly what you can click.
// Layered backdrop (sky gradient, moon, two mountain ridges, towers, textured
// ground), a hero who out-scales every foe, per-foe silhouettes, big intent
// banners, particle juice and floating numbers.
import { VIEW_W, VIEW_H, COLORS, MAP_ROWS, SKIP_EMBERS } from './config.js';
import { CARDS, RELICS, cardName, cardText } from './cards.js';
import { ENEMY_TYPES, intentLabel } from './enemies.js';
import { NODE_LABEL, reachableNodes, bankHealPerEmber, skipGold } from './world.js';

const FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function outlinedText(ctx, str, x, y, size, color) {
  ctx.font = '900 ' + size + 'px ' + FONT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 6); ctx.strokeStyle = 'rgba(20,8,4,0.9)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function wrapText(ctx, str, x, y, maxW, size, color, lineH = 24) {
  ctx.font = '600 ' + size + 'px ' + FONT;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color, 'center', 600);
      line = ''; yy += lineH;
    }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color, 'center', 600);
  return yy;
}

/** Layered ember-valley backdrop: never one flat colour. */
export function drawBackdrop(ctx, now) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#241430'); sky.addColorStop(0.45, '#4a1f2b');
  sky.addColorStop(0.75, '#7a3324'); sky.addColorStop(1, '#2a140d');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // stars / ash motes high up
  for (let i = 0; i < 70; i++) {
    const x = (i * 197) % VIEW_W, y = (i * 89) % 300;
    ctx.fillStyle = 'rgba(255,240,214,' + (0.25 + (i % 4) * 0.16) + ')';
    ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 2.2 : 1.3, 0, Math.PI * 2); ctx.fill();
  }
  // ember moon with glow
  const glow = ctx.createRadialGradient(1080, 128, 10, 1080, 128, 190);
  glow.addColorStop(0, 'rgba(255,183,3,0.55)'); glow.addColorStop(1, 'rgba(255,183,3,0)');
  ctx.fillStyle = glow; ctx.fillRect(860, 0, 420, 360);
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(1080, 128, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4b95c'; ctx.beginPath(); ctx.arc(1062, 112, 10, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1100, 146, 7, 0, Math.PI * 2); ctx.fill();
  // far ridge (parallax layer 1)
  ctx.fillStyle = '#3a2138';
  ctx.beginPath(); ctx.moveTo(0, 470);
  const far = [90, 300, 210, 360, 150, 300, 240, 390, 180, 320, 260, 380, 200];
  far.forEach((h, i) => ctx.lineTo(i * (VIEW_W / (far.length - 1)), 470 - h * 0.62));
  ctx.lineTo(VIEW_W, 470); ctx.closePath(); ctx.fill();
  // ruined towers on the far ridge
  ctx.fillStyle = '#2c1830';
  for (const [tx, th] of [[150, 150], [520, 190], [880, 130], [1180, 170]]) {
    ctx.fillRect(tx, 470 - th, 44, th);
    ctx.beginPath(); ctx.moveTo(tx - 6, 470 - th); ctx.lineTo(tx + 22, 470 - th - 34);
    ctx.lineTo(tx + 50, 470 - th); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb703'; ctx.fillRect(tx + 16, 470 - th + 34, 11, 15);
    ctx.fillStyle = '#2c1830';
  }
  // near ridge (parallax layer 2)
  ctx.fillStyle = '#241318';
  ctx.beginPath(); ctx.moveTo(0, 560);
  const near = [60, 150, 90, 190, 110, 170, 80, 160, 100, 180, 90, 140, 70];
  near.forEach((h, i) => ctx.lineTo(i * (VIEW_W / (near.length - 1)), 560 - h * 0.55));
  ctx.lineTo(VIEW_W, 560); ctx.closePath(); ctx.fill();
  // textured ground: gradient + stones + glowing cracks
  const ground = ctx.createLinearGradient(0, 462, 0, VIEW_H);
  ground.addColorStop(0, '#3a2015'); ground.addColorStop(1, '#1c0f0a');
  ctx.fillStyle = ground; ctx.fillRect(0, 462, VIEW_W, VIEW_H - 462);
  for (let i = 0; i < 90; i++) {
    const x = (i * 151) % VIEW_W, y = 478 + ((i * 67) % 300);
    ctx.fillStyle = i % 6 === 0 ? 'rgba(255,140,66,0.5)' : 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y, 6 + (i % 5) * 4, 3 + (i % 3) * 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,120,40,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    let x = 90 + i * 180, y = 585 + (i % 3) * 55;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) { x += 34; y += (s % 2 ? -9 : 11); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  // drifting embers
  for (let i = 0; i < 42; i++) {
    const x = (i * 173 + Math.floor(now / 60) * (1 + i % 3)) % VIEW_W;
    const y = 560 - ((i * 97 + Math.floor(now / 34) * (1 + i % 3)) % 470);
    ctx.fillStyle = 'rgba(255,150,60,' + (0.18 + (i % 5) * 0.09) + ')';
    ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  // vignette
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 380, VIEW_W / 2, VIEW_H / 2, 860);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function layoutFor(run) {
  const L = { cards: [], enemies: [], buttons: [], nodes: [] };
  if (run.screen === 'combat') {
    const c = run.combat;
    const n = c.hand.length, cw = n > 6 ? 128 : (n > 5 ? 140 : 158), ch = 218;
    const totalW = Math.min(n * (cw + 12), 920);
    const startX = VIEW_W / 2 - totalW / 2 + 40;
    c.hand.forEach((entry, i) => {
      const x = n <= 5 ? startX + i * (cw + 12)
        : startX + i * (totalW - cw) / Math.max(1, n - 1);
      L.cards.push({ x, y: VIEW_H - ch - 18 - (c.selected === i ? 26 : 0), w: cw, h: ch, index: i });
    });
    c.enemies.forEach((e, i) => {
      L.enemies.push({ x: 700 + i * 240, y: 168, w: 210, h: 270, index: i });
    });
    L.buttons.push({ id: 'endturn', x: VIEW_W - 142, y: VIEW_H - 128, w: 130, h: 62, label: 'END TURN ▸', fontSize: 17 });
  }
  if (run.screen === 'map') {
    const reach = new Set(reachableNodes(run).map(n => n.row + ',' + n.col));
    run.map.forEach((row, r) => row.forEach((node, ci) => {
      const x = VIEW_W / 2 + (ci - (row.length - 1) / 2) * 190;
      const y = VIEW_H - 96 - r * ((VIEW_H - 252) / (MAP_ROWS - 1));
      L.nodes.push({ x: x - 52, y: y - 30, w: 104, h: 60, cx: x, cy: y, node,
                     reachable: reach.has(r + ',' + ci) });
    }));
  }
  if (run.screen === 'reward') {
    run.reward.choices.forEach((entry, i) => {
      L.cards.push({ x: 255 + i * 235, y: 205, w: 205, h: 262, index: i });
    });
    L.buttons.push({ id: 'skip', x: VIEW_W / 2 - 330, y: 482, w: 660, h: 64,
      label: 'SKIP +' + skipGold(run) + ' gold, +' + SKIP_EMBERS + ' Ember banked  [S]' });
    L.buttons.push({ id: 'bank', x: 255, y: 562, w: 375, h: 96, label: 'BANK' });
    L.buttons.push({ id: 'carry', x: 650, y: 562, w: 375, h: 96, label: 'CARRY' });
  }
  if (run.screen === 'rest') {
    L.buttons.push({ id: 'heal', x: 340, y: 420, w: 280, h: 76, label: 'Rest — heal 30%' });
    L.buttons.push({ id: 'upgrade', x: 660, y: 420, w: 280, h: 76, label: 'Hone — upgrade a card' });
  }
  if (run.screen === 'shop') {
    run.shop.cards.forEach((item, i) => {
      L.cards.push({ x: 190 + i * 235, y: 215, w: 205, h: 262, index: i });
    });
    L.buttons.push({ id: 'shopheal', x: 190, y: 540, w: 330, h: 58, label: 'Heal 25 HP — ' + run.shop.healPrice + ' gold' });
    if (run.shop.relic) {
      L.buttons.push({ id: 'shoprelic', x: 545, y: 540, w: 330, h: 58,
        label: RELICS[run.shop.relic.id].name + ' — ' + run.shop.relic.price + ' gold' });
    }
    L.buttons.push({ id: 'leave', x: 900, y: 540, w: 190, h: 58, label: 'Leave ▸' });
  }
  if (run.screen === 'event') {
    L.buttons.push({ id: 'eventa', x: 290, y: 470, w: 700, h: 60, label: run.event.a });
    L.buttons.push({ id: 'eventb', x: 290, y: 550, w: 700, h: 60, label: run.event.b });
  }
  return L;
}

function drawTopBar(ctx, run) {
  ctx.fillStyle = 'rgba(26,14,18,0.92)'; ctx.fillRect(0, 0, VIEW_W, 60);
  ctx.fillStyle = COLORS.flame; ctx.fillRect(0, 58, VIEW_W, 3);
  text(ctx, 'SKIPBOUND', 22, 30, 27, COLORS.flame, 'left', 900);
  text(ctx, '♥ ' + run.hp + '/' + run.maxHp, 232, 30, 24, '#ff8fa3', 'left', 900);
  text(ctx, '⬤ ' + run.gold + ' gold', 382, 30, 21, COLORS.gold, 'left', 900);
  // Ember pool HUD: the bank/carry stakes, always visible
  ctx.fillStyle = run.embers > 0 ? '#5c2e0e' : 'rgba(60,40,30,0.7)';
  roundRect(ctx, 528, 9, 300, 42, 12); ctx.fill();
  ctx.strokeStyle = COLORS.ember; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, '🔥 ' + run.embers + ' Ember' + (run.embers === 1 ? '' : 's') +
       (run.carryEmbers ? '  (+' + run.carryEmbers + ' carried)' : ''),
       678, 30, 20, '#ffd9a0', 'center', 900);
  text(ctx, 'Deck ' + run.deck.length, 852, 30, 20, COLORS.text, 'left', 800);
  const row = run.at ? run.at.row + 1 : 0;
  text(ctx, 'Room ' + row + '/' + MAP_ROWS + (row === MAP_ROWS ? ' BOSS' : ''), 968, 30, 20, COLORS.ember, 'left', 900);
  text(ctx, 'Seed ' + run.seed, VIEW_W - 22, 30, 16, COLORS.dim, 'right', 600);
  if (run.relics.length) {
    text(ctx, 'Relics: ' + run.relics.map(id => RELICS[id].name).join(' · '), 22, 84, 16, '#ffd9a0', 'left', 700);
  }
}

function drawCard(ctx, entry, rect, opts = {}) {
  const card = CARDS[entry.id];
  const { x, y, w, h } = rect;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x + 5, y + 8, w, h, 14); ctx.fill();
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#3a2114'); body.addColorStop(1, '#211209');
  ctx.fillStyle = body;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = opts.selected ? COLORS.flame : COLORS[card.type];
  ctx.lineWidth = opts.selected ? 6 : 3; ctx.stroke();
  ctx.fillStyle = COLORS[card.type];
  roundRect(ctx, x, y, w, 46, 14); ctx.fill();
  ctx.fillRect(x, y + 32, w, 14);
  text(ctx, cardName(entry), x + w / 2, y + 24, w > 180 ? 21 : 18, '#1c0f08', 'center', 900);
  ctx.fillStyle = COLORS.energy;
  ctx.beginPath(); ctx.arc(x + 26, y + 70, 20, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6108'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, String(card.cost), x + 26, y + 71, 23, '#3a2703', 'center', 900);
  text(ctx, card.type.toUpperCase() + (entry.up ? ' +' : ''), x + w - 14, y + 70, 14, COLORS.dim, 'right', 800);
  wrapText(ctx, cardText(entry), x + w / 2, y + 118, w - 26, w > 180 ? 19 : 17, COLORS.text, 25);
  if (opts.key) text(ctx, opts.key, x + w / 2, y + h - 20, 16, COLORS.flame, 'center', 900);
  ctx.restore();
}

function shadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.22, 0, 0, Math.PI * 2); ctx.fill();
}

/** Hero: biggest, brightest figure on screen — teal cloak, gold trim, ember heart. */
function drawHero(ctx, x, y, scale) {
  shadow(ctx, x, y + 118 * scale, 74 * scale);
  const glow = ctx.createRadialGradient(x, y, 10, x, y, 150 * scale);
  glow.addColorStop(0, 'rgba(64,224,208,0.30)'); glow.addColorStop(1, 'rgba(64,224,208,0)');
  ctx.fillStyle = glow; ctx.fillRect(x - 160 * scale, y - 170 * scale, 320 * scale, 340 * scale);
  ctx.fillStyle = COLORS.hero;
  ctx.beginPath();
  ctx.moveTo(x, y - 104 * scale);
  ctx.quadraticCurveTo(x + 62 * scale, y - 70 * scale, x + 52 * scale, y + 112 * scale);
  ctx.lineTo(x - 52 * scale, y + 112 * scale);
  ctx.quadraticCurveTo(x - 62 * scale, y - 70 * scale, x, y - 104 * scale);
  ctx.fill();
  ctx.strokeStyle = COLORS.heroTrim; ctx.lineWidth = 5 * scale;
  ctx.beginPath(); ctx.moveTo(x - 52 * scale, y + 112 * scale); ctx.lineTo(x + 52 * scale, y + 112 * scale); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 104 * scale); ctx.lineTo(x, y + 112 * scale); ctx.stroke();
  // hood + face
  ctx.fillStyle = '#083f45';
  ctx.beginPath(); ctx.arc(x, y - 62 * scale, 34 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe8c9';
  ctx.beginPath(); ctx.arc(x, y - 58 * scale, 24 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c0f08';
  ctx.beginPath(); ctx.arc(x - 9 * scale, y - 60 * scale, 3.6 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 9 * scale, y - 60 * scale, 3.6 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c0f08'; ctx.lineWidth = 3 * scale; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 8 * scale, y - 46 * scale);
  ctx.quadraticCurveTo(x, y - 41 * scale, x + 8 * scale, y - 46 * scale); ctx.stroke();
  // ember heart + raised fist with a card
  ctx.fillStyle = COLORS.flame;
  ctx.beginPath(); ctx.arc(x, y + 18 * scale, 13 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath(); ctx.arc(x, y + 18 * scale, 6 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x + 66 * scale, y - 34 * scale); ctx.rotate(0.28);
  ctx.fillStyle = '#fff3e0'; roundRect(ctx, -17 * scale, -26 * scale, 34 * scale, 52 * scale, 5 * scale); ctx.fill();
  ctx.strokeStyle = COLORS.attack; ctx.lineWidth = 3 * scale; ctx.stroke();
  text(ctx, '⚔', 0, 0, 24 * scale, COLORS.attack, 'center', 900);
  ctx.restore();
}

/** Foes: one silhouette family per shape, own colours, icon badge. */
function drawFoe(ctx, enemy, x, y, scale, flash) {
  const t = ENEMY_TYPES[enemy.type];
  shadow(ctx, x, y + 108 * scale, 62 * scale);
  const body = flash ? '#c96a3a' : t.body;
  ctx.fillStyle = body;
  ctx.strokeStyle = t.accent; ctx.lineCap = 'round';
  const bulk = t.shape === 'bulk' ? 1.35 : 1;
  if (t.shape === 'wings') {
    ctx.beginPath();
    ctx.moveTo(x - 18 * scale, y - 30 * scale);
    ctx.quadraticCurveTo(x - 105 * scale, y - 95 * scale, x - 92 * scale, y + 6 * scale);
    ctx.quadraticCurveTo(x - 55 * scale, y - 18 * scale, x - 30 * scale, y + 30 * scale);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 18 * scale, y - 30 * scale);
    ctx.quadraticCurveTo(x + 105 * scale, y - 95 * scale, x + 92 * scale, y + 6 * scale);
    ctx.quadraticCurveTo(x + 55 * scale, y - 18 * scale, x + 30 * scale, y + 30 * scale);
    ctx.closePath(); ctx.fill();
  }
  if (t.shape === 'beast') {
    ctx.beginPath(); ctx.ellipse(x, y + 38 * scale, 66 * scale, 42 * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 58 * scale, y - 2 * scale, 30 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 48 * scale, y + 66 * scale, 15 * scale, 44 * scale);
    ctx.fillRect(x + 34 * scale, y + 66 * scale, 15 * scale, 44 * scale);
    ctx.strokeStyle = t.accent; ctx.lineWidth = 7 * scale;
    ctx.beginPath(); ctx.moveTo(x + 62 * scale, y + 18 * scale);
    ctx.quadraticCurveTo(x + 100 * scale, y - 26 * scale, x + 84 * scale, y - 58 * scale); ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(x, y - 92 * scale);
    ctx.quadraticCurveTo(x + 54 * bulk * scale, y - 62 * scale, x + 46 * bulk * scale, y + 106 * scale);
    ctx.lineTo(x - 46 * bulk * scale, y + 106 * scale);
    ctx.quadraticCurveTo(x - 54 * bulk * scale, y - 62 * scale, x, y - 92 * scale);
    ctx.fill();
  }
  ctx.strokeStyle = t.accent; ctx.lineWidth = 6 * scale;
  if (t.shape === 'horns' || t.shape === 'crown') {
    ctx.beginPath(); ctx.moveTo(x - 26 * scale, y - 76 * scale);
    ctx.quadraticCurveTo(x - 56 * scale, y - 102 * scale, x - 42 * scale, y - 126 * scale); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 26 * scale, y - 76 * scale);
    ctx.quadraticCurveTo(x + 56 * scale, y - 102 * scale, x + 42 * scale, y - 126 * scale); ctx.stroke();
  }
  if (t.shape === 'crown') {
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(x - 30 * scale, y - 96 * scale); ctx.lineTo(x - 30 * scale, y - 122 * scale);
    ctx.lineTo(x - 12 * scale, y - 104 * scale); ctx.lineTo(x, y - 128 * scale);
    ctx.lineTo(x + 12 * scale, y - 104 * scale); ctx.lineTo(x + 30 * scale, y - 122 * scale);
    ctx.lineTo(x + 30 * scale, y - 96 * scale); ctx.closePath(); ctx.fill();
  }
  if (t.shape === 'bell') {
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.arc(x + 58 * scale, y - 66 * scale, 24 * scale, Math.PI, 0); ctx.fill();
    ctx.fillRect(x + 30 * scale, y - 68 * scale, 56 * scale, 10 * scale);
    ctx.beginPath(); ctx.arc(x + 58 * scale, y - 50 * scale, 8 * scale, 0, Math.PI * 2); ctx.fill();
  }
  if (t.shape === 'bow') {
    ctx.beginPath(); ctx.arc(x - 62 * scale, y - 6 * scale, 52 * scale, -1.25, 1.25); ctx.stroke();
    ctx.lineWidth = 2.5 * scale; ctx.strokeStyle = '#fff3e0';
    ctx.beginPath();
    ctx.moveTo(x - 62 * scale + Math.cos(-1.25) * 52 * scale, y - 6 * scale + Math.sin(-1.25) * 52 * scale);
    ctx.lineTo(x - 62 * scale + Math.cos(1.25) * 52 * scale, y - 6 * scale + Math.sin(1.25) * 52 * scale);
    ctx.stroke();
  }
  if (t.shape === 'veil') {
    ctx.fillStyle = 'rgba(220,230,240,0.35)';
    ctx.beginPath();
    ctx.moveTo(x, y - 98 * scale);
    ctx.quadraticCurveTo(x + 44 * scale, y - 40 * scale, x + 34 * scale, y + 60 * scale);
    ctx.lineTo(x - 34 * scale, y + 60 * scale);
    ctx.quadraticCurveTo(x - 44 * scale, y - 40 * scale, x, y - 98 * scale);
    ctx.fill();
  }
  if (t.shape !== 'beast') {
    ctx.strokeStyle = body; ctx.lineWidth = 17 * scale;
    ctx.beginPath(); ctx.moveTo(x - 40 * bulk * scale, y - 6 * scale);
    ctx.quadraticCurveTo(x - 72 * scale, y + 34 * scale, x - 58 * scale, y + 74 * scale); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 40 * bulk * scale, y - 6 * scale);
    ctx.quadraticCurveTo(x + 72 * scale, y + 34 * scale, x + 58 * scale, y + 74 * scale); ctx.stroke();
    ctx.strokeStyle = t.accent; ctx.lineWidth = 5 * scale;
    ctx.beginPath(); ctx.moveTo(x - 44 * bulk * scale, y + 52 * scale);
    ctx.lineTo(x + 44 * bulk * scale, y + 52 * scale); ctx.stroke();
  }
  // face: dark hollow, glowing eyes (beast head sits left)
  const fx = t.shape === 'beast' ? x - 58 * scale : x;
  const fy = t.shape === 'beast' ? y - 8 * scale : y - 54 * scale;
  ctx.fillStyle = '#140a06';
  ctx.beginPath(); ctx.arc(fx, fy, 26 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = t.accent;
  ctx.beginPath(); ctx.arc(fx - 10 * scale, fy - 2 * scale, 4.6 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(fx + 10 * scale, fy - 2 * scale, 4.6 * scale, 0, Math.PI * 2); ctx.fill();
  if (t.shape === 'beast') {
    ctx.fillStyle = '#fff3e0';
    for (const dx of [-14, -4, 6]) {
      ctx.beginPath();
      ctx.moveTo(fx + dx * scale, fy + 14 * scale);
      ctx.lineTo(fx + (dx + 5) * scale, fy + 26 * scale);
      ctx.lineTo(fx + (dx + 10) * scale, fy + 14 * scale);
      ctx.closePath(); ctx.fill();
    }
  }
  // icon badge + ember heart
  ctx.fillStyle = 'rgba(20,10,8,0.85)';
  ctx.beginPath(); ctx.arc(x + 44 * bulk * scale, y + 66 * scale, 17 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = t.accent; ctx.lineWidth = 2.5 * scale; ctx.stroke();
  text(ctx, t.icon, x + 44 * bulk * scale, y + 67 * scale, 18 * scale, t.accent, 'center', 900);
  ctx.fillStyle = COLORS.flame;
  ctx.beginPath(); ctx.arc(x, y + 24 * scale, 10 * scale, 0, Math.PI * 2); ctx.fill();
}

function hpBar(ctx, x, y, w, hp, maxHp, block) {
  ctx.fillStyle = 'rgba(30,8,10,0.9)'; roundRect(ctx, x, y, w, 28, 8); ctx.fill();
  ctx.fillStyle = COLORS.hp;
  if (hp > 0) { roundRect(ctx, x, y, Math.max(14, w * hp / maxHp), 28, 8); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,243,224,0.65)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 28, 8); ctx.stroke();
  outlinedText(ctx, hp + ' / ' + maxHp, x + w / 2, y + 15, 18, '#fff');
  if (block > 0) {
    ctx.fillStyle = COLORS.block;
    ctx.beginPath(); ctx.arc(x - 6, y + 14, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#06222e'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, String(block), x - 6, y + 15, 17, '#06222e', 'center', 900);
  }
}

function drawArrow(ctx, x, y, angle, label, now, labelLeft = false) {
  const pulse = 1 + Math.sin(now / 180) * 0.14;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(pulse, pulse);
  ctx.fillStyle = COLORS.flame;
  ctx.strokeStyle = '#5c2e0e'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 34); ctx.lineTo(-20, 2); ctx.lineTo(-8, 2); ctx.lineTo(-8, -30);
  ctx.lineTo(8, -30); ctx.lineTo(8, 2); ctx.lineTo(20, 2); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  const lx = labelLeft ? x - 118 : x, ly = labelLeft ? y : y - 62;
  ctx.font = '900 22px ' + FONT;
  const w = ctx.measureText(label).width + 30;
  ctx.fillStyle = 'rgba(26,14,18,0.94)';
  roundRect(ctx, lx - w / 2, ly - 20, w, 40, 12); ctx.fill();
  ctx.strokeStyle = COLORS.flame; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, label, lx, ly + 1, 22, '#ffd9a0', 'center', 900);
}

export function drawCombat(ctx, run, now) {
  const c = run.combat;
  ctx.save();
  if (now < c.shakeUntil) {
    const s = Math.sin(now / 14) * 6;
    ctx.translate(s, s * 0.4);
  }
  drawBackdrop(ctx, now);
  drawTopBar(ctx, run);
  ctx.font = '900 23px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,8,4,0.9)';
  const turnLabel = c.kind === 'boss' ? 'FINAL ROOM — THE WARDEN'
    : 'Turn ' + c.turn + ' · ' + (c.kind === 'elite' ? 'ELITE battle' : 'Battle');
  ctx.strokeText(turnLabel, 24, 118);
  ctx.fillStyle = COLORS.flame; ctx.fillText(turnLabel, 24, 118);
  // hero — largest figure, far left
  drawHero(ctx, 205, 318, 1.32);
  ctx.fillStyle = 'rgba(8,63,69,0.92)';
  roundRect(ctx, 128, 138, 154, 38, 12); ctx.fill();
  ctx.strokeStyle = COLORS.heroTrim; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'YOU', 205, 158, 24, '#aef3ec', 'center', 900);
  hpBar(ctx, 102, 474, 206, run.hp, run.maxHp, c.block);
  const statuses = [];
  if (c.strength) statuses.push('Strength +' + c.strength);
  if (c.burn) statuses.push('Burn ' + c.burn);
  if (c.weak) statuses.push('Weak ' + c.weak);
  if (c.anchor) statuses.push('Anchor: Block holds');
  if (statuses.length) outlinedText(ctx, statuses.join(' · '), 205, 518, 18, '#ffd9a0');
  // enemies with big exact intent banners
  const L = layoutFor(run);
  c.enemies.forEach((e, i) => {
    const r = L.enemies[i];
    if (e.hp <= 0) {
      outlinedText(ctx, '✝ ash', r.x + r.w / 2, r.y + 150, 24, COLORS.dim);
      return;
    }
    const shake = now < e.shakeUntil ? Math.sin(now / 16) * 6 : 0;
    const attack = e.intent && e.intent.kind === 'attack';
    ctx.fillStyle = attack ? '#8f1d2c' : '#2e3a4a';
    roundRect(ctx, r.x - 8, r.y - 84, r.w + 16, 50, 13); ctx.fill();
    ctx.strokeStyle = attack ? '#ff8fa3' : COLORS.block; ctx.lineWidth = 3; ctx.stroke();
    outlinedText(ctx, intentLabel(e), r.x + r.w / 2, r.y - 58, 26, '#fff');
    const boss = e.type === 'warden';
    drawFoe(ctx, e, r.x + r.w / 2 + shake, r.y + 140, boss ? 1.3 : 1.18, now < e.flashUntil);
    outlinedText(ctx, e.name, r.x + r.w / 2, r.y + 268, boss ? 23 : 20, '#fff3e0');
    hpBar(ctx, r.x + 8, r.y + 288, r.w - 16, e.hp, e.maxHp, e.block);
    const st = [];
    if (e.burn) st.push('🔥 Burn ' + e.burn);
    if (e.vulnerable) st.push('Vulnerable ' + e.vulnerable);
    if (e.weak) st.push('Weak ' + e.weak);
    if (e.strength) st.push('Str +' + e.strength);
    if (st.length) outlinedText(ctx, st.join(' · '), r.x + r.w / 2, r.y + 336, 17, '#ffd9a0');
    if (c.selected >= 0 && c.hand[c.selected] && CARDS[c.hand[c.selected].id].target === 'enemy') {
      ctx.strokeStyle = COLORS.flame; ctx.lineWidth = 4;
      ctx.setLineDash([10, 7]); roundRect(ctx, r.x - 12, r.y - 90, r.w + 24, r.h + 168, 16); ctx.stroke();
      ctx.setLineDash([]);
    }
  });
  // twist ribbon: skip/bank/carry stakes visible even mid-combat (cover proof)
  ctx.fillStyle = 'rgba(26,14,18,0.92)';
  roundRect(ctx, 398, 508, 580, 44, 14); ctx.fill();
  ctx.strokeStyle = COLORS.ember; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'SKIP draft = +' + skipGold(run) + 'g +1🔥 · BANK heal / CARRY power',
       688, 531, 21, '#ffd9a0', 'center', 900);
  // latest log line
  if (c.log[0]) {
    ctx.fillStyle = 'rgba(26,14,18,0.82)';
    roundRect(ctx, 16, 538, 232, 54, 10); ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
    wrapText(ctx, c.log[0], 132, 556, 214, 14, COLORS.text, 19);
  }
  // energy orb + piles
  ctx.fillStyle = COLORS.energy;
  ctx.beginPath(); ctx.arc(86, VIEW_H - 108, 48, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6108'; ctx.lineWidth = 5; ctx.stroke();
  text(ctx, c.energy + '/3', 86, VIEW_H - 108, 32, '#3a2703', 'center', 900);
  text(ctx, 'ENERGY', 86, VIEW_H - 46, 15, COLORS.energy, 'center', 900);
  outlinedText(ctx, 'Draw ' + c.drawPile.length, 168, VIEW_H - 132, 17, '#fff3e0');
  outlinedText(ctx, 'Discard ' + c.discardPile.length, 168, VIEW_H - 104, 17, '#fff3e0');
  outlinedText(ctx, 'Exhaust ' + c.exhaustPile.length, 168, VIEW_H - 76, 17, '#fff3e0');
  // hand
  c.hand.forEach((entry, i) => {
    drawCard(ctx, entry, L.cards[i], {
      selected: c.selected === i,
      dim: CARDS[entry.id].cost > c.energy,
      key: '[' + (i + 1) + ']',
    });
  });
  if (c.selected >= 0 && c.hand[c.selected] && CARDS[c.hand[c.selected].id].target === 'enemy' &&
      c.enemies.filter(e => e.hp > 0).length > 1) {
    outlinedText(ctx, 'Choose a target enemy ▸', VIEW_W / 2, 488, 22, COLORS.flame);
  }
  for (const b of L.buttons) drawButton(ctx, b, true);
  text(ctx, 'keys 1–' + c.hand.length + ' · E ends turn', VIEW_W - 77, VIEW_H - 40, 13, COLORS.dim, 'center', 700);
  // juice: particles then floating numbers, both frozen-visible in shot scenes
  for (const p of c.particles) {
    const age = (now - p.born) / 1000;
    if (age < 0 || age * 1000 > p.life) continue;
    const px = p.x + p.vx * age, py = p.y + p.vy * age + 260 * age * age;
    ctx.globalAlpha = Math.max(0, 1 - (age * 1000) / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px, py, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of c.floaters) {
    const age = (now - f.born) / 1100;
    if (age >= 0 && age < 1) {
      outlinedText(ctx, f.text, f.x * VIEW_W, f.y * VIEW_H - age * 46, f.size || 34, f.color);
    }
  }
  // visual onboarding: arrows, not a text panel — gone after your first card
  if (run.cardsPlayed === 0 && c.hand.length && c.enemies.some(e => e.hp > 0)) {
    const first = L.cards[0];
    drawArrow(ctx, first.x + first.w / 2, first.y - 56, 0, '1. Pick a card', now);
    const foe = L.enemies[c.enemies.findIndex(e => e.hp > 0)];
    drawArrow(ctx, foe.x - 46, foe.y - 59, -Math.PI / 2, '2. Read intent', now, true);
  }
  ctx.restore();
}

export function drawButton(ctx, b, primary = false) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, b.x + 4, b.y + 6, b.w, b.h, 13); ctx.fill();
  const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  if (primary) { g.addColorStop(0, '#ffb703'); g.addColorStop(1, '#f07f13'); }
  else { g.addColorStop(0, '#3a2430'); g.addColorStop(1, '#241318'); }
  ctx.fillStyle = g;
  roundRect(ctx, b.x, b.y, b.w, b.h, 13); ctx.fill();
  ctx.strokeStyle = primary ? '#7a4a08' : COLORS.panelEdge; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.fontSize || (b.h > 70 ? 22 : 20),
       primary ? '#2a1404' : COLORS.text, 'center', 900);
}

const NODE_ICON = { battle: '⚔', elite: '☠', rest: '☾', shop: '⬤', event: '?', treasure: '◆', boss: '♛' };
export function drawMap(ctx, run, now = 1000) {
  drawBackdrop(ctx, now);
  drawTopBar(ctx, run);
  outlinedText(ctx, 'THE CLIMB — 9 rooms. Choose your next room', VIEW_W / 2, 96, 28, COLORS.flame);
  const L = layoutFor(run);
  const byKey = {};
  L.nodes.forEach(n => { byKey[n.node.row + ',' + n.node.col] = n; });
  ctx.lineWidth = 3.5;
  for (const n of L.nodes) {
    for (const j of n.node.next) {
      const m = byKey[(n.node.row + 1) + ',' + j];
      if (!m) continue;
      ctx.strokeStyle = n.reachable || (run.at && run.at.row === n.node.row && run.at.col === n.node.col)
        ? 'rgba(255,183,3,0.85)' : 'rgba(216,191,165,0.30)';
      ctx.beginPath(); ctx.moveTo(n.cx, n.cy - 28); ctx.lineTo(m.cx, m.cy + 28); ctx.stroke();
    }
  }
  for (const n of L.nodes) {
    const here = run.at && run.at.row === n.node.row && run.at.col === n.node.col;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, n.x + 4, n.y + 6, n.w, n.h, 13); ctx.fill();
    ctx.fillStyle = n.node.type === 'boss' ? '#8f1d2c' : (n.reachable ? '#6b3a17' : 'rgba(42,26,32,0.92)');
    roundRect(ctx, n.x, n.y, n.w, n.h, 13); ctx.fill();
    ctx.strokeStyle = here ? COLORS.flame : (n.reachable ? COLORS.ember : COLORS.panelEdge);
    ctx.lineWidth = here || n.reachable ? 4.5 : 2; ctx.stroke();
    text(ctx, NODE_ICON[n.node.type] + ' ' + NODE_LABEL[n.node.type], n.cx, n.cy,
         n.node.type === 'boss' ? 20 : 18,
         n.node.done && !here ? COLORS.dim : COLORS.text, 'center', 900);
  }
  const msg = run.message || 'Gold rooms are reachable. The Warden waits at the top — the run ends there.';
  ctx.fillStyle = 'rgba(26,14,18,0.9)';
  roundRect(ctx, VIEW_W / 2 - 460, VIEW_H - 58, 920, 42, 13); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, msg, VIEW_W / 2, VIEW_H - 36, 18, '#ffd9a0', 'center', 800);
}

function panel(ctx, run, title, lines, now = 1000) {
  drawBackdrop(ctx, now);
  drawTopBar(ctx, run);
  ctx.fillStyle = 'rgba(26,14,18,0.94)';
  roundRect(ctx, 240, 130, 800, 540, 20); ctx.fill();
  ctx.strokeStyle = COLORS.ember; ctx.lineWidth = 3; ctx.stroke();
  outlinedText(ctx, title, VIEW_W / 2, 205, 42, COLORS.flame);
  lines.forEach((line, i) => wrapText(ctx, line, VIEW_W / 2, 275 + i * 44, 700, 22, COLORS.text, 30));
}

export function drawReward(ctx, run, now = 1000) {
  drawBackdrop(ctx, now);
  drawTopBar(ctx, run);
  outlinedText(ctx, 'VICTORY — +' + run.reward.gold + ' gold · +3 HP', VIEW_W / 2, 108, 40, COLORS.flame);
  text(ctx, (run.reward.relic ? 'Relic found: ' + RELICS[run.reward.relic].name + ' — ' + RELICS[run.reward.relic].text + '   ·   ' : '') +
       'Draft 1 of 3 — or refuse them all:', VIEW_W / 2, 152, 21, COLORS.text, 'center', 800);
  const L = layoutFor(run);
  run.reward.choices.forEach((entry, i) => drawCard(ctx, entry, L.cards[i], { key: '[' + (i + 1) + ']' }));
  // the SKIP button is as big as the decision it represents
  const skip = L.buttons.find(b => b.id === 'skip');
  drawButton(ctx, skip, true);
  // bank vs carry: two explicit risk panels, numbers first
  const n = run.embers + SKIP_EMBERS; // pool if you skip; drafting settles run.embers
  const bank = L.buttons.find(b => b.id === 'bank');
  const carry = L.buttons.find(b => b.id === 'carry');
  const choice = run.reward.emberChoice;
  for (const [b, id, title, lines] of [
    [bank, 'bank', '🏦 BANK — safe [B]',
     ['Heal ' + bankHealPerEmber(run) + ' HP per Ember',
      'Draft: +' + Math.min(run.maxHp - run.hp, run.embers * bankHealPerEmber(run)) + ' HP · Skip: +' +
        Math.min(run.maxHp - run.hp, n * bankHealPerEmber(run)) + ' HP']],
    [carry, 'carry', '🔥 CARRY — risky [C]',
     ['Next fight: +1 Strength & draw per Ember',
      '…but -1 HP per Ember when it starts']],
  ]) {
    ctx.fillStyle = choice === id ? 'rgba(92,46,14,0.96)' : 'rgba(26,14,18,0.92)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 15); ctx.fill();
    ctx.strokeStyle = choice === id ? COLORS.flame : COLORS.panelEdge;
    ctx.lineWidth = choice === id ? 5 : 2.5; ctx.stroke();
    text(ctx, (choice === id ? '▶ ' : '') + title, b.x + b.w / 2, b.y + 26, 24,
         choice === id ? COLORS.flame : COLORS.text, 'center', 900);
    lines.forEach((line, i) =>
      text(ctx, line, b.x + b.w / 2, b.y + 56 + i * 24, 17, '#ffd9a0', 'center', 700));
  }
  text(ctx, '🔥 ' + run.embers + ' Ember' + (run.embers === 1 ? '' : 's') +
       ' in your pool — pick BANK or CARRY, then draft or skip to settle.',
       VIEW_W / 2, 688, 19, '#ffd9a0', 'center', 800);
}

export function drawRest(ctx, run, now = 1000) {
  panel(ctx, run, '☾ A Cold Fire', [
    'HP ' + run.hp + ' / ' + run.maxHp + '. The Warden is ' + (MAP_ROWS - 1 - run.at.row) + ' rooms above.',
    'Rest and mend, or hone one card into its stronger form?',
  ], now);
  layoutFor(run).buttons.forEach(b => drawButton(ctx, b, true));
}

export function drawShop(ctx, run, now = 1000) {
  drawBackdrop(ctx, now);
  drawTopBar(ctx, run);
  outlinedText(ctx, '⬤ THE ASH PEDDLER', VIEW_W / 2, 112, 38, COLORS.flame);
  text(ctx, 'You have ' + run.gold + ' gold. Click a card to buy it — or refuse and keep the gold.',
       VIEW_W / 2, 158, 20, COLORS.text, 'center', 800);
  const L = layoutFor(run);
  run.shop.cards.forEach((item, i) => {
    drawCard(ctx, item.entry, L.cards[i], { dim: item.sold || run.gold < item.price });
    outlinedText(ctx, item.sold ? 'SOLD' : item.price + ' gold',
                 L.cards[i].x + L.cards[i].w / 2, L.cards[i].y + L.cards[i].h + 26, 21,
                 item.sold ? COLORS.dim : COLORS.gold);
  });
  L.buttons.forEach(b => drawButton(ctx, b, b.id === 'leave'));
  if (run.shop.relic && !run.shop.relic.sold) {
    text(ctx, RELICS[run.shop.relic.id].text, VIEW_W / 2, 636, 17, '#ffd9a0', 'center', 700);
  }
}

export function drawEvent(ctx, run, now = 1000) {
  panel(ctx, run, run.event.title, [run.event.body], now);
  layoutFor(run).buttons.forEach(b => drawButton(ctx, b, true));
}

export function drawTitle(ctx, run, now = 1000) {
  drawBackdrop(ctx, now);
  drawHero(ctx, 215, 400, 1.55);
  outlinedText(ctx, 'SKIPBOUND', VIEW_W / 2 + 90, 185, 92, COLORS.flame);
  const lines = [
    'Read every intent. Refuse the draft. Bank the ember.',
    '36 cards × 14 foes × 12 relics × 9 rooms',
    'Win a fight: draft 1 of 3 — or SKIP for +6 gold, +1 Ember.',
    'Then BANK your Embers to heal, or CARRY them for power at an HP price.',
  ];
  lines.forEach((line, i) =>
    outlinedText(ctx, line, VIEW_W / 2 + 90, 285 + i * 48, i === 0 ? 30 : 24,
                 i === 1 ? COLORS.gold : '#fff3e0'));
  ctx.fillStyle = 'rgba(26,14,18,0.92)';
  roundRect(ctx, VIEW_W / 2 - 180, 512, 640, 62, 16); ctx.fill();
  ctx.strokeStyle = COLORS.flame; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '▶  Press ENTER or click to begin the climb', VIEW_W / 2 + 140, 544, 25, '#ffd9a0', 'center', 900);
  text(ctx, 'Mouse or keys 1–7 · E ends turn · S skips draft · B bank · C carry · Seed ' + run.seed,
       VIEW_W / 2 + 90, 628, 18, COLORS.dim, 'center', 700);
}

export function drawEnd(ctx, run, now = 1000) {
  const won = run.screen === 'victory';
  panel(ctx, run, won ? '♛ THE WARDEN FALLS' : '✝ THE EMBER DIES', [
    won ? 'The pass is open. Refusing well is also a deck.' : 'The climb keeps another climber.',
    'Battles won ' + run.battlesWon + ' · Turns played ' + run.turnsPlayed,
    'Drafts skipped ' + run.skips + ' · Embers banked ' + run.bankedTotal +
      ' · Embers carried ' + run.carriedTotal,
    'Final deck ' + run.deck.length + ' cards · Gold ' + run.gold + ' · HP ' + run.hp + '/' + run.maxHp,
    'Relics: ' + (run.relics.length ? run.relics.map(id => RELICS[id].name).join(', ') : 'none'),
  ], now);
  outlinedText(ctx, 'Press ENTER or R for a new run (new seed)', VIEW_W / 2, 612, 24, COLORS.ember);
}
