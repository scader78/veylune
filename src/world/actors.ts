import * as T from 'three';
import type { Enemy, GameState, GameEvent, Point } from '../game/types.ts';
import type { Hero, HeroAction } from '../hero/index.ts';
import { angle, ease, flat, Library, Sculpture, v, xyz } from './art.ts';
import { Figures, enemyHeight } from './figures.ts';

const tau = Math.PI * 2;
const smoothAngle = (current: number, target: number, dt: number) =>
  current + Math.atan2(Math.sin(target-current), Math.cos(target-current)) * (1-Math.exp(-27*dt));

class Creature {
  root = new T.Group();
  model: T.Group;
  hud = new T.Group();
  health: T.Mesh;
  shadow: T.Mesh;
  dizzy: T.Mesh;
  origin = v(0,0,0);
  target = v(0,0,0);
  facing = 0;
  duration = .15;
  elapsed = .3;
  attack = 1;
  hurt = 1;
  dying = -1;
  charging = false;
  stunned = false;
  enemy: Enemy;

  constructor(e: Enemy, lib: Library, figures: Figures, materials: Markers) {
    this.enemy = e;
    this.origin.copy(xyz(e));
    this.target.copy(this.origin);
    this.root.position.copy(this.origin);
    this.model = figures.get(e.kind);
    this.model.rotation.y = angle(e.facing);
    const boss = e.kind === 'boss';
    this.shadow = lib.shade(boss ? 3.4 : 2.02, boss ? 3.6 : 1.71);
    this.hud.position.y = enemyHeight[e.kind] + (boss ? .68 : .27);
    const back = new T.Mesh(materials.bar,materials.back);
    back.scale.set(1.08,.113,1);
    this.health = new T.Mesh(materials.bar, boss ? materials.boss : materials.enemy);
    this.health.position.z = .01;
    back.renderOrder=11;
    this.health.renderOrder=12;
    this.hud.add(back,this.health);
    this.hud.scale.setScalar(boss ? 1.92 : 1);
    this.dizzy = new T.Mesh(materials.star,materials.cool);
    this.dizzy.position.y=.244;
    this.dizzy.renderOrder=13;
    this.hud.add(this.dizzy);
    this.root.add(this.shadow,this.model,this.hud);
  }

  sync(e: Enemy, events: GameEvent[]) {
    this.enemy = e;
    this.origin.copy(this.root.position);
    this.target.copy(xyz(e));
    this.elapsed = 0;
    this.duration=this.origin.distanceTo(this.target) > 3 ? .23 : .155;
    this.facing=angle(e.facing);
    this.charging=e.warning.length>0;
    this.stunned=e.stunned>0;
    const ratio = Math.max(0,e.hp/e.maxHp);
    this.health.scale.set(ratio,.061,1);
    this.health.position.x = (ratio-1)*.5;
    this.dizzy.visible=this.stunned;
    for(const event of events) {
      if(event.actor!==e.id) continue;
      if(event.type==='attack') this.attack=-.04;
      if(event.type==='damage') this.hurt=-.1;
    }
  }

  update(dt: number, time: number, camera: T.Camera) {
    this.elapsed+=dt;
    this.attack+=dt;
    this.hurt+=dt;
    if(this.dying>=0) this.dying+=dt;
    const moving = Math.min(1,this.elapsed/this.duration);
    this.root.position.lerpVectors(this.origin,this.target,ease(moving));
    const attack = Math.sin(Math.PI*T.MathUtils.clamp(this.attack/.285,0,1));
    const hit = Math.sin(Math.PI*T.MathUtils.clamp(this.hurt/.248,0,1));
    const death = Math.min(1,Math.max(0,(this.dying-.112)/.29));
    const t=time*3.4+this.enemy.id;
    const float = this.enemy.kind==='slime'||this.enemy.kind==='wisp';
    const jump = this.origin.distanceToSquared(this.target)>.02 ? Math.sin(Math.PI*moving):0;
    const lunge = .46*attack-.24*hit;
    const x=Math.sin(this.facing), z=Math.cos(this.facing);
    this.model.position.set(lunge*x, .14*jump + (float ? .09*Math.sin(t)+.014 : .01) + .12*hit, lunge*z);
    this.model.rotation.order='YXZ';
    this.model.rotation.y=smoothAngle(this.model.rotation.y,this.facing,dt);
    this.model.rotation.x=.28*attack-.16*hit-.115*Number(this.charging)+.022*Math.sin(t);
    this.model.rotation.z=(this.stunned?.16:.035)*Math.sin(t*.86)+death*1.04;
    this.model.scale.set(1,1+.025*Math.sin(t)+.05*jump+.08*attack-.1*hit,1).multiplyScalar(1-death);
    this.shadow.visible=death<.85;
    this.hud.visible=this.dying<0;
    this.hud.quaternion.copy(camera.quaternion);
    this.dizzy.rotation.z=-time*2;
    return death>=1;
  }
}

