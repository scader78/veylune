import { Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetURL } from '../resources.ts';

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
const defaultGear = { weapon: 0, shield: 0, outfit: 0 };
// Axes in the weapon and shield sockets, matching tools/art/arsenal.py.
const bladeAxes = [
  new Vector3(-.53, .68, .49), new Vector3(-.175, .92, .28), new Vector3(-.60, .72, .30),
].map(axis => axis.normalize());
const shieldAxis = new Vector3(.55, 0, .835).normalize();
type Detail = 'portrait' | 'field';
type Asset = { file: string; users: number; blueprint?: Promise<Group> };
const assets: Record<Detail, Asset> = {
  portrait: { file: 'mio.glb', users: 0 },
  field: { file: 'mio-field.glb', users: 0 },
};

// The hierarchy is a rigid joint rig, so clones can share every geometry and material.
export async function createHero(detail: Detail = 'portrait'): Promise<Hero> {
  const asset = assets[detail];
  if (!asset.blueprint) {
    const url = assetURL('models/heroine/' + asset.file);
    asset.blueprint = new GLTFLoader().loadAsync(url.href).then(({ scene }) => {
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
      asset.blueprint = undefined;
      throw error;
    });
  }
  const blueprint = asset.blueprint;
  const original = await blueprint;
  function release() {
    if (--asset.users > 0 || asset.blueprint !== blueprint) return;
    asset.blueprint = undefined;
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
  }
  asset.users++;
  try {
    return bindHero(original.clone(true), release);
  } catch (error) {
    // A syntactically valid GLB can still be missing a joint or a slot.
    // Discard the broken template so a retry fetches a working model.
    release();
    throw error;
  }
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
  for (const slot of slots) {
    equipment[slot].forEach((parts, index) => {
      if (!parts.length) throw new Error(`Missing Mio equipment: ${slot}_${index}`);
    });
  }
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
  const aim = new Vector3(), parent = new Quaternion(), goal = new Quaternion();
  let gear: Gear = { ...defaultGear };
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
    morph('Bend', Math.max(.41 * Math.abs(stride), .22 * attack, .21 * block, defeat));
    hip.position.copy(hipOrigin);
    hip.position.y += Math.abs(stride) * 0.018 - attack * 0.025 - block * 0.026 - defeat * 0.381;
    hip.position.z += attack * 0.075 - flinch * 0.06 - defeat * .075;
    hip.rotation.set(-flinch * 0.12, -stride * 0.08, weight * 0.5);
    core.rotation.set(0.012 * breath + 0.14 * attack - 0.16 * flinch + 0.38 * defeat,
      0.08 * stride + 0.22 * attack - 0.24 * slash + 0.58 * burst - 0.36 * block, weight);
    head.rotation.set(-0.026 - breath * 0.014 + 0.1 * use + 0.35 * defeat - 0.09 * victory,
      -core.rotation.y * 0.56 + Math.sin(clock * 0.96) * 0.055, -weight * 1.7 - 0.12 * victory);
    tie.rotation.set(0.06 * breath + 0.23 * Math.abs(stride) + .22 * attack + .16 * burst,
      weight * 2 + .091 * stride, 0.05 * breath + 0.18 * burst);
    for (const { sign, arm, elbow, hand, thigh, knee, hair, eye } of sides) {
      const right = sign < 0;
      const armSwing = stride * sign;
      const spear = gear.weapon === 1;
      const strike = spear ? 1.02 * attack : (gear.weapon === 2 ? 1.06 : .94) * attack + .14 * slash;
      arm.rotation.set(0.28 * armSwing - (right ? strike + burst * 1.42 + victory * 0.54 : block * 0.68 + use * 0.36),
        sign * 0.04, sign * (0.10 + 0.015 * breath + 0.12 * flinch + (right ? 0.11 * attack + .25 * burst : 0.26 * burst)));
      elbow.rotation.set(-0.24 - 0.038 * breath - (right ? 0.21 * attack + 0.48 * victory : 0.44 * block + 0.83 * use),
        right ? attack * 0.34 : -block * 0.36, 0);
      hand.rotation.set(.12, 0, 0);
      // Counter-rotate the wrist as the elbow rises. This keeps the edge leading,
      // the spear point forward and the decorated side of a raised shield outward.
      const axis = right ? bladeAxes[gear.weapon] : gear.shield >= 0 ? shieldAxis : undefined;
      const amount = right ? attack + burst + victory : block;
      if (amount && axis) {
        if (!right) aim.set(.025, .12, 1);
        else if (burst) aim.set(.21, .74, .70);
        else if (victory) aim.set(-.74, .94, .31);
        else if (spear) aim.set(.14, .04, 1);
        else aim.set(.21 - .87 * slash, .10 + .45 * slash, .94 - .15 * Math.abs(slash));
        parent.copy(hip.quaternion).multiply(core.quaternion).multiply(arm.quaternion)
          .multiply(elbow.quaternion).invert();
        goal.setFromUnitVectors(axis, aim.normalize()).premultiply(parent);
        hand.quaternion.slerp(goal, amount * (2 - amount));
      }
      thigh.rotation.set(-0.40 * armSwing - .244 * block - 0.24 * attack - 0.96 * defeat, 0, 0);
      knee.rotation.x = Math.max(0, armSwing) * 0.55 + .48 * attack + .50 * block + 1.92 * defeat;
      hair.rotation.set(Math.sin(clock * 3.5 + sign) * 0.026 + 0.14 * stride - 0.18 * attack, 0,
        sign * (Math.abs(stride) * 0.07 + 0.10 * burst));
      if (!poses.has('Blink')) eye.scale.y = Math.max(0.015, 1 - blink - defeat);
    }
  }
  equip(defaultGear);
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
