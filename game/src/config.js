// SKIPBOUND tuning: canvas, palette, run structure.
// The twist in one line: read every intent, refuse the draft, bank the ember.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const MAP_ROWS = 9; // rows 0..7 of rooms, row 8 is the boss: the run ends there
export const START_HP = 82;
export const START_GOLD = 55;
export const ENERGY_PER_TURN = 3;
export const HAND_SIZE = 5;

// Draft-with-skip + bank-vs-carry numbers (single source of truth for UI/tests).
export const SKIP_GOLD = 6;        // skipping a draft pays this much gold…
export const SKIP_EMBERS = 1;      // …and banks this many Embers into your pool
export const BANK_HEAL_PER_EMBER = 2;   // BANK: safe heal per Ember
export const CARRY_HP_PER_EMBER = 1;    // CARRY: HP paid per Ember when next combat starts

export const COLORS = {
  bg: '#170f14', panel: '#2a1a20', panelEdge: '#7a4a3a',
  text: '#fff3e0', dim: '#d8bfa5', ember: '#ff8c42', flame: '#ffb703',
  hp: '#e63946', block: '#4cc9f0', energy: '#ffd166', gold: '#ffcf4d',
  attack: '#ff5d5d', skill: '#57cc99', power: '#b388ff', curse: '#8d6e63',
  enemy: '#4a2430', boss: '#6e1423', hero: '#0e7c86', heroTrim: '#ffd166',
};