class Markers {
  bar: T.PlaneGeometry;
  back: T.MeshBasicMaterial;
  enemy: T.MeshBasicMaterial;
  boss: T.MeshBasicMaterial;
  cool: T.MeshBasicMaterial;
  star: T.BufferGeometry;

  constructor(lib:Library) {
    this.bar=lib.add(new T.PlaneGeometry(1,1));
    const solid = (color: number) => lib.add(new T.MeshBasicMaterial({
      color,depthTest:false,depthWrite:false,transparent:true,
    }));
    this.back=solid(0x1c101f);
    this.enemy=solid(0xff7968);
    this.boss=solid(0xff5b93);
    this.cool=solid(0x83fffa);
    this.star=lib.add(new Sculpture().gem(0xffffff,[0,0,0],[.173,.055,.055])
      .gem(0xffffff,[0,0,0],[.055,.173,.055]).finish());
  }
}

export class Actors {
  root = new T.Group();
  avatar = new T.Group();
  hero: Hero;
  private lib: Library;
  private markers: Markers;
  private figures: Figures;
  private arrow: T.Mesh;
  private enemies = new Map<number,Creature>();
  private loot = new Map<number,T.Group>();
  private path: T.Vector3[] = [];
  private facing = 0;
  private movement = 0;
  private duration = .15;
  private hitDelay = -1;
  private pose: HeroAction = 'idle';
  private finale = false;
  private target = v(0,0,0);
  private lunge = 1;

  constructor(hero: Hero, lib: Library) {
    this.lib=lib;
    this.hero=hero;
    this.hero.root.scale.setScalar(1.24);
    this.markers=new Markers(lib);
    this.figures=new Figures(lib);
    const symbol=new Sculpture().ring(0xf6d99c,[0,.038,0],.69,.021,[flat,0,0])
      .ring(0x83efed,[0,.042,0],.76,.012,[flat,0,0]);
    for(let j=0;j<4;j++){
      const a=tau*j/4;
      symbol.gem(0xffe8b3,[Math.cos(a)*.723,.043,Math.sin(a)*.723],[.055,.027,.055]);
    }
    this.arrow=lib.piece(new Sculpture().beam(0xffeda8,[-.185,.056,.846],[0,.064,1.047],.027,.067)
      .beam(0xffeda8,[0,.064,1.047],[.185,.056,.846],.067,.027),lib.bright);
    const shade=lib.shade(2.39,1.85);
    this.avatar.add(this.hero.root,shade,lib.piece(symbol,lib.bright),this.arrow);
    this.root.add(this.avatar);
  }

  private play(action: HeroAction) {
    this.pose=action;
    this.hero.play(action);
  }

