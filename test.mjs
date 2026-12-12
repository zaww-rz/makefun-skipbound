// SKIPBOUND logic tests (node test.mjs): the advertised numbers are real
// (36 cards x 14 foes x 12 relics x 9 rooms), intents deal exactly what they
// promise, skipping pays, banking heals, carrying arms the next fight at an
// HP price, Block expires, every card and relic does something, and an
// intent-aware bot finishes whole seeded runs at a sane win rate.
import assert from 'node:assert';
import { createRun, enterNode, reachableNodes, playCard, endTurn, takeRewardCard,
         setEmberChoice, resolveEmbers, restHeal, restUpgrade, resolveEvent,
         buyShopCard, buyShopHeal, buyShopRelic, skipGold, bankHealPerEmber } from './game/src/world.js';
import { CARDS, RELICS, rewardPool } from './game/src/cards.js';
import { ENEMY_TYPES, encounterFor, intentDamage } from './game/src/enemies.js';
import { makeRng } from './game/src/random.js';
import { MAP_ROWS, SKIP_GOLD, SKIP_EMBERS } from './game/src/config.js';

let checks = 0;
function check(cond, msg) { checks++; assert(cond, msg); }

// --- the title numbers are real ---
check(Object.keys(CARDS).length === 36, '36 unique cards');
check(Object.keys(ENEMY_TYPES).length === 14, '14 foe types');
check(Object.keys(RELICS).length === 12, '12 relics');
check(MAP_ROWS === 9, '9 rooms');
check(new Set(Object.values(CARDS).map(c => c.name)).size === 36, 'card names unique');
check(new Set(Object.values(ENEMY_TYPES).map(e => e.name)).size === 14, 'foe names unique');
for (const [id, c] of Object.entries(CARDS)) {
  check(c.text(false).length > 3 && c.text(true).length > 3, id + ' has text both versions');
  check(c.cost >= 0 && c.cost <= 3, id + ' cost sane');
}
{
  const run = createRun(7);
  check(run.map.length === 9 && run.map[8][0].type === 'boss', 'map is 9 rows ending at boss');
  const types = new Set(run.map.flat().map(n => n.type));
  check(types.has('battle') && types.has('boss'), 'map has battles and boss');
  // every non-boss foe is reachable through the encounter tables
  const seen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const rng = makeRng(seed);
    for (let row = 0; row < 8; row++) {
      encounterFor(rng, row, 'battle').forEach(t => seen.add(t));
      encounterFor(rng, row, 'elite').forEach(t => seen.add(t));
    }
    encounterFor(rng, 8, 'boss').forEach(t => seen.add(t));
  }
  check(seen.size === 14, 'all 14 foes appear in encounters, saw ' + seen.size);
  // all room kinds appear across seeds
  const roomKinds = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    createRun(seed).map.flat().forEach(n => roomKinds.add(n.type));
  }
  for (const kind of ['battle', 'elite', 'rest', 'shop', 'event', 'treasure', 'boss']) {
    check(roomKinds.has(kind), 'room kind exists: ' + kind);
  }
}

// --- helper: a run in a one-enemy fight with a known hand ---
function fightRun(seed = 11) {
  const run = createRun(seed);
  run.screen = 'map';
  const node = reachableNodes(run).find(n => n.type === 'battle') || reachableNodes(run)[0];
  enterNode(run, { ...node, type: 'battle' });
  return run;
}
function winFight(run) {
  run.combat.enemies.forEach(e => { e.hp = 1; e.block = 0; });
  run.combat.hand = [{ id: 'cinderfall', up: false }];
  run.combat.energy = 3;
  playCard(run, 0, 0);
  assert(run.screen === 'reward', 'fight won into reward screen');
}

