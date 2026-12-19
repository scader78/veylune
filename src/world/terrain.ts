import * as T from 'three';
import type { GameState } from '../game/types.ts';
import { GRID, Library, Sculpture, flat, ground, random } from './art.ts';
import { balustrade, curb, lantern, pillar, plants, slab, smallGate, stoneCrags, stoneTexture } from './stone.ts';
import { litter, lotus, mapleTree, moss } from './garden.ts';
import { Tide } from './water.ts';

const palettes = [
  { water: 0x041531, tint: 0x65859e, light: 0x58f9ff, mist: 0x081329 },
  { water: 0x03222b, tint: 0x568884, light: 0x4affbe, mist: 0x051c23 },
  { water: 0x071946, tint: 0x5d79ae, light: 0x77cfff, mist: 0x0a1431 },
  { water: 0x1d0f36, tint: 0x94759e, light: 0xff91db, mist: 0x130c27 },
  { water: 0x2e0b24, tint: 0x895978, light: 0xff885a, mist: 0x1d081b },
];
export function palette(n: number) { return palettes[n - 1] ?? palettes[0]; }

const transform = new T.Object3D();
/** Draw calls scale with material variants, not with map area. */
class Batch {
  view: T.InstancedMesh;
  constructor(parent: T.Group, geometry: T.BufferGeometry, material: T.Material, capacity: number, shadows = false) {
    this.view = new T.InstancedMesh(geometry, material, capacity);
    this.view.castShadow = shadows;
    this.view.receiveShadow = true;
    this.view.frustumCulled = false;
    this.view.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.view.count = 0;
    parent.add(this.view);
  }
  put(x: number, y: number, z: number, color: T.Color, angle = 0, size = 1, height = size) {
    if (this.view.count >= this.view.instanceMatrix.count) return;
    transform.position.set(x,y,z);
    transform.rotation.set(0,angle,0);
    transform.scale.set(size,height,size);
    transform.updateMatrix();
    this.view.setMatrixAt(this.view.count,transform.matrix);
    this.view.setColorAt(this.view.count++,color);
  }
  refresh() {
    this.view.visible = this.view.count > 0;
    this.view.instanceMatrix.needsUpdate = true;
    if (this.view.instanceColor) this.view.instanceColor.needsUpdate = true;
  }
}

export class Terrain {
  root = new T.Group();
  private batches: Batch[] = [];
  private rock: Batch[] = [];
  private stone: Batch[] = [];
  private grass: Batch[] = [];
  private light: Batch;
  private lamp: Batch;
  private haze: Batch;
  private ridge: Batch;
  private rail: Batch;
  private column: Batch;
  private leaves: Batch[]=[];
  private moss: Batch[]=[];
  private trees: {wood:Batch;crown:Batch}[]=[];
  private pond: {pads:Batch;petals:Batch}[]=[];
  private tide: Tide;
  private gate = new T.Group();
  private lamps: T.Sprite[] = [];

  constructor(lib: Library) {
    const batch = (geo: T.BufferGeometry, mat: T.Material, capacity: number, shadows = false) => {
      const b = new Batch(this.root, lib.add(geo), mat, capacity, shadows);
      this.batches.push(b);
      return b;
    };
    this.tide = new Tide(lib);
    this.root.add(this.tide.root);
    for (let i=0;i<4;i++) {
      const material = lib.add(new T.MeshStandardMaterial({
        vertexColors: true, map: lib.add(stoneTexture(i)), roughness: .78, metalness: .09,
      }));
      this.tide.prepareStones(material);
      const surface=slab(i);
      surface.setAttribute('sealTransform',new T.InstancedBufferAttribute(new Float32Array(240*3),3).setUsage(T.DynamicDrawUsage));
      this.stone.push(batch(surface,material,240));
      this.rock.push(batch(stoneCrags(i).finish(),lib.matte,120,true));
      this.grass.push(batch(plants(i).finish(),lib.matte,80));
    }
    this.lamp = batch(lantern().finish(),lib.matte,48,true);
    this.light = batch(new Sculpture().box(0xffdf89,[0,1.09,0],[.57,.56,.57]).finish(),lib.bright,48);
    this.haze = batch(ground(1),lib.add(new T.MeshBasicMaterial({
      map: lib.halo, transparent: true, depthWrite:false, blending:T.AdditiveBlending,
    })),160);
    this.ridge = batch(curb().finish(),lib.matte,380);
    this.rail = batch(balustrade().finish(),lib.matte,180,true);
    this.column = batch(pillar().finish(),lib.lit,4,true);
    for(let i=0;i<2;i++){
      this.leaves.push(batch(litter(i).finish(),lib.bright,150));
      this.moss.push(batch(moss(i).finish(),lib.matte,150));
      const {wood,crown}=mapleTree(i,i===1);
      this.trees.push({wood:batch(wood.finish(),lib.matte,28,true),crown:batch(crown.finish(),lib.matte,28,true)});
      const {pads,petals}=lotus(i);
      this.pond.push({pads:batch(pads.finish(),lib.matte,72),petals:batch(petals.finish(),lib.bright,72)});
    }
    this.gate.add(lib.piece(smallGate()));
    const steps = new Sculpture(), light = new Sculpture();
    for(let i=0;i<4;i++) {
      steps.box(0x748ca1,[0,.04+i*.084,-.21+i*-.35],[1.94,.12,.36]);
      light.box(0xb6fdfa,[0,.08+i*.084,-.02-i*.35],[1.75,.025,.018]);
    }
    light.ring(0x6ffff1,[0,.038,.94],.62,.036,[flat,0,0]);
    this.gate.add(lib.piece(steps),lib.piece(light,lib.bright),lib.glow(0x47e8e1,4,[0,1.02,.43],.56));
    this.root.add(this.gate);
    for(let i=0;i<24;i++) {
      const lamp = lib.glow(0xffad42,2.95,[0,0,0],.65);
      this.root.add(lamp);
      this.lamps.push(lamp);
    }
  }

