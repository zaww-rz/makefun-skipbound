// The run: seeded map of 9 rooms ending at the boss, combat, rewards, rest,
// shop and events. Rendering/input elsewhere; this file decides what happens.
//
// SKIPBOUND's three decisions live here:
//  1. READ — every enemy intent shows the exact number it will deal.
//  2. REFUSE — after a win, draft 1 of 3 cards OR skip: +6 gold, +1 Ember.
//     Skipping is a mechanic, not a failure; a lean deck plus gold wins runs.
//  3. BANK or CARRY — Embers (from kills and skips) are settled after each
//     combat: BANK heals 2 HP per Ember, safe; CARRY turns them into
//     Strength + extra draw next combat, but costs 1 HP per Ember at its start.
import { MAP_ROWS, START_HP, START_GOLD, ENERGY_PER_TURN, HAND_SIZE,
         SKIP_GOLD, SKIP_EMBERS, BANK_HEAL_PER_EMBER, CARRY_HP_PER_EMBER } from './config.js';
import { makeRng, shuffle, pick, randInt } from './random.js';
import { CARDS, STARTER_DECK, RELICS, rewardPool } from './cards.js';
import { spawnEnemy, rollIntent, encounterFor, intentDamage } from './enemies.js';

export const NODE_LABEL = {
  battle: 'Battle', elite: 'ELITE', rest: 'Rest', shop: 'Shop',
  event: 'Event', treasure: 'Treasure', boss: 'BOSS',
};

export function generateMap(rng) {
  const rows = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    if (r === MAP_ROWS - 1) { rows.push([{ row: r, col: 1, type: 'boss', next: [] }]); continue; }
    const count = r === 0 ? 3 : randInt(rng, 2, 4);
    const row = [];
    for (let c = 0; c < count; c++) {
      let type = 'battle';
      if (r === 3) type = pick(rng, ['treasure', 'event', 'battle']);
      else if (r === MAP_ROWS - 2) type = pick(rng, ['rest', 'shop', 'elite']);
      else if (r > 0) type = pick(rng, ['battle', 'battle', 'battle', 'elite', 'rest', 'shop', 'event']);
      row.push({ row: r, col: c, type, next: [], done: false });
    }
    rows.push(row);
  }
  for (let r = 0; r < MAP_ROWS - 1; r++) {
    const cur = rows[r], nxt = rows[r + 1];
    cur.forEach((node, i) => {
      const center = nxt.length === 1 ? 0 : Math.round(i * (nxt.length - 1) / Math.max(1, cur.length - 1));
      node.next = [...new Set([center, Math.min(nxt.length - 1, center + (rng() < 0.5 ? 1 : -1))])]
        .filter(j => j >= 0).sort();
    });
    nxt.forEach((node, j) => {
      if (!cur.some(n => n.next.includes(j))) cur[Math.min(cur.length - 1, j)].next.push(j);
    });
  }
  return rows;
}

export function createRun(seed) {
  const rng = makeRng(seed);
  return {
    seed, rng, screen: 'title', // title|map|combat|reward|rest|shop|event|victory|dead
    hp: START_HP, maxHp: START_HP, gold: START_GOLD,
    deck: STARTER_DECK.map(id => ({ id, up: false })),
    relics: [], map: generateMap(rng), at: null,
    combat: null, reward: null, shop: null, event: null,
    message: '', battlesWon: 0, turnsPlayed: 0, cardsPlayed: 0,
    embers: 0,        // Ember pool awaiting the bank/carry decision
    carryEmbers: 0,   // Embers carried into the next combat
    skips: 0, bankedTotal: 0, carriedTotal: 0,
  };
}

export function reachableNodes(run) {
  if (!run.at) return run.map[0];
  const node = run.map[run.at.row][run.at.col];
  return node.next.map(j => run.map[run.at.row + 1][j]);
}

export function enterNode(run, node) {
  run.at = { row: node.row, col: node.col };
  node.done = true;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startCombat(run, node);
  else if (node.type === 'rest') run.screen = 'rest';
  else if (node.type === 'shop') { run.shop = makeShop(run); run.screen = 'shop'; }
  else if (node.type === 'treasure') {
    const relic = gainRelic(run);
    run.message = relic ? 'Treasure! You found the ' + RELICS[relic].name + '.' : 'Treasure! +60 gold.';
    if (!relic) run.gold += 60;
    run.screen = 'map';
  } else { run.event = makeEvent(run); run.screen = 'event'; }
}

