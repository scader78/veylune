import type { EnemyKind, Equipment, Gear, Item, Player, Slot, Stats } from './types.ts';

export const MAX_CHARGE = 6;
export const TRAIL_LENGTH = 4;
export const FLOOR_NAMES = ['星垂の参道', '翠雨の回廊', '深藍の庭', '鏡花の祭壇', '月蝕の御座'];
export const LAST_FLOOR = FLOOR_NAMES.length;
export const SLOTS: Slot[] = ['weapon', 'shield', 'outfit'];
export const CONSUMABLES: Item[] = ['potion', 'dew', 'seal'];
export const LOG_LIMIT = 48;

type Entry = { name: string; description: string };

export const ITEMS: Record<Item, Entry> = {
  potion: { name: '月雫の薬', description: '澪のHPを最大値の半分ほど回復する。' },
  dew: { name: '星の露', description: '月縫いの力を満たす。足跡がなくても使える。' },
  seal: { name: '凪の札', description: '周囲3マスの見えている敵を2行動ぶん足止めし、攻撃の予兆を消す。' },
};

export const ENEMIES: Record<EnemyKind, Entry> = {
  slime: { name: '灯水母', description: '淡い灯りを揺らして漂う。近づいた獲物を触手で打つ。' },
  wisp: { name: '面燈', description: '離れた場所から狐火を放つ。予兆のマスから離れよう。' },
  crab: { name: '武者蟹', description: '甲羅の硬い守り手。大鋏を振り上げたら、一歩離れるとよい。' },
  fox: { name: '宵狐', description: '足音もなく二歩を駆ける。追われたら、足跡に月の糸を通そう。' },
  boss: { name: '月蝕の主', description: '月を隠す宮の守り神。命が半分を切ると、角から放つ光が強まる。' },
};

function gear(name: string, rarity: string, description: string, bonus: Partial<Stats>): Equipment {
  return { name, rarity, description, attack: 0, defense: 0, range: 0, crit: 0, ...bonus };
}

/** The array order is also the model index in the three independent 3D slots. */
export const EQUIPMENT: Record<Slot, Equipment[]> = {
  weapon: [
    gear('朧切', '常', '会心の一撃で月縫いの力をさらに2つ得る。', { attack: 4, crit: 15, range: 1 }),
    gear('翠雨の長槍', '稀', '直線2マスを貫く。通路に敵を誘い込もう。', { attack: 6, range: 2 }),
    gear('月墜の大剣', '神秘', 'ひと振りで隣り合う他の敵にも半分の威力を与える。', { attack: 9, range: 1 }),
  ],
  shield: [
    gear('宵の丸盾', '常', '待機して攻撃を受けるたび、月縫いの力を1つ得る。', { defense: 2 }),
    gear('若葉の盾', '稀', '隣り合う敵に攻撃されると3ダメージを返す。', { defense: 3 }),
    gear('白金の御盾', '神秘', '予兆のある攻撃から受けるダメージを半減する。', { defense: 5 }),
  ],
  outfit: [
    gear('宵の狩衣', '常', '夜に溶ける藍染めの狩衣。会心率が5％上がる。', { defense: 1, crit: 5 }),
    gear('翡翠の羽織', '稀', '息づく翠の文様。敵を倒すごとにHPを2回復する。', { attack: 1, defense: 2 }),
    gear('月白の礼装', '神秘', '月光を編み込んだ礼装。月縫いを放つとHPを8回復する。', { attack: 2, defense: 4 }),
  ],
};

/** crit is a percentage, not a probability in [0, 1]. */
export function stats(player: Player, equipment: Gear = player.gear): Stats {
  const level = player.level - 1;
  const result = {
    attack: 4 + 2 * level,
    defense: 1 + Math.floor(level / 2),
    range: 1,
    crit: 5,
  };
  for (const slot of SLOTS) {
    const piece = EQUIPMENT[slot][equipment[slot]];
    if (!piece) continue;
    result.attack += piece.attack;
    result.defense += piece.defense;
    result.range = Math.max(result.range, piece.range);
    result.crit += piece.crit;
  }
  return result;
}

export function xpThreshold(level: number): number {
  return 12 + 10 * (level - 1);
}

export function maxHealth(level: number): number {
  return 38 + 6 * (level - 1);
}
