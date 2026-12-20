import * as T from 'three';
import type { Point } from '../game/types.ts';

export const GRID = 2;
export const TAU = 2 * Math.PI;
export const up = new T.Vector3(0, 1, 0);
export type Triple = [number, number, number];
export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const xyz = (p: Point, height = 0) => v(p.x * GRID, height, p.y * GRID);
export const angle = (p: Point) => Math.atan2(p.x, p.y);
export const ease = (t: number) => t * t * (3 - 2 * t);

export function random(seed: number) {
  let n = seed | 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0;
    return (n >>> 0) / 4294967296;
  };
}

export function paint(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function haloTexture() {
  return paint(128, (ctx, size) => {
    const r = size / 2;
    const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
    for (const [p, a] of [[0, 1], [0.15, .72], [.4, .33], [.7, .08], [1, 0]]) {
      grad.addColorStop(p, 'rgba(255,255,255,' + a + ')');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  });
}

/** Packs independently painted parts into one indexed mesh per moving piece. */
export class Sculpture {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private matrix = new T.Matrix4();
  private normalMatrix = new T.Matrix3();
  private vec = new T.Vector3();
  private color = new T.Color();

  add(geometry: T.BufferGeometry, color: number, pos: Triple, size: Triple, rotation?: Triple | T.Quaternion) {
    const q = rotation instanceof T.Quaternion ? rotation : new T.Quaternion();
    if (Array.isArray(rotation)) q.setFromEuler(new T.Euler(...rotation));
    this.matrix.compose(v(...pos), q, v(...size));
    this.normalMatrix.getNormalMatrix(this.matrix);
    this.color.setHex(color);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const base = this.positions.length / 3;
    const vec = this.vec;
    for (let i = 0; i < position.count; i++) {
      vec.fromBufferAttribute(position, i).applyMatrix4(this.matrix);
      this.positions.push(vec.x, vec.y, vec.z);
      vec.fromBufferAttribute(normal, i).applyNormalMatrix(this.normalMatrix);
      this.normals.push(vec.x, vec.y, vec.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
    const index = geometry.index;
    if (index) {
      for (let i = 0; i < index.count; i++) this.indices.push(base + index.getX(i));
    } else {
      for (let i = 0; i < position.count; i++) this.indices.push(base + i);
    }
    return this;
  }

  box(color: number, pos: Triple, size: Triple, rotation?: Triple) {
    return this.add(unitCube, color, pos, size, rotation);
  }

  egg(color: number, pos: Triple, radii: Triple, rotation?: Triple, smooth = false) {
    return this.add(smooth ? smoothSphere : sphere, color, pos, radii, rotation);
  }

  gem(color: number, pos: Triple, radii: Triple, rotation?: Triple) {
    return this.add(octagon, color, pos, radii, rotation);
  }

  tube(color: number, pos: Triple, top: number, bottom: number, height: number, n = 10, rotation?: Triple) {
    return this.add(new T.CylinderGeometry(top, bottom, height, n), color, pos, [1, 1, 1], rotation);
  }

  beam(color: number, a: Triple, b: Triple, start: number, end = start, n = 7) {
    const delta = v(...b).sub(v(...a));
    const center = v(...a).lerp(v(...b), .5);
    const geo = new T.CylinderGeometry(end, start, delta.length(), n);
    return this.add(geo, color, center.toArray(), [1, 1, 1], new T.Quaternion().setFromUnitVectors(up, delta.normalize()));
  }

  ring(color: number, pos: Triple, radius: number, thickness: number, rotation: Triple = [0, 0, 0], arc = TAU) {
    return this.add(new T.TorusGeometry(radius, thickness, 5, 32, arc), color, pos, [1, 1, 1], rotation);
  }

  curve(color: number, points: Triple[], radius: number, divisions = 12) {
    const path = new T.CatmullRomCurve3(points.map(p => v(...p)));
    return this.add(new T.TubeGeometry(path, divisions, radius, 5, false), color, [0, 0, 0], [1, 1, 1]);
  }

  finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const unitCube = new T.BoxGeometry(1, 1, 1);
const sphere = new T.SphereGeometry(1, 10, 7);
const smoothSphere = new T.SphereGeometry(1, 18, 12);
const octagon = new T.OctahedronGeometry(1);
export const flat = Math.PI / 2;
export const ground = (size: number) => new T.PlaneGeometry(size, size).rotateX(-flat);

/** GPU resources shared by an individual dungeon view, released on dispose(). */
export class Library {
  private resources = new Set<{ dispose(): void }>();
  add<R extends { dispose(): void }>(resource: R): R {
    this.resources.add(resource);
    return resource;
  }
  lit = this.add(new T.MeshStandardMaterial({ vertexColors: true, roughness: .67, metalness: .12 }));
  bright = this.add(new T.MeshBasicMaterial({ vertexColors: true }));
  matte = this.add(new T.MeshLambertMaterial({ vertexColors: true }));
  halo = this.add(haloTexture());
  plane = this.add(ground(1));
  shadow = this.add(new T.MeshBasicMaterial({
    color: 0x000211, map: this.halo, transparent: true, opacity: .93,
    depthWrite: false,
  }));

  piece(builder: Sculpture, material: T.Material = this.lit) {
    const mesh = new T.Mesh(this.add(builder.finish()), material);
    mesh.castShadow = mesh.receiveShadow = material !== this.bright;
    return mesh;
  }

  glow(color: number, size: number, pos: Triple, opacity = .7) {
    const sprite = new T.Sprite(this.add(new T.SpriteMaterial({
      map: this.halo, color, transparent: true, blending: T.AdditiveBlending,
      depthWrite: false, opacity,
    })));
    sprite.position.set(...pos);
    sprite.scale.setScalar(size);
    return sprite;
  }

  shade(width: number, depth: number) {
    const mesh = new T.Mesh(this.plane, this.shadow);
    mesh.scale.set(width, 1, depth);
    mesh.position.y = .025;
    return mesh;
  }

  dispose() {
    this.resources.forEach(resource => resource.dispose());
    this.resources.clear();
  }
}
