/**
 * Make the overhead view directly from Blender's mio.glb, in the same node order.
 * Keep the original position, pigment, normal and morph deltas of each used vertex.
 * There is deliberately no remodelling, vertex averaging or mesh welding here.
 */
import assert from 'node:assert/strict';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

const source = new URL('../../public/models/heroine/mio.glb', import.meta.url);
const target = new URL('mio-field.glb', source);
const temporary = new URL('../../art/mio-field.tmp', import.meta.url);
const jsonTag = 0x4e4f534a, binTag = 0x004e4942, magic = 0x46546c67;
const pad = n => (4 - n % 4) % 4;

function fraction(name) {
  if (/^Mio(Bob|Crown|Face)/.test(name)) return .22;
  if (/^Mio(Iris|Brow|Lips)/.test(name)) return .48;
  if (/^Mio(Body|Leg)/.test(name)) return .68;
  if (/^(weapon|shield)/.test(name)) return .37;
  return .31;
}

/** Only the tightly packed indexed triangles and vertex attributes in our own rig. */
export async function makeFieldModel(bytes) {
  await MeshoptSimplifier.ready;
  assert.equal(bytes.readUInt32LE(0), magic);
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(16), jsonTag);
  const bin = 20 + bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(bin + 4), binTag);
  const doc = JSON.parse(bytes.subarray(20, bin));
  assert.equal(doc.buffers.length, 1);
  assert.ok(!doc.images && !doc.animations && !doc.skins, 'Update the export pipeline before adding extra buffer references.');
  const inputViews = doc.bufferViews, inputAccessors = doc.accessors;
  doc.bufferViews = [];
  doc.accessors = [];
  doc.asset.generator += ' / Mio field LOD';
  const blocks = [];
  let offset = 0;

  function read(index) {
    const accessor = inputAccessors[index];
    const view = inputViews[accessor.bufferView];
    assert.ok(!accessor.sparse && !view.byteStride && view.buffer === 0);
    const channels = { SCALAR: 1, VEC3: 3, VEC4: 4 }[accessor.type];
    const ArrayType = { 5123: Uint16Array, 5126: Float32Array }[accessor.componentType];
    assert.ok(channels && ArrayType, 'Unsupported vertex type');
    return new ArrayType(bytes.buffer, bytes.byteOffset + bin + 8 + (view.byteOffset ?? 0) +
      (accessor.byteOffset ?? 0), channels * accessor.count);
  }

  function store(index, array, width) {
    const accessor = { ...inputAccessors[index], count: array.length / width };
    const view = inputViews[accessor.bufferView];
    if (accessor.min || accessor.max) {
      accessor.min = Array(width).fill(Infinity);
      accessor.max = Array(width).fill(-Infinity);
      array.forEach((value, i) => {
        const k = i % width;
        accessor.min[k] = Math.min(value, accessor.min[k]);
        accessor.max[k] = Math.max(value, accessor.max[k]);
      });
    }
    accessor.byteOffset = 0;
    accessor.bufferView = doc.bufferViews.push({ ...view, byteOffset: offset, byteLength: array.byteLength }) - 1;
    blocks.push(Buffer.from(array.buffer, array.byteOffset, array.byteLength), Buffer.alloc(pad(array.byteLength)));
    offset += array.byteLength + pad(array.byteLength);
    return doc.accessors.push(accessor) - 1;
  }

  for (const mesh of doc.meshes) {
    for (const p of mesh.primitives) {
      assert.equal(p.mode ?? 4, 4);
      const position = read(p.attributes.POSITION);
      const indices = read(p.indices);
      const targetCount = Math.floor(indices.length * fraction(mesh.name) / 3) * 3;
      const [simple] = MeshoptSimplifier.simplify(indices, position, 3, targetCount, .012, ['Prune']);
      assert.ok(simple.length && simple.length % 3 === 0);
      const used = [...new Set(simple)];
      const remap = new Uint16Array(position.length / 3);
      used.forEach((vertex, i) => { remap[vertex] = i; });
      p.indices = store(p.indices, Uint16Array.from(simple, v => remap[v]), 1);
      for (const table of [p.attributes, ...(p.targets ?? [])]) {
        for (const [key, index] of Object.entries(table)) {
          const values = read(index);
          const width = values.length / inputAccessors[index].count;
          const reduced = new values.constructor(used.length * width);
          used.forEach((v, i) => reduced.set(values.subarray(v * width, (v + 1) * width), i * width));
          table[key] = store(index, reduced, width);
        }
      }
    }
  }

  doc.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(doc));
  const size = json.length + pad(json.length);
  const header = Buffer.alloc(20 + size + 8, 0x20);
  [magic, 2, header.length + offset, size, jsonTag].forEach((n, i) => header.writeUInt32LE(n, i * 4));
  json.copy(header, 20);
  header.writeUInt32LE(offset, size + 20);
  header.writeUInt32LE(binTag, size + 24);
  return Buffer.concat([header, ...blocks]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = await readFile(source);
  const result = await makeFieldModel(input);
  await writeFile(temporary, result);
  await rename(temporary, target);
  console.log(`mio-field.glb  ${input.length} → ${result.length} bytes`);
}
