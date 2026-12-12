// The 14 foes and their intents. Every enemy telegraphs its next move —
// attack for an exact number, block, buff, burn or weaken — so each turn is a
// planning decision: read the intent, then answer it. Each foe also carries a
// distinct silhouette (shape), body colour and icon so it reads at thumbnail size.
import { pick, randInt } from './random.js';

export const ENEMY_TYPES = {
  imp:      { name: 'Cinder Imp',    hp: [16, 21], shape: 'horns',  body: '#7a2e1d', accent: '#ffb703', icon: '◆',
              moves: [['attack', 5], ['attack', 7], ['burn', 2]] },
  sprite:   { name: 'Ash Sprite',    hp: [13, 18], shape: 'wings',  body: '#5b4a8a', accent: '#cdb4ff', icon: '✦',
              moves: [['attack', 4], ['weak', 1], ['attack', 6]] },
  hound:    { name: 'Ash Hound',     hp: [21, 27], shape: 'beast',  body: '#5a3a22', accent: '#ff8c42', icon: '▲',
              moves: [['attack', 8], ['attack', 5], ['buff', 2]] },
  cultist:  { name: 'Soot Cultist',  hp: [20, 25], shape: 'hood',   body: '#33302e', accent: '#ff5d5d', icon: '☾',
              moves: [['buff', 2], ['attack', 6], ['attack', 9]] },
  scavenger:{ name: 'Ember Scavenger', hp: [22, 28], shape: 'hood', body: '#6b5320', accent: '#ffcf4d', icon: '⬤',
              moves: [['attack', 6], ['block', 8], ['attack', 8]] },
  archer:   { name: 'Cinder Archer', hp: [19, 24], shape: 'bow',    body: '#274e13', accent: '#a7e08b', icon: '➶',
              moves: [['attack', 7], ['weak', 2], ['attack', 9]] },
  ringer:   { name: 'Bell Ringer',   hp: [26, 32], shape: 'bell',   body: '#7a5c14', accent: '#ffe08a', icon: '♪',
              moves: [['buff', 2], ['block', 10], ['attack', 8]] },
  wraith:   { name: 'Smoke Wraith',  hp: [25, 31], shape: 'veil',   body: '#3d4a5c', accent: '#9fd8ff', icon: '≈',
              moves: [['attack', 7], ['weak', 2], ['attack', 10]] },
  oracle:   { name: 'Pale Oracle',   hp: [24, 30], shape: 'veil',   body: '#6e6259', accent: '#fff3e0', icon: '◎',
              moves: [['burn', 2], ['weak', 2], ['attack', 9]] },
  brute:    { name: 'Kiln Brute',    hp: [34, 42], shape: 'bulk',   body: '#8a3b1d', accent: '#ffb703', icon: '■',
              moves: [['attack', 10], ['block', 8], ['attack', 12]] },
  golem:    { name: 'Slag Golem',    hp: [36, 44], shape: 'bulk',   body: '#4a4038', accent: '#ff8c42', icon: '⬢',
              moves: [['block', 10], ['attack', 11], ['attack', 8]] },
  knight:   { name: 'Ember Knight',  hp: [48, 56], shape: 'crown',  body: '#571c1c', accent: '#ffd166', icon: '♞',
              moves: [['attack', 11], ['block', 12], ['attack', 14]] },
  matriarch:{ name: 'Ash Matriarch', hp: [44, 52], shape: 'wings',  body: '#5c2144', accent: '#ff9ecb', icon: '♛',
              moves: [['burn', 3], ['attack', 10], ['buff', 2], ['attack', 13]] },
  warden:   { name: 'THE CINDER WARDEN', hp: [165, 165], shape: 'crown', body: '#6e1423', accent: '#ffb703', icon: '♛',
              moves: [['attack', 13], ['burn', 3], ['attack', 17], ['block', 16], ['buff', 2]] },
};

export function spawnEnemy(rng, typeId, row) {
  const t = ENEMY_TYPES[typeId];
  const hp = Math.round(randInt(rng, t.hp[0], t.hp[1]) * 1.18) + row * 2;
  return {
    type: typeId, name: t.name, hp, maxHp: hp, block: 0, strength: 0,
    burn: 0, vulnerable: 0, weak: 0, moveIndex: randInt(rng, 0, t.moves.length - 1),
    intent: null, flashUntil: 0, shakeUntil: 0, emberCounted: false, row,
  };
}

/** Choose and reveal the enemy's next intent; the number shown is the number dealt. */
export function rollIntent(rng, enemy) {
  const moves = ENEMY_TYPES[enemy.type].moves;
  enemy.moveIndex = (enemy.moveIndex + 1) % moves.length;
  const [kind, base] = moves[enemy.moveIndex];
  // Deeper rooms hit harder; the banner always shows the scaled number.
  const amount = kind === 'attack' ? base + Math.floor((enemy.row || 0) / 2) : base;
  enemy.intent = { kind, amount };
  return enemy.intent;
}

/** Exact damage an attack intent will deal right now (weak included). */
export function intentDamage(enemy) {
  if (!enemy.intent || enemy.intent.kind !== 'attack') return 0;
  let dmg = enemy.intent.amount + enemy.strength;
  if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
  return dmg;
}

export function intentLabel(enemy) {
  if (!enemy.intent) return '';
  const { kind, amount } = enemy.intent;
  if (kind === 'attack') return '⚔ ATTACK ' + intentDamage(enemy);
  if (kind === 'block') return '🛡 BLOCK ' + amount;
  if (kind === 'buff') return '▲ STRENGTH +' + amount;
  if (kind === 'burn') return '🔥 BURN YOU ' + amount;
  if (kind === 'weak') return '▼ WEAKEN YOU ' + amount;
  return kind;
}

/** Encounter table by map row: singles/pairs early, elites mid, the Warden at the top.
 *  All 13 non-boss foes appear across the rows of one run's map. */
export function encounterFor(rng, row, kind) {
  if (kind === 'boss') return ['warden'];
  if (kind === 'elite') return [pick(rng, ['knight', 'matriarch', 'golem']),
                                pick(rng, ['imp', 'sprite', 'wraith', 'oracle'])];
  if (row <= 1) return [pick(rng, ['imp', 'sprite', 'hound', 'cultist'])];
  if (row <= 3) return [pick(rng, ['hound', 'archer', 'scavenger', 'wraith']),
                        pick(rng, ['imp', 'sprite', 'cultist'])];
  return [pick(rng, ['brute', 'golem', 'ringer', 'oracle']),
          pick(rng, ['archer', 'wraith', 'cultist', 'scavenger'])];
}