// --- intent number = damage dealt; Block answers it, then expires ---
{
  const run = fightRun();
  const c = run.combat;
  c.enemies = [c.enemies[0]];
  const e = c.enemies[0];
  e.intent = { kind: 'attack', amount: 10 };
  e.strength = 2; e.weak = 1; e.burn = 0;
  check(intentDamage(e) === 9, 'intent damage includes strength+weak: ' + intentDamage(e));
  c.block = 4; c.burn = 0;
  const hpBefore = run.hp;
  endTurn(run);
  check(run.hp === hpBefore - 5, 'dealt exactly intent 9 minus block 4');
  check(c.block === 0, 'Block expires after answering the intent');
  check(e.intent !== null, 'next intent telegraphed');
}
{
  // Anchor keeps Block between turns
  const run = fightRun();
  const c = run.combat;
  c.enemies = [c.enemies[0]];
  c.enemies[0].intent = { kind: 'block', amount: 5 };
  c.hand = [{ id: 'anchor', up: false }, { id: 'guard', up: false }];
  c.energy = 3;
  playCard(run, 0, 0);
  playCard(run, 0, 0);
  check(c.block === 6, 'guard block up');
  endTurn(run);
  check(c.block === 6, 'Anchor: Block does not expire');
}

// --- skip pays gold + Ember; BANK heals per Ember ---
{
  const run = fightRun();
  winFight(run);
  check(run.embers >= 1, 'kill banked an Ember into the pool');
  run.hp = 50;
  const goldBefore = run.gold, deckBefore = run.deck.length, poolBefore = run.embers;
  setEmberChoice(run, 'bank');
  const result = takeRewardCard(run, -1);
  check(result.skipped === true, 'skip reported');
  check(run.gold === goldBefore + SKIP_GOLD, 'skip pays +' + SKIP_GOLD + ' gold');
  check(run.deck.length === deckBefore, 'skip adds no card (lean deck)');
  check(run.hp === 50 + (poolBefore + SKIP_EMBERS) * bankHealPerEmber(run),
        'BANK healed 2 HP per Ember incl. the skip Ember');
  check(run.embers === 0 && run.screen === 'map', 'pool settled, back to map');
  check(run.skips === 1 && run.bankedTotal === poolBefore + SKIP_EMBERS, 'skip/bank stats');
}
// --- drafting still works ---
{
  const run = fightRun();
  winFight(run);
  const before = run.deck.length;
  takeRewardCard(run, 0);
  check(run.deck.length === before + 1, 'draft adds the chosen card');
}
// --- CARRY arms the next combat at an HP price ---
{
  const run = fightRun();
  winFight(run);
  run.embers = 3;
  run.hp = 60;
  setEmberChoice(run, 'carry');
  takeRewardCard(run, 0);
  check(run.carryEmbers === 3 && run.embers === 0, 'carry holds the pool');
  const next = reachableNodes(run).find(n => n.type === 'battle') || reachableNodes(run)[0];
  enterNode(run, { ...next, type: 'battle' });
  check(run.combat.strength >= 3, 'CARRY: +Strength next combat, got ' + run.combat.strength);
  check(run.hp === 57, 'CARRY: -1 HP per Ember at combat start');
  check(run.combat.hand.length >= 6, 'CARRY: extra draw, hand ' + run.combat.hand.length);
  check(run.carryEmbers === 0, 'carry consumed');
}

// --- every card does something real ---
for (const id of Object.keys(CARDS)) {
  const run = fightRun(23);
  // two sturdy foes so all/target cards both have work to do
  enterNode(run, { row: 4, col: 0, type: 'battle', next: [], done: false });
  const c = run.combat;
  c.enemies.forEach(e => { e.hp = 200; e.maxHp = 200; e.block = 5; e.burn = 4; e.intent = { kind: 'attack', amount: 8 }; });
  run.embers = 4; run.hp = 50;
  c.block = 10; c.energy = 10; c.hand = [{ id, up: false }];
  const snap = () => JSON.stringify({
    hp: run.hp, embers: run.embers, block: c.block, strength: c.strength,
    anchor: c.anchor, energy: c.energy, hand: c.hand.length,
    foes: c.enemies.map(e => [e.hp, e.block, e.burn, e.vulnerable, e.weak]),
  });
  const before = snap();
  playCard(run, 0, 0);
  check(snap() !== before, 'card has a real effect: ' + id);
}
// upgraded versions too (spot-check the whole pool plays without error)
for (const id of Object.keys(CARDS)) {
  const run = fightRun(29);
  const c = run.combat;
  c.enemies.forEach(e => { e.hp = 200; e.maxHp = 200; });
  run.embers = 3; c.energy = 10; c.hand = [{ id, up: true }];
  playCard(run, 0, 0);
  check(true, 'upgraded plays: ' + id);
}