  sync(state: GameState, events: GameEvent[], reset: boolean) {
    const {player:p, map}=state;
    this.hero.equip(p.gear);
    this.facing=angle(p.facing);
    this.arrow.rotation.y=this.facing;
    this.target.copy(xyz(p));
    if(reset) {
      this.enemies.forEach(e=>this.root.remove(e.root));
      this.enemies.clear();
      this.loot.forEach(o=>this.root.remove(o));
      this.loot.clear();
      this.avatar.position.copy(this.target);
      this.hero.root.rotation.y=this.facing;
      this.hitDelay=-1;
      this.lunge=1;
      this.path=[];
      this.play('idle');
    }
    for(const event of events) {
      if(event.actor!==0) continue;
      switch(event.type) {
        case 'move':
          this.movement=0;
          this.duration=.156;
          this.path=[this.avatar.position.clone(),this.target.clone()];
          this.play('walk');
          break;
        case 'skill': {
          this.movement=0;
          this.duration=.312;
          this.path=[this.avatar.position.clone()];
          const points=event.path?.slice(1)??[];
          for(const point of points) {
            this.path.push(xyz(point));
            if (point.x===p.x && point.y===p.y) break;
          }
          this.path.push(this.target.clone());
          this.play('skill');
          break;
        }
        case 'attack': this.lunge=0;this.play('attack');break;
        case 'use': this.play('use');break;
        case 'guard': this.play('guard');break;
        case 'damage': if(!event.blocked) this.hitDelay=.2;break;
      }
    }
    this.finale=state.phase!=='playing';
    if(this.finale) this.play(state.phase==='won'?'victory':'defeat');

    const present = new Set<number>();
    for(const e of state.enemies) {
      if(!map.visible[e.y]?.[e.x])continue;
      present.add(e.id);
      let view=this.enemies.get(e.id);
      if(!view) {
        view=new Creature(e,this.lib,this.figures,this.markers);
        this.enemies.set(e.id,view);
        this.root.add(view.root);
      }
      view.sync(e,events);
    }
    for(const [id,view] of this.enemies) {
      if(present.has(id)||view.dying>=0) continue;
      if(events.some(event=>event.type==='death' && event.actor===id)) view.dying=0;
      else {this.root.remove(view.root);this.enemies.delete(id);}
    }

    const visibleLoot=new Set<number>();
    for(const item of state.loot) {
      if(!map.seen[item.y]?.[item.x]) continue;
      visibleLoot.add(item.id);
      let stack=this.loot.get(item.id);
      if(!stack) {
        stack=new T.Group();
        stack.position.copy(xyz(item));
        stack.add(this.figures.get(item),this.lib.shade(1.6,1.24));
        this.root.add(stack);
        this.loot.set(item.id,stack);
      }
      const occupied=state.enemies.some(enemy=>enemy.x===item.x && enemy.y===item.y && present.has(enemy.id));
      stack.scale.setScalar(occupied ? .53 : map.visible[item.y][item.x] ? 1 : .77);
      stack.position.x=item.x*2+(occupied ? .59:0);
    }
    for(const [id,view] of this.loot) {
      if(!visibleLoot.has(id)){this.root.remove(view);this.loot.delete(id);}
    }
  }

  update(dt:number, time:number, camera:T.Camera) {
    if(this.path.length>1) {
      this.movement+=dt;
      const t=Math.min(1,this.movement/this.duration);
      const index=ease(t)*(this.path.length-1);
      const i=Math.min(this.path.length-2,Math.floor(index));
      this.avatar.position.lerpVectors(this.path[i],this.path[i+1],index-i);
      if(t>=1) {
        this.path=[];
        if(this.pose==='walk') this.play('idle');
      }
    }
    if(this.hitDelay>=0) {
      this.hitDelay-=dt;
      if(this.hitDelay<0 && !this.finale && this.lunge>.26) this.play('hurt');
    }
    this.lunge+=dt;
    const movement=Math.sin(Math.min(1,this.lunge/.32)*Math.PI)*.36;
    this.hero.root.rotation.y=smoothAngle(this.hero.root.rotation.y,this.facing,dt);
    this.hero.root.position.set(Math.sin(this.facing)*movement,0,Math.cos(this.facing)*movement);
    this.hero.update(dt);
    for(const [id,e] of this.enemies) {
      if(e.update(dt,time,camera)) {this.root.remove(e.root);this.enemies.delete(id);}
    }
    for(const [id,view] of this.loot) {
      view.children[0].position.y=.077+.066*Math.sin(time*2.93+id);
      view.children[0].rotation.y=.11+.38*Math.cos(time*1.73+id);
    }
  }
}
