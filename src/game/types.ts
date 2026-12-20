/** Board coordinates are zero-based. Positive y points south (world +Z). */
export type Point = { x: number; y: number };
export type Room = Point & { width: number; height: number };
export type Slot = 'weapon' | 'shield' | 'outfit';
export type Gear = Record<Slot, number>;
export type Item = 'potion' | 'dew' | 'seal';
export type EnemyKind = 'slime' | 'wisp' | 'crab' | 'fox' | 'boss';
export type Phase = 'playing' | 'won' | 'lost';
export type Stats = { attack: number; defense: number; range: number; crit: number };
export type Equipment = Stats & {
  name: string;
  description: string;
  rarity: string;
};
export type Player = Point & {
  facing: Point;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  nextXp: number;
  gear: Gear;
  owned: Record<Slot, number[]>;
  items: Record<Item, number>;
  charge: number;
  /** Previous player positions, oldest first. Current position is excluded. */
  trail: Point[];
};
export type Enemy = Point & {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  xp: number;
  facing: Point;
  cooldown: number;
  stunned: number;
  /** Threatened cells for a special attack on the next turn. */
  warning: Point[];
  target: Point | null;
  alert: number;
};
export type Loot = Point & { id: number } & (
  | { kind: 'gear'; slot: Slot; index: number }
  | { kind: 'item'; item: Item }
);
export type Dungeon = {
  width: number;
  height: number;
  /** All matrices indexed as [y][x]. 0 = wall, 1 = walkable floor. */
  tiles: number[][];
  seen: boolean[][];
  visible: boolean[][];
  stairs: Point;
  rooms: Room[];
};
export type GameState = {
  version: 1;
  seed: number;
  rng: number;
  floor: number;
  turn: number;
  kills: number;
  phase: Phase;
  player: Player;
  map: Dungeon;
  enemies: Enemy[];
  loot: Loot[];
  log: string[];
  nextId: number;
};
export type Action =
  | { type: 'move' | 'face'; dx: number; dy: number }
  | { type: 'attack' | 'wait' | 'skill' | 'stairs' }
  | { type: 'use'; item: Item }
  | { type: 'equip'; slot: Slot; index: number };
/** Actor 0 is always the heroine. For damage, heal and death actor is the recipient. */
export type GameEvent = Point & {
  type: 'move' | 'attack' | 'damage' | 'death' | 'heal' | 'level' | 'pickup' |
    'equip' | 'skill' | 'guard' | 'use' | 'stairs' | 'win' | 'lose' | 'warning' | 'stun';
  actor: number;
  from?: Point;
  target?: number;
  amount?: number;
  critical?: boolean;
  blocked?: boolean;
  path?: Point[];
  loot?: Loot;
  item?: Item;
};
export type StepResult = {
  state: GameState;
  events: GameEvent[];
  spent: boolean;
  /** Localized feedback when action was rejected. */
  reason?: string;
};