function gainRelic(run) {
  const owned = new Set(run.relics);
  const options = Object.keys(RELICS).filter(id => !owned.has(id));
  if (!options.length) return null;
  const id = pick(run.rng, options);
  run.relics.push(id);
  if (id === 'heartwood') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
  return id;
}

export function startCombat(run, node) {
  const rng = run.rng;
  const enemies = encounterFor(rng, node.row, node.type).map(t => spawnEnemy(rng, t, node.row));
  enemies.forEach(e => rollIntent(rng, e));
  const combat = {
    kind: node.type, row: node.row, enemies, turn: 1,
    energy: ENERGY_PER_TURN, block: 0, strength: 0, weak: 0, burn: 0,
    anchor: false, hand: [], drawPile: shuffle(rng, run.deck.map(c => ({ ...c }))),
    discardPile: [], exhaustPile: [], selected: -1, floaters: [], particles: [], log: [],
    shakeUntil: 0,
  };
  if (run.relics.includes('aegis')) combat.block += 8;
  if (run.relics.includes('whetstone')) combat.strength += 1;
  if (run.relics.includes('kettle')) enemies.forEach(e => { e.burn += 3; });
  if (run.relics.includes('swiftboots')) combat.energy += 1;
  run.combat = combat;
  run.screen = 'combat';
  let draw = HAND_SIZE + (run.relics.includes('lantern') ? 1 : 0);
  // CARRY pays out now: Strength + extra draw, at an HP price (unless cloaked).
  if (run.carryEmbers > 0) {
    const carried = run.carryEmbers;
    combat.strength += carried;
    draw += Math.min(2, Math.ceil(carried / 2));
    const cost = run.relics.includes('carrycloak') ? 0 : carried * CARRY_HP_PER_EMBER;
    run.hp = Math.max(1, run.hp - cost);
    log(run, 'Carried ' + carried + ' Ember' + (carried > 1 ? 's' : '') +
        ': +' + carried + ' Strength, extra draw' + (cost ? ', -' + cost + ' HP.' : '.'));
    run.carryEmbers = 0;
  }
  drawCards(run, draw);
  log(run, node.type === 'boss' ? 'The Cinder Warden rises. End the run — or it ends you.'
    : 'Read their intents, then play your hand.');
}

function log(run, text) {
  run.combat.log.unshift(text);
  run.combat.log = run.combat.log.slice(0, 4);
}
function floater(run, x, y, text, color, size = 34) {
  run.combat.floaters.push({ x, y, text, color, size, born: performance.now() });
}
function burst(run, cx, cy, color, n = 16) {
  // Deterministic-ish spark burst (visual only; seeded by position, not run rng,
  // so juice can never change a run's outcome).
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (cx % 7) * 0.13;
    const sp = 90 + ((i * 53) % 160);
    c.particles.push({
      x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
      born: performance.now(), life: 620, color, size: 3 + (i % 4),
    });
  }
  if (c.particles.length > 220) c.particles.splice(0, c.particles.length - 220);
}

export function drawCards(run, n) {
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discardPile.length) return;
      c.drawPile = shuffle(run.rng, c.discardPile);
      c.discardPile = [];
    }
    if (c.hand.length < 10) c.hand.push(c.drawPile.pop());
  }
}

function gainEmber(run, n, x = 0.16, y = 0.30) {
  run.embers += n;
  if (run.combat) floater(run, x, y, '+' + n + ' EMBER 🔥', '#ffb703', 26);
}