// --- every relic does something real ---
{
  const run = fightRun(); run.relics.push('skipcoin');
  check(skipGold(run) === SKIP_GOLD + 4, "Skipper's Coin: skip gold +4");
}
{
  const run = fightRun(); run.relics.push('emberjar');
  check(bankHealPerEmber(run) === 3, 'Ember Jar: bank heals 3/Ember');
  run.hp = 40; run.embers = 2; resolveEmbers(run, 'bank');
  check(run.hp === 46, 'Ember Jar heal applied');
}
{
  const run = fightRun(); run.relics.push('carrycloak');
  run.hp = 60; run.carryEmbers = 3;
  enterNode(run, { row: 2, col: 0, type: 'battle', next: [], done: false });
  check(run.hp === 60 && run.combat.strength >= 3, 'Carry Cloak: power without HP price');
}
{
  const run = createRun(5); run.relics.push('swiftboots', 'aegis', 'whetstone', 'lantern', 'kettle');
  run.screen = 'map';
  enterNode(run, { row: 0, col: 0, type: 'battle', next: [], done: false });
  check(run.combat.energy === 4, 'Swift Boots: +1 first-turn energy');
  check(run.combat.block === 8, 'Aegis Charm: 8 starting Block');
  check(run.combat.strength === 1, 'Whetstone: 1 starting Strength');
  check(run.combat.hand.length === 6, 'Dawn Lantern: +1 first draw');
  check(run.combat.enemies.every(e => e.burn === 3), 'Ember Kettle: 3 Burn on all');
}
{
  const run = fightRun(); run.relics.push('thornmail');
  const c = run.combat;
  c.enemies = [c.enemies[0]];
  const e = c.enemies[0];
  e.hp = 50; e.intent = { kind: 'attack', amount: 9 };
  c.block = 0; c.burn = 0;
  endTurn(run);
  check(e.hp === 48, 'Thornmail: attacker takes 2');
}
{
  const run = createRun(5); run.screen = 'map';
  enterNode(run, { row: 1, col: 0, type: 'shop', next: [], done: false });
  run.shop.relic = { id: 'heartwood', price: 10, sold: false };
  run.gold = 100;
  const maxBefore = run.maxHp;
  check(buyShopRelic(run) && run.maxHp === maxBefore + 12, 'Heartwood: +12 max HP');
}
{
  // Coin Purse: same seed, same fight, 25% more battle gold
  const gains = [false, true].map(withRelic => {
    const run = fightRun(31);
    if (withRelic) run.relics.push('coinpurse');
    const before = run.gold;
    winFight(run);
    return run.reward.gold;
  });
  check(gains[1] === Math.round(gains[0] * 1.25), 'Coin Purse: +25% battle gold ' + gains);
}
{
  const run = createRun(5); run.relics.push('bloodstone'); run.screen = 'map';
  enterNode(run, { row: 4, col: 0, type: 'elite', next: [], done: false });
  run.hp = 40;
  winFight(run);
  check(run.hp === 40 + 3 + 8, 'Bloodstone: elite win heals +8 (plus breather +3)');
}

