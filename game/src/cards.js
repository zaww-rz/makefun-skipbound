// The 36-card pool. Cards combine around the SKIPBOUND decisions:
// Burn feeds Ignite, Block feeds Shield Slam, intents feed Read the Blow,
// and the Ember pool (kills + skipped drafts) feeds Emberbrand / Banked Guard.
// A deck entry is { id, up } where up marks the upgraded version.
export const CARDS = {
  // --- starters (2) ---
  strike:    { name: 'Strike', cost: 1, type: 'attack', target: 'enemy', rarity: 'starter',
               text: (u) => 'Deal ' + (u ? 9 : 6) + ' damage.' },
  guard:     { name: 'Guard', cost: 1, type: 'skill', target: 'self', rarity: 'starter',
               text: (u) => 'Gain ' + (u ? 9 : 6) + ' Block.' },
  // --- commons (15) ---
  ember:     { name: 'Ember Toss', cost: 1, type: 'attack', target: 'enemy', rarity: 'common',
               text: (u) => 'Deal ' + (u ? 5 : 3) + ' damage. Apply ' + (u ? 4 : 3) + ' Burn.' },
  ignite:    { name: 'Ignite', cost: 1, type: 'attack', target: 'enemy', rarity: 'common',
               text: (u) => 'Deal ' + (u ? 7 : 5) + ' damage, +' + (u ? 4 : 3) + ' per Burn on the target.' },
  twin:      { name: 'Twin Fangs', cost: 1, type: 'attack', target: 'enemy', rarity: 'common',
               text: (u) => 'Deal ' + (u ? 5 : 4) + ' damage twice.' },
  heavy:     { name: 'Heavy Blow', cost: 2, type: 'attack', target: 'enemy', rarity: 'common',
               text: (u) => 'Deal ' + (u ? 19 : 14) + ' damage.' },
  expose:    { name: 'Expose', cost: 1, type: 'skill', target: 'enemy', rarity: 'common',
               text: (u) => 'Apply ' + (u ? 3 : 2) + ' Vulnerable. (Takes +50% damage.)' },
  rally:     { name: 'Rally', cost: 0, type: 'skill', target: 'self', rarity: 'common',
               text: (u) => 'Gain 1 Energy. Draw ' + (u ? 2 : 1) + ' card' + (u ? 's' : '') + '.' },
  shatter:   { name: 'Shatter', cost: 1, type: 'attack', target: 'enemy', rarity: 'common',
               text: (u) => 'Deal ' + (u ? 8 : 6) + ' damage. Double if the target has Block.' },
  ward:      { name: 'Flame Ward', cost: 1, type: 'skill', target: 'self', rarity: 'common',
               text: (u) => 'Gain ' + (u ? 7 : 5) + ' Block. Apply 2 Burn to a random enemy.' },
  readblow:  { name: 'Read the Blow', cost: 1, type: 'attack', target: 'enemy', rarity: 'common',
               text: (u) => 'Deal ' + (u ? 9 : 7) + ' damage. +' + (u ? 8 : 6) + ' if it intends to attack.' },
  sidestep:  { name: 'Sidestep', cost: 1, type: 'skill', target: 'self', rarity: 'common',
               text: (u) => 'Gain ' + (u ? 8 : 5) + ' Block. Draw 1 card.' },
  quickjab:  { name: 'Quick Jab', cost: 0, type: 'attack', target: 'enemy', rarity: 'common',
               text: (u) => 'Deal ' + (u ? 6 : 4) + ' damage.' },
  sap:       { name: 'Sap', cost: 1, type: 'skill', target: 'enemy', rarity: 'common',
               text: (u) => 'Apply ' + (u ? 3 : 2) + ' Weak. (Attacks deal 25% less.)' },
  refusal:   { name: 'Refusal', cost: 0, type: 'skill', target: 'self', rarity: 'common',
               text: (u) => 'Gain ' + (u ? 7 : 4) + ' Block. Gain 1 Ember. Exhaust.' },
  kindle:    { name: 'Kindle', cost: 0, type: 'skill', target: 'self', rarity: 'common',
               text: (u) => 'Gain ' + (u ? 2 : 1) + ' Ember' + (u ? 's' : '') + ' to bank or carry. Exhaust.' },
  ricochet:  { name: 'Ricochet', cost: 1, type: 'attack', target: 'enemy', rarity: 'common',
               text: (u) => 'Deal ' + (u ? 7 : 5) + ' damage. Deal ' + (u ? 5 : 3) + ' to all other enemies.' },
  // --- uncommons (12) ---
  ironwall:  { name: 'Iron Wall', cost: 2, type: 'skill', target: 'self', rarity: 'uncommon',
               text: (u) => 'Gain ' + (u ? 16 : 12) + ' Block.' },
  slam:      { name: 'Shield Slam', cost: 1, type: 'attack', target: 'enemy', rarity: 'uncommon',
               text: (u) => 'Deal damage equal to your Block' + (u ? ' +4' : '') + '.' },
  cinderfall:{ name: 'Cinderfall', cost: 2, type: 'attack', target: 'all', rarity: 'uncommon',
               text: (u) => 'Deal ' + (u ? 10 : 8) + ' damage to ALL enemies. Apply 2 Burn to all.' },
  drain:     { name: 'Ash Drain', cost: 1, type: 'attack', target: 'enemy', rarity: 'uncommon',
               text: (u) => 'Deal ' + (u ? 9 : 7) + ' damage. Heal ' + (u ? 5 : 3) + ' HP.' },
  focus:     { name: 'Forge Focus', cost: 1, type: 'power', target: 'self', rarity: 'uncommon',
               text: (u) => 'Gain ' + (u ? 3 : 2) + ' Strength. (Attacks deal more.)' },
  anchor:    { name: 'Anchor', cost: 1, type: 'power', target: 'self', rarity: 'uncommon',
               text: (u) => 'Your Block no longer expires' + (u ? '. Gain 6 Block now' : '') + '.' },
  secondwind:{ name: 'Second Wind', cost: 1, type: 'skill', target: 'self', rarity: 'uncommon',
               text: (u) => 'Heal ' + (u ? 12 : 8) + ' HP. Exhaust.' },
  emberbrand:{ name: 'Emberbrand', cost: 2, type: 'attack', target: 'enemy', rarity: 'uncommon',
               text: (u) => 'Deal ' + (u ? 12 : 10) + ' damage, +2 per Ember you hold.' },
  bankguard: { name: 'Banked Guard', cost: 1, type: 'skill', target: 'self', rarity: 'uncommon',
               text: (u) => 'Gain ' + (u ? 7 : 5) + ' Block, +2 per Ember you hold.' },
  cinderveil:{ name: 'Cinder Veil', cost: 1, type: 'skill', target: 'self', rarity: 'uncommon',
               text: (u) => 'Gain ' + (u ? 9 : 6) + ' Block. Apply 1 Weak to ALL enemies.' },
  pyre:      { name: 'Pyre', cost: 2, type: 'attack', target: 'all', rarity: 'uncommon',
               text: (u) => 'Deal ' + (u ? 8 : 6) + ' damage to ALL, +2 per Burn on each.' },
  lifebrand: { name: 'Lifebrand', cost: 2, type: 'attack', target: 'enemy', rarity: 'uncommon',
               text: (u) => 'Deal ' + (u ? 15 : 12) + ' damage. Heal 2 HP per Ember you hold.' },
  // --- rares (7) ---
  barrage:   { name: 'Ember Barrage', cost: 2, type: 'attack', target: 'enemy', rarity: 'rare',
               text: (u) => 'Deal ' + (u ? 4 : 3) + ' damage 4 times. Apply 1 Burn each hit.' },
  inferno:   { name: 'Inferno Heart', cost: 3, type: 'attack', target: 'all', rarity: 'rare',
               text: (u) => 'Deal ' + (u ? 26 : 20) + ' damage to ALL enemies.' },
  gamble:    { name: 'Loaded Dice', cost: 0, type: 'skill', target: 'self', rarity: 'rare',
               text: (u) => 'Draw ' + (u ? 3 : 2) + ' cards. Gain 1 Energy.' },
  carryflame:{ name: 'Carry the Flame', cost: 1, type: 'power', target: 'self', rarity: 'rare',
               text: (u) => 'Gain ' + (u ? 2 : 1) + ' Strength, +1 per 2 Embers you hold.' },
  surge:     { name: 'Second Surge', cost: 0, type: 'skill', target: 'self', rarity: 'rare',
               text: (u) => 'Gain 2 Energy. Lose ' + (u ? 2 : 3) + ' HP. Exhaust.' },
  ashstorm:  { name: 'Ashstorm', cost: 3, type: 'attack', target: 'all', rarity: 'rare',
               text: (u) => 'Deal ' + (u ? 16 : 12) + ' damage to ALL. Apply 2 Weak to all.' },
  lastrefusal:{ name: 'Last Refusal', cost: 2, type: 'attack', target: 'enemy', rarity: 'rare',
               text: (u) => 'Deal ' + (u ? 16 : 12) + ' damage. Gain 2 Embers. Gain 6 Block.' },
};

