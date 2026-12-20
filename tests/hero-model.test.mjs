import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bindHero } from '../src/hero/index.ts';
import { EQUIPMENT, SLOTS } from '../src/game/data.ts';
import { makeFieldModel } from '../tools/art/field.mjs';

const bytes = await readFile(new URL('../public/models/heroine/mio.glb', import.meta.url));
const glb = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const { scene } = await new GLTFLoader().parseAsync(glb, '');
const fieldBytes = await readFile(new URL('../public/models/heroine/mio-field.glb', import.meta.url));
const fieldGLB = fieldBytes.buffer.slice(fieldBytes.byteOffset, fieldBytes.byteOffset + fieldBytes.byteLength);
const { scene: fieldScene } = await new GLTFLoader().parseAsync(fieldGLB, '');
const identity = { weapon: 0, shield: 0, outfit: 0 };
const partName = /^(weapon|shield|outfit)_(\d+)_/;
const pivots = {
  weapon: ['MioHandR'],
  shield: ['MioHandL'],
  outfit: ['MioArmL', 'MioArmR', 'MioElbowL', 'MioElbowR', 'MioHip', 'MioCore', 'MioSkirt', 'MioTie'],
};

function meshes(hero) {
  const found = [];
  hero.root.updateMatrixWorld(true);
  hero.root.traverseVisible(object => { if (object.isMesh) found.push(object); });
  return found;
}

function fixed(visible) {
  return visible.filter(m => !partName.test(m.name)).map(m => ({
    name: m.name, id: m.uuid, material: m.material.uuid, geometry: m.geometry.uuid,
    matrix: m.matrixWorld.toArray(), weights: m.morphTargetInfluences?.slice(),
  }));
}

function inspect(visible, gear) {
  for (const slot of SLOTS) {
    const equipped = visible.filter(m => m.name.startsWith(slot + '_'));
    const expected = gear[slot] === -1 ? [] : pivots[slot];
    assert.deepEqual([...new Set(equipped.map(m => m.parent.name))].sort(), [...expected].sort());
    for (const mesh of equipped) {
      assert.ok(mesh.name.startsWith(`${slot}_${gear[slot]}_`), `Unexpected part ${mesh.name}`);
      assert.ok(mesh.geometry.getAttribute('position').count > 3);
      assert.ok(mesh.geometry.getAttribute('color'), 'The exported vertex colours are required');
      assert.ok(mesh.geometry.getAttribute('normal'));
    }
  }
}

test('actual GLB exposes all 27 loadouts without changing the body, face, bob, eyes or pose', () => {
  const hero = bindHero(scene.clone());
  const baseline = fixed(meshes(hero));
  const appearance = new Set();
  for (const name of ['MioFace', 'MioLips', 'MioBrow', 'MioCrown', 'MioBob_BobL', 'MioBob_BobR',
    'MioIris_EyeL', 'MioIris_EyeR', 'MioBody', 'MioLeg', 'MioBoot', 'MioHands', 'MioMoon']) {
    assert.ok(baseline.some(m => m.name.startsWith(name + '_')), `Missing fixed part ${name}`);
  }
  for (const weapon of EQUIPMENT.weapon.keys()) {
    for (const shield of EQUIPMENT.shield.keys()) {
      for (const outfit of EQUIPMENT.outfit.keys()) {
        const gear = { weapon, shield, outfit };
        hero.equip(gear);
        const visible = meshes(hero);
        inspect(visible, gear);
        assert.deepEqual(fixed(visible), baseline);
        appearance.add(visible.map(m => m.geometry.uuid).join(','));
      }
    }
  }
  assert.equal(appearance.size, 27);
  hero.dispose();
});

test('unequipping restores the standard costume, empty hands and a valid atomic selection', () => {
  const hero = bindHero(scene.clone());
  inspect(meshes(hero), identity);
  hero.equip({ weapon: 2, shield: 1, outfit: 2 });
  hero.equip({ weapon: -1, shield: -1, outfit: -1 });
  const bareHands = { weapon: -1, shield: -1, outfit: 0 };
  inspect(meshes(hero), bareHands);
  for (const slot of SLOTS) {
    for (const value of [-2, .5, 3, NaN]) {
      assert.throws(() => hero.equip({ ...identity, [slot]: value }), RangeError);
      inspect(meshes(hero), bareHands);
    }
  }
  hero.dispose();
});

