// Deterministic screenshot scenes (?shot=cover|map|reward|boss&seed=N):
// real run states reached by playing the game's own rules, with juice
// (particles + floating numbers) frozen mid-flight at t=1000ms so the cover
// proves the feedback instead of merely claiming it.
import { createRun, enterNode, reachableNodes, playCard, endTurn, drawCards,
         setEmberChoice } from './world.js';
import { CARDS } from './cards.js';

function freezeJuice(run) {
  if (run.screen !== 'combat') return;
  const c = run.combat;
  c.floaters.forEach((f, i) => { f.born = 800 - i * 60; });
  c.particles.forEach((p, i) => { p.born = 820 - (i % 5) * 30; });
  const hitFoe = c.enemies.find(e => e.hp > 0);
  if (hitFoe) { hitFoe.flashUntil = 1250; hitFoe.shakeUntil = 1250; }
  c.shakeUntil = 0; // keep the cover frame steady and readable
}

function playAffordable(run, maxCards) {
  let played = 0;
  for (let guard = 0; guard < 10 && played < maxCards && run.screen === 'combat'; guard++) {
    const c = run.combat;
    const idx = c.hand.findIndex(e => CARDS[e.id].type === 'attack' && CARDS[e.id].cost <= c.energy);
    if (idx === -1) break;
    playCard(run, idx, 0);
    played++;
  }
  return played;
}

export function shotScene(name, seed) {
  const run = createRun(seed);
  if (name === 'map') {
    run.screen = 'map';
    run.embers = 2;
    run.message = 'Gold rooms are reachable. Skip drafts, bank or carry Embers, face the Warden at the top.';
    return run;
  }
  if (name === 'boss') {
    run.deck.push({ id: 'ignite', up: true }, { id: 'readblow', up: false },
                  { id: 'emberbrand', up: false }, { id: 'ironwall', up: false },
                  { id: 'focus', up: false }, { id: 'barrage', up: false });
    run.relics.push('kettle', 'lantern', 'emberjar');
    run.hp = 47; run.gold = 132; run.battlesWon = 7; run.skips = 3;
    run.embers = 3; run.carryEmbers = 2;
    enterNode(run, run.map[8][0]);
    playAffordable(run, 2);
    if (run.screen === 'combat') {
      run.combat.enemies[0].hp -= 30;
      run.combat.turn = 3;
      drawCards(run, 1);
    }
    freezeJuice(run);
    return run;
  }
  if (name === 'cover') {
    // A mid-run pair fight: hand, exact intents, Ember pool, skip ribbon and
    // frozen hit juice in one frame.
    run.deck.push({ id: 'readblow', up: false }, { id: 'refusal', up: false },
                  { id: 'ignite', up: false }, { id: 'expose', up: false });
    run.hp = 64; run.gold = 87; run.embers = 3; run.skips = 2; run.battlesWon = 3;
    const node = run.map[4].find(n => n.type === 'battle') || run.map[4][0];
    enterNode(run, { ...node, type: 'battle' });
    if (run.screen === 'combat') {
      // Stage a readable hand, then play one real attack for real juice.
      run.combat.hand = [
        { id: 'readblow', up: false }, { id: 'ember', up: false },
        { id: 'guard', up: false }, { id: 'ignite', up: false },
        { id: 'refusal', up: false },
      ];
      run.combat.energy = 3;
      run.combat.enemies[0].burn += 3;
      run.combat.enemies[0].intent = { kind: 'attack', amount: 11 };
      playCard(run, 0, 0); // Read the Blow into the telegraphed attack
      if (run.screen === 'combat') drawCards(run, 1);
    }
    freezeJuice(run);
    return run;
  }
  // reward: win a real first battle by the rules, however many turns it takes
  run.screen = 'map';
  const first = reachableNodes(run).find(n => n.type === 'battle') || reachableNodes(run)[0];
  enterNode(run, first);
  for (let guard = 0; guard < 80 && run.screen === 'combat'; guard++) {
    playAffordable(run, 3);
    if (run.screen === 'combat') {
      const c = run.combat;
      const idx = c.hand.findIndex(e => CARDS[e.id].cost <= c.energy);
      if (idx !== -1) playCard(run, idx, 0);
      if (run.screen === 'combat') endTurn(run);
    }
  }
  if (run.screen === 'reward') {
    run.hp = Math.min(run.hp, 58); // show real BANK heal numbers, not +0 at full HP
    if (run.embers < 2) run.embers = 2; // kills bank at least 1; show a real choice
    setEmberChoice(run, 'carry'); // highlight the risky option; BANK stays readable
  } else {
    run.screen = 'map'; // fallback: never a broken scene
  }
  return run;
}