export const STARTER_DECK = ['strike', 'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard', 'ember'];

// The 12 relics. Six bend the skip / bank / carry decision itself.
export const RELICS = {
  kettle:    { name: 'Ember Kettle', text: 'At the start of combat, apply 3 Burn to all enemies.' },
  whetstone: { name: 'Whetstone', text: 'Start each combat with 1 Strength.' },
  aegis:     { name: 'Aegis Charm', text: 'Start each combat with 8 Block.' },
  lantern:   { name: 'Dawn Lantern', text: 'Draw 1 extra card on your first turn.' },
  coinpurse: { name: 'Coin Purse', text: 'Gain 25% more gold from battles.' },
  heartwood: { name: 'Heartwood', text: 'Max HP +12. Heal 12 now.' },
  skipcoin:  { name: "Skipper's Coin", text: 'Skipping a draft grants +4 extra gold.' },
  emberjar:  { name: 'Ember Jar', text: 'BANK heals 3 HP per Ember instead of 2.' },
  carrycloak:{ name: 'Carry Cloak', text: 'CARRY costs no HP when the next combat starts.' },
  thornmail: { name: 'Thornmail', text: 'When an enemy hits you, it takes 2 damage.' },
  swiftboots:{ name: 'Swift Boots', text: 'Gain 1 extra Energy on your first turn.' },
  bloodstone:{ name: 'Bloodstone', text: 'Heal 8 HP when you win an elite battle.' },
};

export function cardName(entry) {
  return CARDS[entry.id].name + (entry.up ? '+' : '');
}
export function cardText(entry) {
  return CARDS[entry.id].text(entry.up);
}
export function rewardPool() {
  return Object.keys(CARDS).filter(id => CARDS[id].rarity !== 'starter');
}