  sync({ map, player, floor, seed }: GameState) {
    this.batches.forEach(b => { b.view.count = 0; });
    let count = 0;
    const { x: px, y: py } = player;
    const theme = palette(floor);
    const hue = new T.Color(theme.tint);
    this.tide.begin(px,py,theme);
    this.gate.position.set(map.stairs.x*GRID,0,map.stairs.y*GRID-.69);
    this.gate.visible = floor!==5 && map.seen[map.stairs.y][map.stairs.x];
    const roomAt = (x:number,y:number) => map.rooms.find(r=>r.x<=x && x<r.x+r.width && r.y<=y && y<r.y+r.height);
    const here=roomAt(px,py);
    const within = (x: number, y: number) => !!map.tiles[y]?.[x] &&
      (!!map.seen[y]?.[x] || (!!here && roomAt(x,y)===here));
    const fallen=[0xff7446,0xd6ea78,0xa9c8ff,0xffa4d5,0xff3d35][floor-1];
    const leaflet=new T.Color(fallen);
    const treeColor=[0xffffff,0x9debab,0xb8d5ff,0xffbce8,0xff8275][floor-1];
    const trees=this.trees[Number(floor===2||floor===3||floor===4)];
    const sides = [[0,-1],[-1,0],[0,1],[1,0]];
    for(let y=py-10;y<=py+8;y++) for(let x=px-12;x<=px+12;x++) {
      const X=x*GRID, Z=y*GRID;
      const rand=random(seed+floor*51793+Math.imul(x,343951)+Math.imul(y,571209));
      const i = Math.floor(rand()*4);
      const visible = map.visible[y]?.[x];
      const t = Math.hypot(x-px,y-py);
      const fade = Math.max(.04, Math.min(1, 1.34 - t*.12));
      const light = fade * (visible ? 1 : map.seen[y]?.[x] ? .29 : .121);
      const tint = new T.Color().multiplyScalar(light);
      if(within(x,y)) {
        const value = .66 + rand()*.57;
        const surface=this.stone[i];
        const room=roomAt(x,y);
        const seal=surface.view.geometry.getAttribute('sealTransform');
        if(room) {
          const cx=(room.x+.5*(room.width-1))*GRID;
          const cz=(room.y+.5*(room.height-1))*GRID;
          const diameter=Math.min(room.width,room.height)*GRID*(floor===5?.89:.72);
          seal.setXYZ(surface.view.count,cx,cz,1/diameter);
        } else seal.setXYZ(surface.view.count,-100,-100,1);
        surface.put(X,0,Z,hue.clone().multiplyScalar(light*value),Math.floor(rand()*4)*flat);
        let near=0, side=0;
        for(let k=0;k<4;k++) {
          const [dx,dy]=sides[k];
          if(!map.tiles[y+dy]?.[x+dx]) {
            near++;side=k;
            this.ridge.put(X,0,Z,tint,k*flat);
            this.tide.bank(X+dx*.75,Z+dy*.75,1.6,1.6);
            const byGate=floor<5 && Math.abs(x-map.stairs.x)<=1 && y===map.stairs.y;
            if(!byGate && (room || rand()>.75) && rand()<.78) {
              this.rail.put(X,0,Z,tint,k*flat);
            }
            if(rand()<.43)this.moss[i%2].put(X,.021,Z,tint,k*flat);
          }
        }
        if((near && rand()<.82)||rand()<.12) {
          this.leaves[i%2].put(X,.016,Z,leaflet.clone().multiplyScalar(.77*light),
            (near?side:Math.floor(rand()*4))*flat,.72+rand()*.31);
        }
        continue;
      }
      if (map.tiles[y]?.[x]) continue;
      if (!sides.some(([dx,dy]) => within(x+dx,y+dy))) {
        const bloom=rand()<.076 && t<9;
        if(bloom) {
          const lily=this.pond[i%2];
          const x0=X+rand()-.5,z0=Z+rand()-.5,size=.74+rand()*.53;
          const tone=new T.Color().setScalar(fade*.93);
          lily.pads.put(x0,-.46,z0,tone,i*flat,size);
          lily.petals.put(x0,-.46,z0,tone,i*flat,size);
          this.haze.put(x0,-.41,z0,new T.Color(0xff4188).multiplyScalar(fade*.44),0,2.3);
        }
        continue;
      }
      if (floor<5 && x===map.stairs.x && y===map.stairs.y-1) continue;
      const pillar=floor===5 && !!roomAt(x,y);
      const between = (!!map.tiles[y-1]?.[x] && !!map.tiles[y+1]?.[x]) ||
        (!!map.tiles[y]?.[x-1] && !!map.tiles[y]?.[x+1]);
      const south=roomAt(x,y+1);
      const grove=south && (x===south.x+1 || x===south.x+south.width-2) &&
        !map.tiles[y-1]?.[x] && !map.tiles[y]?.[x+1] && !map.tiles[y]?.[x-1] &&
        Math.abs(x-map.stairs.x)+Math.abs(y-map.stairs.y)>2;
      const lamp = !grove && !between && Math.abs(x*3+y*7+floor)%5===0;
      const value = visible || t<6 ? fade : fade*.62;
      tint.setScalar(value);
      const size = .7 + rand()*.58;
      if(pillar) {
        this.column.put(X,0,Z,tint);
        this.tide.lamp(X,Z,value*.6);
        this.haze.put(X,1.927,Z,new T.Color(0xff3a4a).multiplyScalar(value),0,3.47);
        continue;
      }
      if(grove) {
        const scale=.82+rand()*.28, a=(rand()-.5)*.48;
        trees.wood.put(X,0,Z,tint,a,scale);
        trees.crown.put(X,0,Z,new T.Color(treeColor).multiplyScalar(value*1.66),a,scale);
      }
      this.rock[i].put(X,-.08,Z,tint,rand()*6,size,lamp ? .21 : between ? .73:1.26);
      this.tide.bank(X,Z,size*1.43,size*1.49);
      if(lamp && count<this.lamps.length && Math.abs(y - map.stairs.y) + Math.abs(x - map.stairs.x)>1) {
        this.lamp.put(X,.055,Z,tint);
        this.light.put(X,.055,Z,tint);
        this.haze.put(X,.036,Z,new T.Color(0xff963c).multiplyScalar(value*.26),0,5.4);
        this.tide.lamp(X,Z,value);
        const lamp = this.lamps[count++];
        lamp.position.set(X,1.21,Z+.41);
        lamp.material.opacity = value*.86;
        lamp.visible=true;
      }
      if(!lamp && rand() < .85) this.grass[i].put(X+rand()-.5,-.143,Z+rand()-.5,tint,rand()*6, .89 + rand()*.73);
    }
    for(let i=count;i<this.lamps.length;i++) this.lamps[i].visible=false;
    for(const stone of this.stone) stone.view.geometry.getAttribute('sealTransform').needsUpdate=true;
    this.tide.finish();
    this.batches.forEach(b=>b.refresh());
  }

  update(time: number, target: T.Vector3) {
    this.tide.update(time,target);
    for(let i=0;i<this.lamps.length;i++) {
      const lamp = this.lamps[i];
      if (!lamp.visible) break;
      lamp.scale.setScalar(3 + Math.sin(time*2+i)*.2 + Math.sin(time*8+i*1.6)*.1);
    }
  }

  dispose() { this.batches.forEach(b=>b.view.dispose()); }
}