test('instances can share the same GLB without leaking expression, animation or gear', () => {
  let released = 0;
  const preview = bindHero(scene.clone(), () => released++);
  const field = bindHero(scene.clone());
  const inGame = fixed(meshes(field));
  const gear = { weapon: 2, shield: 2, outfit: 2 };
  preview.equip(gear);
  for (const action of ['walk', 'attack', 'guard', 'skill', 'use', 'hurt', 'victory', 'defeat', 'idle']) {
    preview.play(action);
    preview.update(.16);
    const current = meshes(preview);
    inspect(current, gear);
    for (const mesh of current) {
      assert.ok(mesh.matrixWorld.elements.every(Number.isFinite));
      assert.ok(mesh.morphTargetInfluences?.every(n => n >= 0 && n <= 1) ?? true);
    }
    assert.deepEqual(fixed(meshes(field)), inGame);
    inspect(meshes(field), identity);
  }
  preview.dispose();
  preview.dispose();
  assert.equal(released, 1);
  assert.deepEqual(fixed(meshes(field)), inGame);
  field.dispose();
});

test('Mio uses real facial shape keys, and both hand grips touch the corresponding hand', () => {
  const hero = bindHero(scene.clone());
  function weights(name) {
    return meshes(hero).filter(m => m.morphTargetDictionary?.[name] !== undefined)
      .map(m => m.morphTargetInfluences[m.morphTargetDictionary[name]]);
  }
  for (const [action, age, key] of [['attack', .20, 'Focus'], ['victory', .82, 'Smile'], ['defeat', .81, 'Blink']]) {
    hero.play(action);
    hero.update(age);
    assert.equal(weights(key).length, 2);
    assert.ok(weights(key).every(value => value > .7));
  }
  hero.play('idle');
  hero.update(.1);
  for (let i = 0; i < 3; i++) {
    hero.equip({ weapon: i, shield: i, outfit: i });
    const visible = meshes(hero);
    for (const [slot, side] of [['weapon', 'R'], ['shield', 'L']]) {
      const hand = visible.find(m => m.name.startsWith('MioHands_Hand' + side));
      const bounds = new Box3().setFromObject(hand, true);
      const p = new Vector3();
      const gripTouchesFingers = visible.filter(m => m.name.startsWith(slot + '_')).some(mesh => {
        const position = mesh.geometry.getAttribute('position');
        for (let n = 0; n < position.count; n++) {
          p.fromBufferAttribute(position, n).applyMatrix4(mesh.matrixWorld);
          if (bounds.containsPoint(p)) return true;
        }
        return false;
      });
      assert.ok(gripTouchesFingers, `${slot} ${i} lost its handle`);
    }
  }
  hero.dispose();
});

test('the overhead LOD is generated from the portrait GLB and preserves all 27 loadouts', async () => {
  assert.ok(fieldBytes.equals(await makeFieldModel(bytes)), 'Stale model. Run node tools/art/field.mjs');
  const portrait = bindHero(scene.clone()), field = bindHero(fieldScene.clone());
  const baseline = fixed(meshes(field));
  function signature(visible) {
    return visible.map(m => [m.name, m.parent.name, m.material.name, m.matrixWorld.toArray(), m.morphTargetDictionary]);
  }
  for (const weapon of EQUIPMENT.weapon.keys()) {
    for (const shield of EQUIPMENT.shield.keys()) {
      for (const outfit of EQUIPMENT.outfit.keys()) {
        const gear = { weapon, shield, outfit };
        portrait.equip(gear);
        field.equip(gear);
        const visible = meshes(field);
        inspect(visible, gear);
        assert.deepEqual(fixed(visible), baseline);
        assert.deepEqual(signature(visible), signature(meshes(portrait)));
        const triangles = visible.reduce((total, m) => total + m.geometry.index.count / 3, 0);
        assert.ok(triangles < 38_000, `Overhead vertex budget exceeded: ${triangles} triangles`);
      }
    }
  }
  portrait.dispose();
  field.dispose();
});

test('the forward axis leads the strike, the shield faces outward, and the skirt flexes', () => {
  for (const source of [scene, fieldScene]) {
    const hero = bindHero(source.clone());
    const vec = new Vector3();
    for (let i = 0; i < 3; i++) {
      hero.equip({ weapon: i, shield: i, outfit: i });
      hero.play('attack');
      hero.update(.20);
      const blade = meshes(hero).find(m => m.name.startsWith('weapon_'));
      const reach = new Box3().setFromObject(blade, true).max.z - blade.parent.getWorldPosition(vec).z;
      assert.ok(reach > (i === 1 ? .95 : .72), `Blade ${i} points the wrong way`);
      hero.play('guard');
      hero.update(.21);
      const shield = meshes(hero).find(m => m.name.startsWith('shield_'));
      const front = vec.set(.55, 0, .835).transformDirection(shield.matrixWorld);
      assert.ok(front.z > .9, 'Shield should face the threat');
      hero.play('defeat');
      hero.update(.78);
      const skirt = meshes(hero).find(m => m.name.includes('_Skirt_'));
      assert.equal(skirt.morphTargetInfluences[skirt.morphTargetDictionary.Bend], 1);
    }
    hero.dispose();
  }
});