function damageEnemy(run, enemy, amount, index) {
  let dmg = amount;
  if (enemy.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked; dmg -= blocked;
  enemy.hp -= dmg;
  enemy.flashUntil = performance.now() + 220;
  enemy.shakeUntil = performance.now() + 260;
  floater(run, (805 + index * 240) / 1280, 0.215, '-' + dmg, '#ffd166', 42);
  burst(run, 805 + index * 240, 300, dmg > 0 ? '#ffb703' : '#4cc9f0');
  if (enemy.hp <= 0 && !enemy.emberCounted) {
    enemy.emberCounted = true;
    gainEmber(run, 1, (805 + index * 240) / 1280, 0.16);
    log(run, enemy.name + ' crumbles to ash. +1 Ember.');
  }
}

function damagePlayer(run, amount, attacker = null) {
  const c = run.combat;
  const blocked = Math.min(c.block, amount);
  c.block -= blocked;
  const dmg = amount - blocked;
  run.hp -= dmg;
  c.shakeUntil = performance.now() + 300;
  floater(run, 0.16, 0.34, dmg > 0 ? '-' + dmg + ' HP' : 'BLOCKED', dmg > 0 ? '#ff5d5d' : '#4cc9f0', 36);
  burst(run, 205, 320, dmg > 0 ? '#ff5d5d' : '#4cc9f0', 12);
  if (attacker && dmg > 0 && run.relics.includes('thornmail') && attacker.hp > 0) {
    damageEnemy(run, attacker, 2, c.enemies.indexOf(attacker));
  }
  if (run.hp <= 0) { run.hp = 0; run.screen = 'dead'; }
}

/** Play hand[index] at enemies[targetIndex]. Returns an event name for sound. */
export function playCard(run, index, targetIndex) {
  const c = run.combat;
  const entry = c.hand[index];
  if (!entry) return null;
  const card = CARDS[entry.id], up = entry.up;
  if (card.cost > c.energy) { log(run, 'Not enough energy for ' + card.name + '.'); return 'denied'; }
  const alive = c.enemies.map((e, i) => [e, i]).filter(([e]) => e.hp > 0);
  const target = c.enemies[targetIndex] && c.enemies[targetIndex].hp > 0
    ? c.enemies[targetIndex] : (alive[0] && alive[0][0]);
  const tIndex = c.enemies.indexOf(target);
  c.energy -= card.cost;
  c.hand.splice(index, 1);
  c.selected = -1;
  run.cardsPlayed++;
  const str = c.strength;
  const hit = (enemy, base, i) => {
    let dmg = Math.max(0, base + str);
    if (c.weak > 0) dmg = Math.floor(dmg * 0.75);
    damageEnemy(run, enemy, dmg, i);
  };
  switch (entry.id) {
    case 'strike': hit(target, up ? 9 : 6, tIndex); break;
    case 'guard': c.block += up ? 9 : 6; break;
    case 'ember': hit(target, up ? 5 : 3, tIndex); target.burn += up ? 4 : 3; break;
    case 'ignite': hit(target, (up ? 7 : 5) + target.burn * (up ? 4 : 3), tIndex); break;
    case 'twin': hit(target, up ? 5 : 4, tIndex); if (target.hp > 0) hit(target, up ? 5 : 4, tIndex); break;
    case 'heavy': hit(target, up ? 19 : 14, tIndex); break;
    case 'expose': target.vulnerable += up ? 3 : 2; log(run, target.name + ' is Vulnerable.'); break;
    case 'rally': c.energy += 1; drawCards(run, up ? 2 : 1); break;
    case 'ironwall': c.block += up ? 16 : 12; break;
    case 'slam': damageEnemy(run, target, c.block + (up ? 4 : 0), tIndex); break;
    case 'cinderfall': alive.forEach(([e, i]) => { hit(e, up ? 10 : 8, i); e.burn += 2; }); break;
    case 'drain': hit(target, up ? 9 : 7, tIndex); run.hp = Math.min(run.maxHp, run.hp + (up ? 5 : 3)); break;
    case 'focus': c.strength += up ? 3 : 2; break;
    case 'anchor': c.anchor = true; if (up) c.block += 6; log(run, 'Your Block will hold between turns.'); break;
    case 'secondwind': run.hp = Math.min(run.maxHp, run.hp + (up ? 12 : 8)); break;
    case 'shatter': hit(target, (up ? 8 : 6) * (target.block > 0 ? 2 : 1), tIndex); break;
    case 'barrage': for (let i = 0; i < 4 && target.hp > 0; i++) { hit(target, up ? 4 : 3, tIndex); target.burn += 1; } break;
    case 'inferno': alive.forEach(([e, i]) => hit(e, up ? 26 : 20, i)); break;
    case 'ward': c.block += up ? 7 : 5; if (alive.length) pick(run.rng, alive)[0].burn += 2; break;
    case 'gamble': c.energy += 1; drawCards(run, up ? 3 : 2); break;
    case 'readblow': {
      const bonus = target.intent && target.intent.kind === 'attack' ? (up ? 8 : 6) : 0;
      if (bonus) log(run, 'You read the blow coming. +' + bonus + ' damage.');
      hit(target, (up ? 9 : 7) + bonus, tIndex); break;
    }
    case 'sidestep': c.block += up ? 8 : 5; drawCards(run, 1); break;
    case 'quickjab': hit(target, up ? 6 : 4, tIndex); break;
    case 'sap': target.weak += up ? 3 : 2; log(run, target.name + ' is Weakened.'); break;
    case 'refusal': c.block += up ? 7 : 4; gainEmber(run, 1); break;
    case 'kindle': gainEmber(run, up ? 2 : 1); break;
    case 'ricochet':
      hit(target, up ? 7 : 5, tIndex);
      alive.forEach(([e, i]) => { if (e !== target && e.hp > 0) hit(e, up ? 5 : 3, i); });
      break;
    case 'emberbrand': hit(target, (up ? 12 : 10) + run.embers * 2, tIndex); break;
    case 'bankguard': c.block += (up ? 7 : 5) + run.embers * 2; break;
    case 'cinderveil': c.block += up ? 9 : 6; alive.forEach(([e]) => { e.weak += 1; }); break;
    case 'pyre': alive.forEach(([e, i]) => hit(e, (up ? 8 : 6) + e.burn * 2, i)); break;
    case 'lifebrand':
      hit(target, up ? 15 : 12, tIndex);
      run.hp = Math.min(run.maxHp, run.hp + run.embers * 2); break;
    case 'carryflame': c.strength += (up ? 2 : 1) + Math.floor(run.embers / 2); break;
    case 'surge': c.energy += 2; run.hp = Math.max(1, run.hp - (up ? 2 : 3)); break;
    case 'ashstorm': alive.forEach(([e, i]) => { hit(e, up ? 16 : 12, i); e.weak += 2; }); break;
    case 'lastrefusal':
      hit(target, up ? 16 : 12, tIndex); gainEmber(run, 2); c.block += 6; break;
    default: throw new Error('card with no effect: ' + entry.id);
  }
  if (['secondwind', 'refusal', 'kindle', 'surge'].includes(entry.id) || card.type === 'power') {
    c.exhaustPile.push(entry);
  } else c.discardPile.push(entry);
  if (c.enemies.every(e => e.hp <= 0)) return winCombat(run);
  return card.type === 'attack' ? 'hit' : 'play';
}

function winCombat(run) {
  const c = run.combat;
  run.battlesWon++;
  if (c.kind === 'boss') { run.screen = 'victory'; return 'victory'; }
  let gold = randInt(run.rng, 14, 26) + c.row * 3 + (c.kind === 'elite' ? 30 : 0);
  if (run.relics.includes('coinpurse')) gold = Math.round(gold * 1.25);
  run.gold += gold;
  run.hp = Math.min(run.maxHp, run.hp + 3); // catch your breath between rooms
  if (c.kind === 'elite' && run.relics.includes('bloodstone')) {
    run.hp = Math.min(run.maxHp, run.hp + 8);
  }
  const pool = shuffle(run.rng, rewardPool());
  const choices = pool.slice(0, 3).map(id => ({ id, up: false }));
  const relic = c.kind === 'elite' ? gainRelic(run) : null;
  run.reward = { gold, choices, relic, heal: 3, emberChoice: 'bank' };
  run.screen = 'reward';
  return 'win';
}

/** BANK heal per Ember right now (Ember Jar raises it). */
export function bankHealPerEmber(run) {
  return run.relics.includes('emberjar') ? BANK_HEAL_PER_EMBER + 1 : BANK_HEAL_PER_EMBER;
}
/** Gold a skip pays right now (Skipper's Coin raises it). */
export function skipGold(run) {
  return SKIP_GOLD + (run.relics.includes('skipcoin') ? 4 : 0);
}

export function setEmberChoice(run, choice) {
  if (run.reward && (choice === 'bank' || choice === 'carry')) run.reward.emberChoice = choice;
}

/** Settle the Ember pool: BANK heals, CARRY arms the next combat. */
export function resolveEmbers(run, choice) {
  const n = run.embers;
  if (n <= 0) return { choice, embers: 0, heal: 0 };
  run.embers = 0;
  if (choice === 'carry') {
    run.carryEmbers += n;
    run.carriedTotal += n;
    run.message = 'Carrying ' + n + ' Ember' + (n > 1 ? 's' : '') +
      ' into the next fight: +' + n + ' Strength, extra draw, -' + n + ' HP at the start.';
    return { choice, embers: n, heal: 0 };
  }
  const heal = Math.min(run.maxHp - run.hp, n * bankHealPerEmber(run));
  run.hp += heal;
  run.bankedTotal += n;
  run.message = 'Banked ' + n + ' Ember' + (n > 1 ? 's' : '') + ': healed ' + heal + ' HP.';
  return { choice: 'bank', embers: n, heal };
}

/**
 * Draft reward choice. index >= 0 takes that card; index < 0 SKIPS the draft:
 * +6 gold and +1 Ember into the pool. Either way the Ember pool is then
 * settled by the player's bank/carry choice on the reward screen.
 */
export function takeRewardCard(run, index) {
  if (!run.reward) return null;
  let skipped = false;
  if (index >= 0 && run.reward.choices[index]) {
    run.deck.push(run.reward.choices[index]);
  } else {
    skipped = true;
    run.skips++;
    run.gold += skipGold(run);
    run.embers += SKIP_EMBERS;
  }
  const settled = resolveEmbers(run, run.reward.emberChoice);
  if (skipped) {
    run.message = 'Skipped the draft: +' + skipGold(run) + ' gold, +1 Ember. ' + run.message;
  }
  run.reward = null;
  run.screen = 'map';
  return { skipped, settled };
}

/** End the player turn: burn ticks, enemies act on their intents, new hand.
 *  Block expires at the end of your turn unless Anchor holds it — so Block
 *  played this turn answers the intent you can see, then it is gone. */
export function endTurn(run) {
  const c = run.combat;
  run.turnsPlayed++;
  c.discardPile.push(...c.hand);
  c.hand = [];
  c.selected = -1;
  for (const e of c.enemies) {
    if (e.hp > 0 && e.burn > 0) {
      e.hp -= e.burn;
      floater(run, (805 + c.enemies.indexOf(e) * 240) / 1280, 0.26, '🔥-' + e.burn, '#ff8c42', 30);
      burst(run, 805 + c.enemies.indexOf(e) * 240, 300, '#ff8c42', 10);
      e.burn = Math.max(0, e.burn - 1);
      if (e.hp <= 0 && !e.emberCounted) {
        e.emberCounted = true;
        gainEmber(run, 1, (805 + c.enemies.indexOf(e) * 240) / 1280, 0.20);
        log(run, e.name + ' burns to ash. +1 Ember.');
      }
    }
    if (e.vulnerable > 0) e.vulnerable--;
  }
  if (c.enemies.every(e => e.hp <= 0)) return winCombat(run);
  if (c.weak > 0) c.weak--;
  // Enemy phase: the Block you built this turn answers these exact intents.
  for (const e of c.enemies) {
    if (e.hp <= 0 || run.screen !== 'combat') continue;
    const { kind, amount } = e.intent;
    if (kind === 'attack') {
      const dmg = intentDamage(e); // the number the banner promised
      damagePlayer(run, dmg, e);
      log(run, e.name + ' hits you for ' + dmg + '.');
    } else if (kind === 'block') { e.block += amount; log(run, e.name + ' braces (+' + amount + ' Block).'); }
    else if (kind === 'buff') { e.strength += amount; log(run, e.name + ' grows stronger.'); }
    else if (kind === 'burn') { c.burn += amount; log(run, e.name + ' sets you alight (' + amount + ' Burn).'); }
    else if (kind === 'weak') { c.weak += amount; log(run, e.name + ' weakens you.'); }
    if (e.weak > 0) e.weak--;
    rollIntent(run.rng, e);
    if (run.screen === 'combat' && c.enemies.every(x => x.hp <= 0)) return winCombat(run);
  }
  if (run.screen !== 'combat') return 'dead';
  if (c.burn > 0) {
    run.hp -= c.burn;
    floater(run, 0.16, 0.28, '🔥-' + c.burn, '#ff8c42', 30);
    c.burn = Math.max(0, c.burn - 1);
    if (run.hp <= 0) { run.hp = 0; run.screen = 'dead'; return 'dead'; }
  }
  // Block expires now — after it answered the intents — unless Anchor holds it.
  if (!c.anchor) c.block = 0;
  c.turn++;
  c.energy = ENERGY_PER_TURN;
  drawCards(run, HAND_SIZE);
  return 'turn';
}

export function restHeal(run) {
  run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.3));
  run.message = 'You rest by a cold fire. HP restored.';
  run.screen = 'map';
}
export function restUpgrade(run) {
  const options = run.deck.filter(c => !c.up);
  if (options.length) {
    const card = pick(run.rng, options);
    card.up = true;
    run.message = 'You hone a card: it is now ' + CARDS[card.id].name + '+.';
  }
  run.screen = 'map';
}

