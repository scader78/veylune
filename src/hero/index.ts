import { Group, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type Gear = { weapon: number; shield: number; outfit: number };
export type HeroAction = 'idle' | 'walk' | 'attack' | 'skill' | 'guard' | 'hurt' | 'use' | 'victory' | 'defeat';
export interface Hero {
  readonly root: Group;
  equip(gear: Gear): void;
  update(dt: number): void;
  play(action: HeroAction): void;
  dispose(): void;
}

const duration = { idle: Infinity, walk: Infinity, attack: 0.40, skill: 0.70, guard: 0.42, hurt: 0.27,
  use: 0.55, victory: 0.78, defeat: 0.75 } satisfies Record<HeroAction, number>;
const slots = ['weapon', 'shield', 'outfit'] as const;
const unarmed = { weapon: 0, shield: 0, outfit: 0 };
let blueprint: Promise<Group> | undefined;
let users = 0;

// The hierarchy is a rigid joint rig, so clones can share every geometry and material.
export async function createHero(): Promise<Hero> {
  if (!blueprint) {
    const url = new URL('./models/heroine/mio.glb', document.baseURI);
    blueprint = new GLTFLoader().loadAsync(url.href).then(({ scene }) => {
      const materials = new Set<MeshStandardMaterial>();
      scene.traverse(node => {
        if (!(node instanceof Mesh)) return;
        node.castShadow = true;
        node.receiveShadow = false;
        const list = Array.isArray(node.material) ? node.material : [node.material];
        for (const mat of list) if (mat instanceof MeshStandardMaterial) materials.add(mat);
      });
      for (const mat of materials) {
        // Retain local colours in the cool, dim light of the dungeon.
        mat.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', [
            'outgoingLight = mix(outgoingLight, diffuseColor.rgb, 0.34);',
            '#include <opaque_fragment>',
          ].join('\n'));
        };
      }
      return scene;
    }).catch((error: unknown) => {
      blueprint = undefined;
      throw error;
    });
  }
  const original = await blueprint;
  const model = original.clone(true);
  const hero = bindHero(model, () => {
    if (--users > 0) return;
    blueprint = undefined;
    const disposed = new Set<MeshStandardMaterial>();
    original.traverse(node => {
      if (!(node instanceof Mesh)) return;
      node.geometry.dispose();
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of materials) if (m instanceof MeshStandardMaterial && !disposed.has(m)) {
        disposed.add(m);
        m.map?.dispose();
        m.dispose();
      }
    });
  });
  users++;
  return hero;
}