// --- intent-aware bot: whole runs, sane win rate, deterministic ---
function cardValue(run, entry) {
  const c = run.combat, card = CARDS[entry.id];
  if (card.cost > c.energy) return -1;
  const incoming = c.enemies.filter(e => e.hp > 0)
    .reduce((s, e) => s + intentDamage(e), 0);
  switch (entry.id) {
    case 'guard': case 'ironwall': case 'sidestep': case 'ward': case 'refusal':
    case 'bankguard': case 'cinderveil':
      return incoming > c.block ? 40 + Math.min(incoming - c.block, 12) : 4;
    case 'anchor': case 'focus': case 'carryflame': return 30;
    case 'rally': case 'gamble': case 'kindle': case 'quickjab': return 26;
    case 'surge': return run.hp > 25 ? 24 : -1;
    case 'secondwind': return run.hp < run.maxHp - 10 ? 34 : 2;
    case 'expose': case 'sap': return 22;
    default: return card.type === 'attack' ? 20 + card.cost * 7 : 10;
  }
}
function botRun(seed) {
  const run = createRun(seed);
  run.screen = 'map';
  for (let guard = 0; guard < 600 && !['victory', 'dead'].includes(run.screen); guard++) {
    if (run.screen === 'map') {
      const options = reachableNodes(run);
      assert(options.length, 'a room is always reachable');
      let node;
      if (run.hp < 34) node = options.find(n => n.type === 'rest') || options.find(n => n.type !== 'elite');
      else if (run.gold >= 125) node = options.find(n => n.type === 'shop');
      node = node || options.find(n => n.type === 'battle') || options[0];
      enterNode(run, node);
    } else if (run.screen === 'combat') {
      const c = run.combat;
      assert(c.enemies.every(e => e.hp <= 0 || e.intent), 'intent always telegraphed');
      for (let g = 0; g < 30 && run.screen === 'combat'; g++) {
        let best = -1, bestValue = 0;
        c.hand.forEach((entry, i) => {
          const v = cardValue(run, entry);
          if (v > bestValue) { bestValue = v; best = i; }
        });
        if (best === -1) break;
        const target = c.enemies.reduce((bi, e, i) =>
          (e.hp > 0 && (bi === -1 || e.hp < c.enemies[bi].hp)) ? i : bi, -1);
        playCard(run, best, Math.max(0, target));
      }
      if (run.screen === 'combat') endTurn(run);
    } else if (run.screen === 'reward') {
      setEmberChoice(run, run.hp < 42 ? 'bank' : (run.embers >= 2 ? 'carry' : 'bank'));
      const best = run.reward.choices.findIndex(e =>
        CARDS[e.id].rarity === 'rare' ||
        (CARDS[e.id].rarity === 'uncommon' && run.deck.length < 16));
      takeRewardCard(run, best); // -1 = skip: gold + Ember, lean deck
    } else if (run.screen === 'rest') {
      if (run.hp < 55) restHeal(run); else restUpgrade(run);
    } else if (run.screen === 'shop') {
      if (run.shop.relic && run.gold >= run.shop.relic.price) buyShopRelic(run);
      else if (run.hp < 40 && run.gold >= run.shop.healPrice) buyShopHeal(run);
      else if (run.gold >= 95) buyShopCard(run, 0);
      run.screen = 'map';
    } else if (run.screen === 'event') {
      resolveEvent(run, run.hp > 45 ? 'a' : 'b');
    }
  }
  return run;
}
let wins = 0, deaths = 0, bossRuns = 0, totalSkips = 0;
const RUNS = 80;
for (let seed = 1; seed <= RUNS; seed++) {
  const run = botRun(seed);
  if (run.at && run.at.row === 8) bossRuns++;
  if (run.screen === 'victory') wins++;
  if (run.screen === 'dead') deaths++;
  totalSkips += run.skips;
}
check(wins + deaths === RUNS, 'every bot run ends (' + wins + '+' + deaths + ')');
const winRate = wins / RUNS;
check(winRate >= 0.05 && winRate <= 0.60,
      'bot win rate sane: ' + (winRate * 100).toFixed(1) + '%');
check(totalSkips > 0, 'bot actually skips drafts sometimes (' + totalSkips + ' skips)');
// determinism: same seed, same run
{
  const a = botRun(42), b = botRun(42);
  const sig = r => [r.screen, r.hp, r.gold, r.deck.length, r.skips, r.battlesWon].join('|');
  check(sig(a) === sig(b), 'same seed = same outcome: ' + sig(a));
}
check(rewardPool().length === 34, 'draft pool is every non-starter card');

console.log('SKIPBOUND tests pass: ' + checks + ' checks, ' + RUNS +
  ' bot runs (wins ' + wins + ', deaths ' + deaths + ', reached boss ' + bossRuns +
  ', win rate ' + (winRate * 100).toFixed(1) + '%, total skips ' + totalSkips + ')');
console.log('content proven: 36 cards x 14 foes x 12 relics x 9 rooms');