function makeShop(run) {
  const pool = shuffle(run.rng, rewardPool());
  const owned = new Set(run.relics);
  const relicOptions = Object.keys(RELICS).filter(id => !owned.has(id));
  return {
    cards: pool.slice(0, 3).map(id => ({ entry: { id, up: false }, price: randInt(run.rng, 45, 85), sold: false })),
    healPrice: 40, healed: false,
    relic: relicOptions.length
      ? { id: pick(run.rng, relicOptions), price: 120, sold: false } : null,
  };
}
export function buyShopCard(run, index) {
  const item = run.shop.cards[index];
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price; item.sold = true;
  run.deck.push(item.entry);
  return true;
}
export function buyShopHeal(run) {
  if (run.shop.healed || run.gold < run.shop.healPrice) return false;
  run.gold -= run.shop.healPrice; run.shop.healed = true;
  run.hp = Math.min(run.maxHp, run.hp + 25);
  return true;
}
export function buyShopRelic(run) {
  const item = run.shop.relic;
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price; item.sold = true;
  run.relics.push(item.id);
  if (item.id === 'heartwood') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
  return true;
}

function makeEvent(run) {
  return pick(run.rng, [
    { title: 'A Shrine of Embers', body: 'Old coals still glow. Offer blood, or take the warmth?',
      a: 'Offer 8 HP → gain a relic', b: 'Take warmth → heal 15 HP' },
    { title: 'A Fallen Climber', body: 'Their pack is intact. Their cards are still warm.',
      a: 'Take their cards → add a random card', b: 'Take their purse → +50 gold' },
    { title: 'The Singing Vent', body: 'Steam sings a half-remembered tune. Listen, or hurry on?',
      a: 'Listen → upgrade a random card', b: 'Hurry → heal 10 HP' },
    { title: 'The Refused Draft', body: 'A peddler offers three cards. Refusing is also a choice.',
      a: 'Refuse all three → +2 Embers, +12 gold', b: 'Take one → add a random upgraded card' },
  ]);
}
export function resolveEvent(run, choice) {
  const ev = run.event;
  if (ev.title.startsWith('A Shrine')) {
    if (choice === 'a') { run.hp = Math.max(1, run.hp - 8); const r = gainRelic(run); run.message = r ? 'The shrine gives: ' + RELICS[r].name + '.' : 'The shrine gives 60 gold.'; if (!r) run.gold += 60; }
    else { run.hp = Math.min(run.maxHp, run.hp + 15); run.message = 'Warmth seeps into your bones. +15 HP.'; }
  } else if (ev.title.startsWith('A Fallen')) {
    if (choice === 'a') { const id = pick(run.rng, rewardPool()); run.deck.push({ id, up: true }); run.message = 'You take ' + CARDS[id].name + '+.'; }
    else { run.gold += 50; run.message = '+50 gold.'; }
  } else if (ev.title.startsWith('The Refused')) {
    if (choice === 'a') { run.embers += 2; run.gold += 12; run.skips++; run.message = 'You refuse. +2 Embers, +12 gold.'; }
    else { const id = pick(run.rng, rewardPool()); run.deck.push({ id, up: true }); run.message = 'You take ' + CARDS[id].name + '+.'; }
  } else if (choice === 'a') { restUpgrade(run); run.event = null; return; }
  else { run.hp = Math.min(run.maxHp, run.hp + 10); run.message = '+10 HP.'; }
  run.event = null;
  run.screen = 'map';
}