/** Bind one imported Mio rig. This entry also permits headless validation of the GLB. */
export function bindHero(model: Group, release?: () => void): Hero {
  const root = new Group();
  root.name = 'Mio';
  root.add(model);
  const nodes = new Map<string, Object3D>();
  const poses = new Map<string, { weights: number[]; index: number }[]>();
  const equipment: Record<keyof Gear, Object3D[][]> = {
    weapon: [[], [], []], shield: [[], [], []], outfit: [[], [], []],
  };
  model.traverse(node => {
    nodes.set(node.name, node);
    if (node instanceof Mesh && node.morphTargetDictionary && node.morphTargetInfluences) {
      for (const [name, index] of Object.entries(node.morphTargetDictionary)) {
        const channels = poses.get(name) ?? [];
        channels.push({ weights: node.morphTargetInfluences, index });
        poses.set(name, channels);
      }
    }
    const part = /^(weapon|shield|outfit)_([012])_/.exec(node.name);
    if (part) equipment[part[1] as keyof Gear][Number(part[2])]!.push(node);
  });
  function morph(name: string, amount: number) {
    const channels = poses.get(name);
    if (!channels) return;
    for (const { weights, index } of channels) weights[index] = amount;
  }
  function joint(name: string) {
    const found = nodes.get('Mio' + name);
    if (!found) throw new Error('Missing Mio joint: ' + name);
    return found;
  }
  const hip = joint('Hip'), core = joint('Core'), head = joint('Head'), tie = joint('Tie');
  const sides = (['R', 'L'] as const).map((side, index) => ({
    sign: index === 0 ? -1 : 1,
    arm: joint('Arm' + side), elbow: joint('Elbow' + side), hand: joint('Hand' + side),
    thigh: joint('Thigh' + side), knee: joint('Knee' + side), hair: joint('Bob' + side),
    eye: joint('Eye' + side),
  }));
  const hipOrigin = hip.position.clone();
  let gear: Gear = { ...unarmed };
  let action: HeroAction = 'idle', clock = 0, elapsed = 0, disposed = false;
  function equip(next: Gear) {
    for (const id of slots) {
      if (!Number.isInteger(next[id]) || next[id] < -1 || next[id] > 2) {
        throw new RangeError('Unknown ' + id + ' index: ' + next[id]);
      }
    }
    gear = { ...next, outfit: Math.max(0, next.outfit) };
    for (const id of slots) {
      equipment[id].forEach((group, index) => {
        for (const part of group) part.visible = gear[id] === index;
      });
    }
    root.userData.gear = { ...gear };
  }
  function play(next: HeroAction) {
    if (disposed) return;
    if (next === action && ['walk', 'idle', 'victory', 'defeat'].includes(next)) return;
    elapsed = 0;
    action = next;
  }
  function update(dt: number) {
    if (disposed || !Number.isFinite(dt)) return;
    clock += Math.max(0, dt);
    elapsed += Math.max(0, dt);
    if (elapsed >= duration[action] && action !== 'victory' && action !== 'defeat') {
      action = 'idle';
      elapsed = 0;
    }
    const u = Math.min(1, elapsed / duration[action]);
    const wave = Math.sin(Math.PI * u);
    const ease = u * u * (3 - 2 * u);
    const stride = action === 'walk' ? Math.sin(elapsed * 13.5) : 0;
    const breath = Math.sin(clock * 2.25);
    const attack = action === 'attack' ? wave : 0;
    const slash = action === 'attack' ? Math.sin(u * Math.PI * 2) : 0;
    const burst = action === 'skill' ? wave : 0;
    const block = action === 'guard' ? wave : 0;
    const flinch = action === 'hurt' ? wave : 0;
    const use = action === 'use' ? wave : 0;
    const victory = action === 'victory' ? ease : 0;
    const defeat = action === 'defeat' ? ease : 0;
    const weight = Math.sin(clock * 1.3) * 0.017;
    const blink = Math.exp(-Math.pow(((clock + 1.9) % 4.17 - 1.05) * 21, 2));
    morph('Blink', Math.max(blink, defeat, flinch * .7, use * .88));
    morph('Smile', Math.max(use * .4, victory * .76));
    morph('Focus', Math.max(attack, burst, block * .8, flinch, defeat));
    hip.position.copy(hipOrigin);
    hip.position.y += Math.abs(stride) * 0.028 - attack * 0.05 - block * 0.04 - defeat * 0.42;
    hip.position.z += attack * 0.075 - flinch * 0.06;
    hip.rotation.set(-flinch * 0.12, -stride * 0.08, weight * 0.5);
    core.rotation.set(0.012 * breath + 0.11 * attack - 0.16 * flinch + 0.38 * defeat,
      0.08 * stride + 0.28 * attack - 0.32 * slash + 0.85 * burst - 0.32 * block, weight);
    head.rotation.set(-0.026 - breath * 0.014 + 0.1 * use + 0.35 * defeat - 0.09 * victory,
      -core.rotation.y * 0.56 + Math.sin(clock * 0.96) * 0.055, -weight * 1.7 - 0.12 * victory);
    tie.rotation.set(-0.08 * breath - 0.28 * Math.abs(stride), weight * 2, 0.05 * breath + 0.33 * burst);
    for (const { sign, arm, elbow, hand, thigh, knee, hair, eye } of sides) {
      const right = sign < 0;
      const armSwing = stride * sign;
      const strike = gear.weapon === 1 ? 0.84 * attack : 1.23 * attack - 0.54 * slash;
      arm.rotation.set(0.28 * armSwing - (right ? strike + burst * 1.55 + victory * 0.6 : block * 0.67 + use * 0.47),
        sign * 0.04, sign * (0.08 + 0.015 * breath + 0.12 * flinch + (right ? 0.25 * attack : 0.26 * burst)));
      elbow.rotation.set(-0.20 - 0.038 * breath - (right ? 0.14 * attack + 0.5 * victory : 0.32 * block + 0.83 * use),
        (right ? attack * 0.73 : -block * 0.48), 0);
      hand.rotation.set(right ? -0.15 * attack + 0.15 * victory : 0.03, 0, right ? 0.25 * slash : 0);
      thigh.rotation.set(-0.40 * armSwing - 0.17 * attack - 0.96 * defeat, 0, 0);
      knee.rotation.x = Math.max(0, armSwing) * 0.55 + 0.28 * attack + 1.92 * defeat;
      hair.rotation.set(Math.sin(clock * 3.5 + sign) * 0.026 + 0.14 * stride - 0.18 * attack, 0,
        sign * (Math.abs(stride) * 0.07 + 0.10 * burst));
      if (!poses.has('Blink')) eye.scale.y = Math.max(0.015, 1 - blink - defeat);
    }
  }
  equip(unarmed);
  update(0);
  return {
    root, equip, play, update,
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      root.clear();
      release?.();
    },
  };
}
